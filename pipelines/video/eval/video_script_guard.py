"""영상 각본 1층 가드(자동 Pass/Fail, 비용 0원). 운영 코드와 분리된 평가용 모듈이다(2026-12-21 시안).

입력: 각본 JSON(cuts[].narration / cuts[].caption). 호출 예:
    python3 video_script_guard.py script.json --case vid-20261220-01-policy --tone hamnida
수준: FAIL(통과 못 함) / WARN(통과하되 사람 확인) / INFO(참고) / PASS.
FAIL이 하나라도 있으면 2층 A/B 비교에 올리지 않는다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

_HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(_HERE.parent.parent / "common"))
from claim_guard import unsupported_numeric_claims, unsupported_party_terms  # noqa: E402
from content_style import common_problems  # noqa: E402

GOLDEN = _HERE / "ai-lens-video-golden-set-v1.jsonl"

# 길이 기준(2026-12-21 결정): 220~260자 목표, 280자 초과 경고. 글자 수는 운영 프롬프트 §0과 같이 문장부호를 세지 않는다.
LEN_PASS = (220, 260)
LEN_INFO = (200, 280)
LABEL_WORDS = (2, 4)
MAX_ATTRIB_CONSECUTIVE = 2

_PUNCT = re.compile(r"[.,?!…“”\"'‘’]")
_SENT_SPLIT = re.compile(r"(?<=[.?!])\s+")
_HAMNIDA = re.compile(r"(니다|니까)$")
_HAEYO = re.compile(r"(요|죠|지요)$")
_QUESTION = re.compile(r"(\?|까요|나요|가요|니까|ㄹ까|을까)$")
_EMPTY_Q = re.compile(r"여러분|보셨나요|아시나요|아셨나요|궁금하(?:지|시)|어떻게\s*생각|어떨까요|알고\s*계셨|적\s*있(?:나요|으신)|접하셨|낯설지")
_WRITTEN_FAIL = ["재차", "가급적", "되도록", "점을 들어", "아울러", "이에 따라", "거듭", "밝히며", "강조하며", "일컫"]
_WRITTEN_WARN = ["지적했", "바 있", "에 대해"]
_CONJ_START = ["그러면서", "반면에", "반면", "한편", "아울러", "또한", "이어서", "이어", "이에", "다만", "그러나", "하지만", "따라서"]
MAX_SENT_CHARS = 40
_QUOTE_RE = re.compile(r"“[^”]*”|\"[^\"]*\"|‘[^’]*’|'[^']*'")
_ATTRIB = re.compile(r"[다라]고\s*(?:했|밝혔|말했|설명했|강조했|주장했|전했|덧붙였)(?:습니다|어요|죠)")


def _caption_text(cap) -> str:
    if isinstance(cap, list):
        return " ".join(s.get("text", "") for s in cap if isinstance(s, dict)).strip()
    return (cap or "").strip()


def _sentences(cuts: list[dict]) -> list[tuple[int, str]]:
    out = []
    for i, c in enumerate(cuts, 1):
        for s in _SENT_SPLIT.split((c.get("narration") or "").strip()):
            if s.strip():
                out.append((i, s.strip()))
    return out


def _count(text: str) -> int:
    return len(_PUNCT.sub("", text))


def load_case(case_id: str | None) -> dict | None:
    if not case_id:
        return None
    for line in GOLDEN.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        if row["id"] == case_id:
            return row
    raise SystemExit(f"골든셋에 없는 케이스: {case_id}")


REQUIRED_KEYS = ("narration", "caption")


def schema_problems(script: dict) -> list[str]:
    """정리 전 원본의 키 문제(깨진 키·누락)를 센다. 모델 출력 결함 지표용."""
    out = []
    for i, c in enumerate(script.get("cuts") or [], 1):
        extra = sorted(set(c) - set(REQUIRED_KEYS))
        miss = [k for k in REQUIRED_KEYS if not isinstance(c.get(k), str)]
        if extra or miss:
            out.append(f"[컷{i}] " + (f"알 수 없는 키 {extra} " if extra else "") + (f"누락 {miss}" if miss else ""))
    return out


def sanitize(script: dict) -> dict:
    """알 수 없는 키를 제거한다. 필수 키가 없으면 그대로 두어 가드의 스키마 검사가 FAIL로 잡는다."""
    return {"cuts": [{k: v for k, v in c.items() if k in REQUIRED_KEYS} for c in (script.get("cuts") or [])]}


def check_script(script: dict, *, tone: str = "hamnida", case: dict | None = None) -> list[dict]:
    cuts = script.get("cuts") or []
    sents = _sentences(cuts)
    narr = " ".join(s for _, s in sents)
    caps = [_caption_text(c.get("caption")) for c in cuts]
    res: list[dict] = []

    def add(name: str, level: str, detail: str = "") -> None:
        res.append({"name": name, "level": level, "detail": detail})

    # 0. 스키마: cuts[].narration / caption 외 키·빈 값 금지(모델이 키 이름을 깨뜨린 사례: "nar원narration")
    sch = []
    for i, c in enumerate(cuts, 1):
        # 렌더러 각본은 type·data 같은 다른 키를 가지므로 여기서는 필수 값만 본다. 알 수 없는 키 제거는 script_adapter 몫이다.
        if not isinstance(c.get("narration"), str) or not c.get("narration", "").strip():
            sch.append(f"[컷{i}] narration 누락 또는 빈 값")
    add("스키마", "FAIL" if sch else "PASS", " / ".join(sch))

    # 1. 길이
    n = sum(_count(c.get("narration") or "") for c in cuts)
    if LEN_PASS[0] <= n <= LEN_PASS[1]:
        add("길이", "PASS", f"{n}자 (목표 {LEN_PASS[0]}~{LEN_PASS[1]})")
    elif LEN_INFO[0] <= n <= LEN_INFO[1]:
        add("길이", "INFO", f"{n}자 — 목표 범위 밖이나 경고 기준({LEN_INFO[0]}~{LEN_INFO[1]}) 안")
    else:
        add("길이", "WARN", f"{n}자 — 경고 기준({LEN_INFO[0]}~{LEN_INFO[1]}) 밖")

    # 1-1. 컷당 35자 이하(운영 초안 v1)
    over = [f"[컷{i}] {_count(c.get('narration') or '')}자" for i, c in enumerate(cuts, 1) if _count(c.get("narration") or "") > 35]
    add("컷당 35자 이하", "WARN" if over else "PASS", " / ".join(over))

    # 2. 씬당 1라벨(2~4단어)
    bad = []
    for i, t in enumerate(caps, 1):
        w = len(t.split())
        if not t:
            bad.append(f"[컷{i}] 라벨 없음")
        elif not LABEL_WORDS[0] <= w <= LABEL_WORDS[1]:
            bad.append(f"[컷{i}] {w}단어 \"{t}\"")
    for i, t in enumerate(caps, 1):
        if re.search(r"\bD-\d+", t):
            bad.append(f"[컷{i}] 원문에 없는 파생 표현 \"{t}\"")
    add("씬당 라벨", "FAIL" if bad else "PASS", " / ".join(bad) if bad else f"{len(cuts)}컷 모두 {LABEL_WORDS[0]}~{LABEL_WORDS[1]}단어")

    # 3. 어미 통일
    want, label = (_HAMNIDA, "습니다체") if tone == "hamnida" else (_HAEYO, "해요체")
    mixed = []
    for i, s in sents:
        core = _PUNCT.sub("", s).strip()
        if not want.search(core):
            mixed.append(f"[컷{i}] \"{s}\"")
    add("어미 통일(" + label + ")", "FAIL" if mixed else "PASS", " / ".join(mixed[:4]) if mixed else "모든 문장 통일")

    # 4. 금지·과장 표현
    probs = []
    gb = (case or {}).get("global_banned_terms", [])
    cb = (case or {}).get("case_banned_terms", [])
    all_text = narr + " " + " ".join(caps)
    src_all = (case or {}).get("source_text", "") + " " + (case or {}).get("headline", "")
    for w in gb + cb:
        if w in all_text and w not in src_all:  # 원문이 쓴 말은 허용(content_style.exaggeration_problems와 같은 원칙)
            probs.append(f"금지어 \"{w}\"")
    article = (case or {}).get("source_text", "")
    probs += common_problems(all_text, article)
    add("금지·과장 표현", "FAIL" if probs else "PASS", " / ".join(probs) if probs else "")

    # 5. 빈 질문형 오프닝·엔딩
    if sents:
        (fi, first), (li, last) = sents[0], sents[-1]
        fcore, lcore = _PUNCT.sub("", first), _PUNCT.sub("", last)
        if _QUESTION.search(first.rstrip()) or _QUESTION.search(fcore) or _EMPTY_Q.search(first):
            add("오프닝 질문", "FAIL", f"[컷{fi}] 질문형 오프닝 금지: \"{first}\"")
        else:
            add("오프닝 질문", "PASS")
        if _EMPTY_Q.search(last):
            add("엔딩 질문", "FAIL", f"[컷{li}] 빈 질문형 엔딩: \"{last}\"")
        elif _QUESTION.search(last.rstrip()) or _QUESTION.search(lcore):
            add("엔딩 질문", "WARN", f"[컷{li}] 질문형 엔딩 — 기사 사실에 근거한 구체 질문인지 사람 확인: \"{last}\"")
        else:
            add("엔딩 질문", "PASS")

    # 6. 귀속 어미 연속 반복
    flags = [bool(_ATTRIB.search(c.get("narration") or "")) for c in cuts]
    run = best = 0
    best_end = 0
    for idx, f in enumerate(flags, 1):
        run = run + 1 if f else 0
        if run > best:
            best, best_end = run, idx
    total_attr = sum(flags)
    if best > MAX_ATTRIB_CONSECUTIVE:
        add("귀속 어미 반복", "FAIL", f"'~라고 했습니다'류가 컷{best_end - best + 1}~{best_end}({best}컷) 연속 — 같은 화자의 말은 한 컷으로 합치거나 서술을 바꿔 연속 {MAX_ATTRIB_CONSECUTIVE}컷까지만")
    elif total_attr >= 5:
        add("귀속 어미 반복", "WARN", f"전체 {total_attr}컷이 '~라고 했습니다'류")
    else:
        add("귀속 어미 반복", "PASS", f"연속 최대 {best}, 전체 {total_attr}")

    # 7. 입말 규칙(2026-12-21 A/B 판정 반영): 문어체 한자어·전환 접속어·긴 문장
    wf = [w for w in _WRITTEN_FAIL if w in narr]
    ww = [w for w in _WRITTEN_WARN if w in narr]
    if wf:
        add("문어체 표현", "FAIL", ", ".join(wf) + " — 쉬운 입말로 바꿀 것")
    elif ww:
        add("문어체 표현", "WARN", ", ".join(ww) + " — 입말로 바꿀 수 있는지 확인")
    else:
        add("문어체 표현", "PASS")
    conj = [f"[컷{i}] \"{s_[:14]}…\"" for i, s_ in sents if any(re.match(rf"{c}[\s,]", s_ + " ") for c in _CONJ_START)]
    add("전환 접속어", "FAIL" if conj else "PASS", " / ".join(conj) if conj else "문장 첫머리 접속어 없음(컷 전환으로 넘김)")
    long_ = [f"[컷{i}] {_count(s_)}자" for i, s_ in sents if _count(s_) > MAX_SENT_CHARS]
    add("단문(문장당 %d자 이하)" % MAX_SENT_CHARS, "WARN" if long_ else "PASS", " / ".join(long_))
    dup = []
    for i, (c, t) in enumerate(zip(cuts, caps), 1):
        a_, b_ = t.replace(" ", ""), (c.get("narration") or "").replace(" ", "")
        if t and a_ and a_ in b_:
            dup.append(f"[컷{i}] 라벨 \"{t}\"을 나레이션이 그대로 읽음")
    add("라벨·나레이션 역할 분리", "FAIL" if dup else "PASS", " / ".join(dup))

    # 8. 기사 대조(케이스가 있을 때): 수치·정당 표기·케이스 규칙
    if article:
        nums = unsupported_numeric_claims(all_text, article, allow_converted_units=True)
        add("원문 없는 수치", "FAIL" if nums else "PASS", ", ".join(nums))
        party = unsupported_party_terms(all_text, article)
        add("원문 없는 정당 표기", "FAIL" if party else "PASS", ", ".join(party) if party else "")
        # 발언자 특유 표현은 따옴표 안에서만 쓴다
        qs = _QUOTE_RE.findall(narr)
        loose = []
        for t in case.get("quote_terms", []):
            if t in narr and not any(t in q for q in qs):
                loose.append(t)
            elif t in _QUOTE_RE.sub("", narr):
                loose.append(t)
        add("발언자 표현 따옴표", "FAIL" if loose else "PASS", ", ".join(f"\"{t}\"" for t in loose) + (" — 따옴표로 감싸 귀속" if loose else ""))
        # 이후 변경·시점 오염 금지
        later = [rx for rx in case.get("forbid_regex", []) if re.search(rx, all_text)]
        add("금지 패턴(시점 이후·곁가지)", "FAIL" if later else "PASS", ", ".join(later))
        # 필수 팩트 커버리지(누락은 사람 확인용 WARN)
        for gname, groups in (case.get("coverage_groups") or {}).items():
            miss_ = [g_[0] for g_ in groups if not any(t in all_text for t in g_)]
            add("커버리지: " + gname, "WARN" if miss_ else "PASS", ("누락: " + ", ".join(miss_)) if miss_ else "")
        # 전망·예상 문장에는 화자(출처)가 같은 문장 안에 있어야 한다
        if case.get("attribution_terms"):
            fw = re.compile(r"전망|예상|것으로 (?:봅|보|내다|분석|풀이)|계획")
            nospk = [f"[컷{i}] \"{s_[:22]}…\"" for i, s_ in sents
                     if fw.search(s_) and not any(t in s_ for t in case["attribution_terms"])]
            add("전망 문장 화자 명시", "WARN" if nospk else "PASS", " / ".join(nospk))
        holds = [t for t in case.get("hold_terms", []) if re.search(t, all_text)]
        add("보류 수치 사용(원문 대조 전)", "WARN" if holds else "PASS", ("사용됨: " + ", ".join(holds) + " — 기간 해석 사람 확인") if holds else "")
        hp = []
        for rule in case.get("hedge_pairs", []):
            for i, s_ in sents:
                if rule["term"] in s_ and not any(n_ in s_ for n_ in rule["need"]):
                    hp.append(f"[컷{i}] \"{rule['term']}\"에 {'/'.join(rule['need'])} 없음")
        add("단정 금지(주장·분석·개정안 표기)", "FAIL" if hp else "PASS", " / ".join(hp))
        miss_all = [g_ for g_ in case.get("required_term_groups", []) if not any(t in all_text for t in g_)]
        # 기준일(예: "15일", "17일")은 시점 혼동 방지를 위해 FAIL, 그 밖의 단순 포함 검사(예정·분석·풀이·주장 등)는 WARN
        is_date = lambda g_: all(re.fullmatch(r"\d{1,2}일", t) for t in g_)  # noqa: E731
        miss_date = [("/".join(g_)) for g_ in miss_all if is_date(g_)]
        miss = [("/".join(g_)) for g_ in miss_all if not is_date(g_)]
        add("기준일 표기", "FAIL" if miss_date else "PASS", ("누락: " + ", ".join(miss_date)) if miss_date else "")
        add("필수 표기(전망·주장·예정 등)", "WARN" if miss else "PASS", "누락: " + ", ".join(miss) if miss else "")
        off = [rx for rx in case.get("offtopic_regex", []) if re.search(rx, all_text)]
        add("곁가지(핵심 흐름 밖)", "WARN" if off else "PASS", ", ".join(off))
    return res


def summarize(res: list[dict]) -> str:
    lines = [f"  {r['level']:<4} {r['name']}" + (f" — {r['detail']}" if r["detail"] else "") for r in res]
    verdict = "FAIL" if any(r["level"] == "FAIL" for r in res) else "통과(경고 %d)" % sum(r["level"] == "WARN" for r in res)
    return "\n".join(lines) + f"\n  => {verdict}"


def passed(res: list[dict]) -> bool:
    return not any(r["level"] == "FAIL" for r in res)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--case")
    ap.add_argument("--tone", default="hamnida", choices=["hamnida", "haeyo"])
    a = ap.parse_args()
    out = check_script(json.loads(Path(a.script).read_text(encoding="utf-8")), tone=a.tone, case=load_case(a.case))
    print(summarize(out))
    sys.exit(0 if passed(out) else 1)
