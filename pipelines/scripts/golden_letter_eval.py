"""레터 골든셋 회귀 시험 — 운영 DB 프롬프트를 바꾸기 전에 새 프롬프트를 골든셋으로 돌려 본다.

입력
- 골든셋(jsonl): id·source_article(sedaily.com/article/{key})·expected_action·before_text·after_text(사람이 고친 정답)
- 평가표(json): hard_rules_code(금지 도입·금지 표현·최상급·진행형·대비 상한 등)
- 원문: 파이프라인과 같은 입력(s3://sedaily-news-xml-storage/daily-xml/YYYYMMDD.xml, discovery/pipeline.py 파서)

하는 일
1. 원문이 단신(letter_style.is_brief_article)이면 "skipped_brief" — 발행 경로(publishing.publish_article)와 같은 판정이다.
2. 아니면 letters/pipeline.run_article 로 레터를 만들고(프롬프트는 LENS_PROMPT_FILE_LETTERS), headline.generate 로 제목을 만든다.
3. 운영 Before · 새 생성본 · 사람 After 세 가지를 같은 자로 잰다(style_problems + 평가표 hard rules + 원문 밖 수치).

운영 DB·CMS에는 쓰지 않는다. Bedrock 은 태그된 application inference profile(letters_sonnet5, headline_sonnet46)로만 부른다.

예)
  cd pipelines
  LENS_PROMPT_FILE_LETTERS=../docs/prompt/letters/v17-report-baseline-2026-12-20.md \\
    python3 scripts/golden_letter_eval.py ../ai-lens-letter-golden-set-v1.jsonl ../ai-lens-letter-eval-rubric.json \\
      --xml-dates 20261217 --out /tmp/golden-eval
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT / "common"))

import publishing  # noqa: E402
from claim_guard import unsupported_numeric_claims  # noqa: E402
from letter_parse import parse_letter_summary_bullets, parse_letters  # noqa: E402
from letter_style import article_sentence_count, is_brief_article, style_problems  # noqa: E402

discovery = publishing.load_module("golden_eval_discovery", _ROOT / "discovery" / "pipeline.py")
letters_mod = publishing.load_module("golden_eval_letters", _ROOT / "letters" / "pipeline.py")


# ── 골든셋 마크다운(**제목**, **01 소식 — …**) → 파이프라인 출력 마커 형식 ──────────────
def golden_to_markers(md: str) -> str:
    """골든셋 before/after 본문을 [제목]/[리드]/◾ 형식으로 바꿔 style_problems 를 같은 자로 적용한다."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", md.strip()) if p.strip()]
    out: list[str] = []
    for i, p in enumerate(paras):
        lines = p.split("\n")
        m = re.match(r"^\*\*(.+?)\*\*\s*(?:[—–-]\s*(.*))?$", lines[0])
        if i == 0 and m:
            out.append(f"[제목] {m.group(1)}")
            if len(lines) > 1:  # 사람 After 는 제목 다음 줄이 덱
                out.append("[핵심 요약]\n- " + " ".join(lines[1:]))
            continue
        if m and (len(m.group(1)) <= 60):
            out.append(f"◾ {m.group(1)}")
            rest = " ".join(([m.group(2)] if m.group(2) else []) + lines[1:]).strip()
            if rest:
                out.append(rest)
            continue
        if not any(x.startswith("[리드]") for x in out):
            out.append("[리드] " + " ".join(lines))
        else:
            out.append(" ".join(lines))
    # [핵심 요약]은 문체 검사 대상에서 빠지도록 맨 뒤로 보낸다.
    deck = [x for x in out if x.startswith("[핵심 요약]")]
    body = [x for x in out if not x.startswith("[핵심 요약]")]
    return "\n\n".join(body + deck)


def plain_body(marked: str) -> str:
    return " ".join(p for p in parse_letters(marked) if not p.startswith("◾"))


def title_of(marked: str) -> str:
    m = re.search(r"^\[제목\]\s*(.+)$", marked, flags=re.MULTILINE)
    return m.group(1).strip() if m else ""


def measure(marked: str, source: str, rules: dict) -> dict:
    body = plain_body(marked)
    first = re.split(r"(?<=[.?!])\s+", body, maxsplit=1)[0] if body else ""
    hard = rules.get("hard_rules_code", {})
    opening_hits = [p for p in hard.get("banned_opening_patterns", []) if re.search(p, first)]
    phrase_hits = [p for p in hard.get("banned_phrases", []) if p in body]
    superl = sorted(set(re.findall("|".join(hard.get("require_scope_for_superlatives", ["처음"])), body)))
    progressive = len(re.findall(r"고\s*있(?:어요|습니다|다)", body))
    not_a_but_b = len(re.findall(r"아니라", body))
    vote = re.search(r"투표[^\n]*\n?([^\n]*)", marked)
    poll = len(re.findall(r"[①-⑨]", vote.group(0))) if vote else None
    title = title_of(marked)
    return {
        "title": title,
        "title_end": "습니다체" if re.search(r"니다\s*\S?$", re.sub(r"\s*[\U0001F300-\U0001FAFF\u2600-\u27BF]️?\s*$", "", title)) else "기타",
        "chars": len(body),
        "first_sentence": first[:60],
        "style_problems": style_problems(marked),
        "rubric_opening_hits": opening_hits,
        "rubric_phrase_hits": phrase_hits,
        "superlatives": superl,
        "progressive": progressive,
        "not_a_but_b": not_a_but_b,
        "poll_options": poll,
        "summary_bullets": len(parse_letter_summary_bullets(marked)),
        "unsupported_numbers": unsupported_numeric_claims(marked, source) if source else [],
    }


def load_sources(dates: list[str], profile: str | None) -> dict[str, dict]:
    by_key: dict[str, dict] = {}
    for d in dates:
        for a in discovery.fetch_articles(d, profile):
            if a.get("key"):
                by_key[a["key"]] = a
    return by_key


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("golden")
    ap.add_argument("rubric")
    ap.add_argument("--xml-dates", default="20261217", help="원문을 찾을 daily-xml 날짜(쉼표 구분)")
    ap.add_argument("--profile", default=None)
    ap.add_argument("--out", default="/tmp/golden-letter-eval")
    ap.add_argument("--only", default="", help="이 id 들만(쉼표 구분)")
    args = ap.parse_args()

    if not os.environ.get("LENS_PROMPT_FILE_LETTERS"):
        sys.exit("LENS_PROMPT_FILE_LETTERS 를 지정하세요(시험할 레터 프롬프트 파일). 운영 프롬프트로 돌리지 않습니다.")

    rules = json.loads(Path(args.rubric).read_text(encoding="utf-8"))
    golden = [json.loads(l) for l in Path(args.golden).read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.only:
        keep = set(args.only.split(","))
        golden = [g for g in golden if g["id"] in keep]
    sources = load_sources(args.xml_dates.split(","), args.profile)
    out_root = Path(args.out)
    out_root.mkdir(parents=True, exist_ok=True)

    import headline  # noqa: E402 — Bedrock 호출 모듈은 실제로 생성할 때만 불러온다

    report = []
    for g in golden:
        key = g["source_article"].rstrip("/").split("/")[-1]
        art = sources.get(key)
        row = {"id": g["id"], "expected_action": g["expected_action"], "source_found": bool(art)}
        if not art:
            print(f"[{g['id']}] 원문 {key} 를 daily-xml({args.xml_dates})에서 못 찾음")
            report.append(row)
            continue
        content = art["content"]
        row["source_sentences"] = article_sentence_count(content)
        row["before"] = measure(golden_to_markers(g["before_text"]), content, rules)
        row["human_after"] = measure(golden_to_markers(g["after_text"]), content, rules)
        if is_brief_article(content):
            row["action"] = "skipped_brief"
            print(f"[{g['id']}] 단신 제외 — 원문 {row['source_sentences']}문장")
            report.append(row)
            continue
        row["action"] = "generate_letter"
        # 운영 발행 경로(publishing.publish_article)와 같게 공용 팩트시트(기준일·핵심 숫자)를 원문 뒤에 붙인다.
        from facts_extract import extract_facts  # noqa: E402
        facts = extract_facts(content, g["date"].replace("-", ""))  # YYYYMMDD
        src_path = out_root / f"{g['id']}_article.txt"
        src_path.write_text(content + (f"\n\n---\n[공용 팩트시트]\n{facts}" if facts else ""), encoding="utf-8")
        letter_path = letters_mod.run_article(g["id"], str(src_path), out_root)
        raw = letter_path.read_text(encoding="utf-8")
        paragraphs = parse_letters(raw)
        picked = headline.generate(art["title"], art.get("sub_title") or "", "\n".join(paragraphs), art.get("top_category") or "")
        if picked:
            raw = re.sub(r"^\[제목\].*$", f"[제목] {picked['title']}", raw, count=1, flags=re.MULTILINE)
        row["v17"] = measure(raw, content, rules)
        row["v17"]["headline_source"] = "headline.generate" if picked else "레터 [제목] 폴백"
        (out_root / g["id"] / "레터_제목반영.md").write_text(raw, encoding="utf-8")
        report.append(row)

    (out_root / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n보고서: {out_root / 'report.json'}")


if __name__ == "__main__":
    main()
