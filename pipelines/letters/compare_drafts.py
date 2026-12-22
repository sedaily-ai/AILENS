"""저장된 레터를 같은 검사기로 재평가한다. 외부 조회와 생성은 하지 않는다."""
import argparse
import hashlib
import json
import re
from difflib import SequenceMatcher
from html import escape
from pathlib import Path
from statistics import mean

import pipeline
from letter_parse import parse_letter_summary_bullets
from letter_revision import overlap_locations, sections
from letter_style import lead_text, review_flags


CORE = {
    "vid-20261220-02-market-dram": (
        "산업 · D램 가격", "내년 상승과 이후 하락이 구분되나요? 매출 전망과 단가의 기준 연도가 맞나요?"),
    "vid-20261215-04-life-telemedicine": (
        "사회 · 비대면 진료", "개정안에 따른 제한임이 분명한가요? 발언 공개일을 회의 제안일로 옮기지 않았나요?"),
}
EXPANDED = {
    **CORE,
    "vid-20261220-01-policy": (
        "정치 · 공공기관 지방 이전", "23일은 계획 발표 예정일입니다. 이전 기관이나 지역이 이미 확정된 것처럼 쓰지 않았나요?"),
    "vid-20261220-03-market-deposit": (
        "금융 · 증권사 혜택", "키움증권의 최초 개설 조건과 남는 비용이 보이나요? NH투자증권의 최대 기간과 구분했나요?"),
}
SUITES = {"core": CORE, "expanded": EXPANDED}


def verify_suite(report, name):
    from publishing import compose_article_text, letter_source

    path = Path(__file__).resolve().parents[1] / "video/eval/ai-lens-video-golden-set-v1.jsonl"
    cases = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        item = json.loads(line)
        key = item["id"]
        if key not in SUITES[name]:
            continue
        article = dict(title=item["headline"], content=item["source_text"], report_date=item["published_at"][:10])
        source = letter_source(article, compose_article_text(article))
        if key in cases or hashlib.sha256(source.encode()).hexdigest() != report["source_sha256"][key]:
            raise ValueError(f"{key} 고정 표본 중복 또는 원문 불일치")
        label, question = SUITES[name][key]
        cases[key] = dict(label=label, question=question, source_url=item["source_url"])
    if cases.keys() != SUITES[name].keys():
        raise ValueError("고정 표본 누락")
    report.update(suite=name, cases=cases)


def case_table(report):
    before, after = report["runs"][-2:]
    out = ['<h2>분야별 변화</h2><aside>마지막 두 단계의 비교입니다. 분야별 한 편이며 편집 질문은 사람이 확인합니다.</aside>',
           '<div><table><tr><th>기사</th><th>첫 문장</th><th>요약·도입 중복</th><th>도입·본문 중복</th><th>경고 건수</th></tr>']
    for key, case in report["cases"].items():
        a, b = before["articles"][key], after["articles"][key]
        cells = [escape(case["label"])]
        for metric, unit in (("first_chars", "자"), ("deck_lead", "%"), ("lead_body", "%")):
            cells.append(f"{a[metric]} → {b[metric]}{unit}")
        cells.append(f'{len(a["warnings"])} → {len(b["warnings"])}')
        out.append("<tr>" + "".join(f"<td>{v}</td>" for v in cells) + "</tr>")
    return "".join(out) + "</table></div>"


def shared(a, b):
    def grams(s):
        text = re.sub("[^가-힣a-z0-9]", "", s.lower())
        return {text[i:i+3] for i in range(len(text)-2)}
    left, right = grams(a), grams(b)
    if not left or not right:
        raise ValueError("중복률을 계산할 글자가 부족합니다")
    return round(100 * len(left & right) / len(left | right))


def mark_repeated(previous, current):
    """앞 구간과 연속 10자 이상 겹치는 뒷 구간을 표시한다. 검수 점수에는 반영하지 않는다."""
    indexes = [m.start() for m in re.finditer(r"[가-힣a-z0-9]", current, re.I)]
    before = re.sub("[^가-힣a-z0-9]", "", previous.lower())
    after = "".join(current[i] for i in indexes).lower()
    output = []
    start = 0
    for match in SequenceMatcher(None, before, after, autojunk=False).get_matching_blocks():
        if match.size < 10:
            continue
        left, right = indexes[match.b], indexes[match.b + match.size - 1] + 1
        output.append(escape(current[start:left]))
        output.append(f"<mark>{escape(current[left:right])}</mark>")
        start = right
    return "".join(output) + escape(current[start:])


def measure(raw, source):
    deck = " ".join(parse_letter_summary_bullets(raw))
    lead = lead_text(raw)
    blocks = sections(raw)
    if not (deck and lead and blocks and blocks[0][1] and blocks[-1][1]):
        raise ValueError("요약·도입·본문 누락")
    first = re.split(r"(?<=다\.)\s+", lead)[0]
    errors, warnings = pipeline.check_draft(raw, source, local_edit=True)
    warnings += list(review_flags(raw))
    for a, b in overlap_locations(raw, source):
        if a:
            warnings.append(f"본문 {a}·{b}문단 반복 후보")
    return dict(first_chars=len(first), summary_chars=len(deck), deck_lead=shared(deck, lead),
                lead_body=shared(lead, blocks[0][1]), errors=errors, warnings=warnings,
                summary=deck, lead=lead, sections=blocks, first_body=blocks[0][1], ending=blocks[-1][1].splitlines()[-1])


def read_usage(folder):
    """순차 실행 로그만 집계한다. 교차하거나 중단된 호출은 추정하지 않는다."""
    path = folder.with_name(folder.name + ".log")
    if not path.is_file():
        return {}
    totals = {}
    current = None
    for line in path.read_text(encoding="utf-8").splitlines():
        start = re.match(r"^\[([^\]]+)\] 레터 생성 중", line)
        if start:
            key = start[1]
            if current is None:
                if key in totals or "재작성" in line:
                    return {}
                current = key
                calls = []
                attempts = 1
            elif current == key and "재작성" in line:
                attempts += 1
            else:
                return {}
        if current is None:
            continue
        if "[bedrock usage]" in line:
            m = re.search(r"in=(\d+) out=(\d+) cacheRead=(\d+) cacheWrite=(\d+)", line)
            if not m:
                return {}
            calls.append(tuple(map(int, m.groups())))
        if line.startswith(f"[{current}] 완료 — "):
            if len(calls) >= attempts:
                usage = dict(zip(("input", "output", "cache_read", "cache_write"), map(sum, zip(*calls))))
                usage["calls"] = len(calls)
                elapsed = re.search(r" · 소요 (\d+)ms$", line)
                usage["elapsed_ms"] = int(elapsed[1]) if elapsed else None
                totals[current] = usage
            current = None
    return totals


def compare(folders, ids=None):
    runs = []
    hashes = {}
    for folder in folders:
        available = {p.parent.name for p in folder.glob("*/레터.md")}
        selected = set(ids) if ids else available
        if not selected or selected - available or (runs and selected != set(hashes)):
            raise ValueError(f"{folder} 기사 목록 불일치 {sorted((selected-available) or (selected ^ set(hashes)))}")
        articles = {}
        usage = read_usage(folder)
        for key in sorted(selected):
            paths = [folder / (key + suffix) for suffix in (".txt", "_article.txt")]
            inputs = [p.read_bytes() for p in paths if p.is_file()]
            if len(inputs) != 1 or not inputs[0].strip():
                raise ValueError(f"{folder}/{key} 원문이 없거나 두 개입니다")
            digest = hashlib.sha256(inputs[0]).hexdigest()
            if hashes.setdefault(key, digest) != digest:
                raise ValueError(f"{folder}/{key} 원문 불일치")
            try:
                row = measure((folder / key / "레터.md").read_text(encoding="utf-8"), inputs[0].decode())
            except ValueError as exc:
                raise ValueError(f"{folder}/{key} {exc}") from exc
            if runs:
                prev = runs[-1]["articles"][key]
                for field in ("errors", "warnings"):
                    row["new_" + field] = sorted(set(row[field]) - set(prev[field]))
                    row["resolved_" + field] = sorted(set(prev[field]) - set(row[field]))
            row["usage"] = usage.get(key)
            articles[key] = row
        averages = {k: round(mean(r[k] for r in articles.values()), 2)
                    for k in ("first_chars", "summary_chars", "deck_lead", "lead_body")}
        runs.append(dict(name=folder.name, articles=articles, averages=averages))
    return dict(source_sha256=hashes, runs=runs)


def render(report):
    runs = report["runs"]
    out = ['''<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>LENS 레터 회귀 비교</title>
<style>body{margin:36px auto;padding:0 5vw;max-width:1060px;color:#18263b;font:16px/1.7 -apple-system,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
mark{background:#ffedb7;color:inherit}h1,h2{letter-spacing:-.05em;line-height:1.35}h2{margin-top:40px}b{color:#245ec7}
table{width:100%;white-space:nowrap;border-collapse:collapse;text-align:right}div{overflow:auto}
td,th{padding:10px;border-bottom:1px solid #d9e2ee}tr:last-child{background:#eef5ff}
td:first-child,th:first-child{text-align:left}summary{cursor:pointer;padding:14px 0;font-weight:700}
section{display:grid;grid-template-columns:1fr 1fr;gap:14px}article{padding:16px;background:#f5f7fa;border-radius:12px}
p{margin:3px 0 15px}aside{color:#59697f;font-size:14px}em{font-style:normal;color:#a03e20}
@media(max-width:680px){section{grid-template-columns:1fr}}</style>
<b>AI LENS　 /　 편집 실험</b><h1>레터 품질 변화</h1>''']
    out.append(f'동일 원문 {len(report["source_sha256"])}편 · {len(runs)}단계 · 마지막 두 단계의 원고를 아래에서 비교합니다.')
    out.append('<div><table><tr><th>단계</th><th>첫 문장</th><th>요약</th><th>요약·도입 중복</th><th>도입·본문 중복</th><th>차단</th><th>경고</th></tr>')
    for run in runs:
        a = run["averages"]
        cells = [escape(run["name"]), f'{a["first_chars"]}자', f'{a["summary_chars"]}자',
                 f'{a["deck_lead"]}%', f'{a["lead_body"]}%']
        cells += [str(sum(bool(r[k]) for r in run["articles"].values())) + "편" for k in ("errors", "warnings")]
        out.append("<tr>" + "".join(f"<td>{v}</td>" for v in cells) + "</tr>")
    out.append('</table></div><aside>문장 길이와 표현 중복은 편별 평균입니다. 중복은 연속 세 글자 집합의 교집합을 합집합으로 나눈 값입니다. 의미가 같은 다른 표현은 놓칠 수 있습니다. 차단과 경고는 현재 검사 결과이며 서로 겹칠 수 있습니다.</aside>')
    out.append('<h2>생성 기록</h2><div><table><tr><th>단계</th><th>호출</th><th>입력</th><th>출력</th><th>캐시 읽기</th><th>캐시 쓰기</th><th>소요</th></tr>')
    for run in runs:
        cells = [escape(run["name"])]
        for field in ("calls", "input", "output", "cache_read", "cache_write", "elapsed_ms"):
            values = [(r["usage"] or {}).get(field) for r in run["articles"].values()]
            cells.append("—" if None in values else f"{sum(values):,}" + ("ms" if field == "elapsed_ms" else ""))
        out.append("<tr>" + "".join(f"<td>{v}</td>" for v in cells) + "</tr>")
    out.append('</table></div><aside>선택한 원고의 재시도 포함 합계입니다. 한 편이라도 기록이 없으면 — 로 표시합니다. 토큰은 요금과 다릅니다. 청구 비용은 미측정입니다.</aside><p><mark>겹친 표현</mark>은 도입과 첫 본문에서 바로 앞 구간과 연속 10자 이상 일치한 부분입니다. 출처와 조건은 반복이 필요할 수 있습니다.</p>')
    if "cases" in report:
        out.append(case_table(report))
    for key, row in runs[-1]["articles"].items():
        case = report.get("cases", {}).get(key)
        out.append(f'<h2>{escape(case["label"] if case else key)}</h2>')
        if case:
            out.append(f'<p>{escape(case["question"])} <a href="{escape(case["source_url"])}">원문 ↗</a></p>')
        for field, label in (("errors", "차단"), ("warnings", "경고")):
            for prefix, status in (("new_", "새로 감지"), ("resolved_", "이번에 미감지")):
                for msg in row[prefix + field]:
                    out.append(f'<p>{status} · {label}　{escape(msg)}</p>')
        out.append('<details open><summary>도입에서 생긴 궁금증을 본문이 풀어주나요? 마지막 문단에 새 근거가 있나요?</summary><section>')
        for run in runs[-2:]:
            r = run["articles"][key]
            out.append(f'<article><h3>{escape(run["name"])}</h3>')
            for k, label in (("summary", "요약"), ("lead", "도입"), ("first_body", "첫 본문"), ("ending", "마지막 문단")):
                previous = {"lead": "summary", "first_body": "lead"}.get(k)
                body = mark_repeated(r[previous], r[k]) if previous else escape(r[k])
                out.append(f'<b>{label}</b><p>{body}</p>')
            if case:
                out.append("<details><summary>본문 전체 확인</summary>")
                for heading, text in r["sections"]:
                    out.append(f"<b>{escape(heading)}</b><p>{escape(text)}</p>")
                out.append("</details>")
            for msg in r["errors"] + r["warnings"]:
                out.append(f'<p><em>{escape(msg)}</em></p>')
            out.append('</article>')
        out.append('</section></details>')
    return "".join(out) + "</html>"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", nargs="+", type=Path)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--id", action="append")
    selection.add_argument("--suite", choices=SUITES)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--fail-on-new-error", action="store_true")
    args = parser.parse_args()
    if len(args.folders) < 2:
        parser.error("두 단계 이상을 지정하세요")
    try:
        report = compare(args.folders, SUITES.get(args.suite, args.id))
        if args.suite:
            verify_suite(report, args.suite)
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out / "comparison.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        path = args.out / "comparison.html"
        path.write_text(render(report), encoding="utf-8")
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    latest = report["runs"][-1]["articles"]
    print(path, "신규 차단", sum(bool(r["new_errors"]) for r in latest.values()), "편")
    return int(args.fail_on_new_error and any(r["new_errors"] for r in latest.values()))


if __name__ == "__main__":
    raise SystemExit(main())
