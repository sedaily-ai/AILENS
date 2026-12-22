"""레터 문체·화면 검수 — 2026-12-20 레터 점검 기준선(docs/prompt/letters/v17-report-baseline-2026-12-20.md) 6-2의 자동 검수.

순수 함수만 둔다(네트워크·파일 접근 없음). letters/pipeline.py 가 생성 직후 부르고, 걸리면 이유를 붙여 한 번 다시 쓰게 한다.
숫자 대조는 claim_guard.unsupported_numeric_claims 가 이미 맡으므로 여기서는 다루지 않는다.

- style_problems(): 다시 쓰게 할 문제(금지 표현, 해요체 섞임, 질문으로 시작하는 리드, 선택지 3개 미만 투표, 고정 라벨·이모지 소제목).
- review_flags(): 발행은 막지 않고 로그로만 남길 항목("처음·최초·유일·완성" — 범위·출처는 사람이 본다).
"""
from __future__ import annotations

import re

from content_style import QUOTE_RE as _QUOTE_RE, text_problems

# 금지 표현·인용·내부 용어 검사는 4포맷 공통 모듈(content_style, 2026-12-21)로 옮겼다. 여기서는 레터 고유 형식과 말투만 본다.

# 고정 라벨(옛 프롬프트의 소식·실체·숫자·다른 시각)과 "한 가지만 기억한다면"·"에디터 노트" 칸.
# 라벨 뒤 경계는 콜론·대시·줄끝으로 본다(공백만 있으면 내용 소제목이다 — '◾ 숫자 하나로 보는 판단 기준', 2026-12-21)(\b는 한글 뒤 조사를 경계로 보지 않아 "숫자:"·"숫자 —"를 놓칠 수 있다).
# 앞에 올 수 있는 것은 이모지나 번호("01")뿐이다 — 아무 낱말이나 허용하면 "전망과 숫자 사이의 간격"이 라벨로 잡혔다(2026-12-20 골든셋).
_OLD_LABEL_RE = re.compile(r"^◾\s*(?:[\U0001F300-\U0001FAFF\u2600-\u27BF]\uFE0F?\s*|\d{1,2}\s*)?"
                           r"(?:소식|실체|숫자|다른\s*시각|한\s*가지만\s*기억(?:한다면)?|에디터\s*노트)(?=\s*(?:[:：—–-]|$))")
# v17 블록 이름을 그대로 소제목으로 쓴 경우(소제목은 내용을 말해야 한다).
_BLOCK_NAME_HEAD_RE = re.compile(r"^◾\s*(?:오늘의?\s*)?(?:리드|턴|본문|조건|남는\s*것|다음\s*확인|판단\s*기준)\s*$")
_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")
# 해요체 종결. "필요./중요./수요./주요./개요./소요." 같은 명사 종결은 뺀다.
# 문장부호 없이 줄이 끝나는 경우도 잡는다 — 투표 질문("◾ 투표: 어떻게 느끼셨나요")은 물음표 없이 나왔다(2026-12-20 4편 재생성).
_HAEYO_END_RE = re.compile(r"(?<![필중수주개소])요(?:[.?!](?=\s|$)|\s*$)", re.MULTILINE)
_SUPERLATIVE_RE = re.compile(r"처음|최초|유일|완성")
# 한다체 종결("~했다.", "~이다."). 습니다체("~니다.")는 뺀다.
_HANDA_END_RE = re.compile(r"(?<!니)다[.!](?=\s|$)")
# 소제목 한다체(마침표가 없어 _HANDA_END_RE 에 안 걸린다 — 12/19 일본은행 편 "◾ 31년 만의 금리에도 시장은 잠잠했다").
_HANDA_HEAD_RE = re.compile(r"^◾(?!\s*투표).*(?<!니)다\s*$")


def _strip_code_fence(raw: str) -> str:
    return re.sub(r"^```\w*\n|```$", "", raw.strip(), flags=re.MULTILINE).strip()


def _lines(raw: str) -> list[str]:
    return [l.strip() for l in _strip_code_fence(raw).split("\n") if l.strip()]


def _body_text(raw: str) -> str:
    """[핵심 요약]·[용어]·자료 줄 앞까지의 본문(제목 포함). 덱·용어 설명은 문체 검사 대상이 아니다."""
    out: list[str] = []
    for line in _lines(raw):
        if line.startswith("[핵심 요약]") or line.startswith("[용어]"):
            break
        if re.match(r"^[-–—]{1,3}\s*자료\s*[:：]", line) or line.startswith("자료:"):
            continue
        out.append(re.sub(r"^\[(?:제목|리드[^\]]*)\]\s*", "", line))
    return "\n".join(out)


def lead_text(raw: str) -> str:
    """[리드] 문단. 같은 줄에 쓰거나 다음 줄부터 쓰는 두 형식을 모두 읽는다."""
    lines = _lines(raw)
    buf: list[str] = []
    inside = False
    for line in lines:
        if line.startswith("[리드"):
            inside = True
            rest = re.sub(r"^\[리드[^\]]*\]\s*", "", line)
            if rest:
                buf.append(rest)
            continue
        if inside:
            if line.startswith("◾") or line.startswith("##") or line.startswith("["):
                break
            buf.append(line)
    return " ".join(buf).strip()


def vote_choice_count(raw: str) -> int | None:
    """투표 칸의 보기 개수. 투표 칸이 없으면 None."""
    lines = _lines(raw)
    for i, line in enumerate(lines):
        if re.match(r"^◾\s*(?:\S+\s*)?투표", line):
            text = line + " " + (lines[i + 1] if i + 1 < len(lines) and not lines[i + 1].startswith(("◾", "[", "-")) else "")
            return len(re.findall(r"[①-⑨]", text))
    return None


def style_problems(raw: str) -> list[str]:
    """다시 쓰게 할 문체·화면 문제. 비어 있으면 통과."""
    problems: list[str] = []
    body = _body_text(raw)
    unquoted = _QUOTE_RE.sub("", body)

    problems.extend(p for p in text_problems(body) if p.startswith("금지 표현"))

    haeyo = _HAEYO_END_RE.findall(unquoted)
    if haeyo:
        problems.append(f"해요체 종결 {len(haeyo)}곳 — 직접인용 밖은 습니다체 하나로 쓴다")

    handa = _HANDA_END_RE.findall(unquoted)
    if len(handa) >= 2:
        problems.append(f"한다체 종결 {len(handa)}곳 — 직접인용 밖은 습니다체 하나로 쓴다")

    lead = lead_text(raw)
    first = re.split(r"(?<=[.?!])\s+", lead, maxsplit=1)[0] if lead else ""
    if first.rstrip().endswith("?"):
        problems.append("리드 첫 문장이 질문 — 장면이나 숫자로 시작한다")

    n = vote_choice_count(raw)
    if n is not None and n != 3:
        problems.append(f"투표 선택지 {n}개 — 정확히 3개로 쓴다")

    bad_heads = [l for l in _lines(raw) if l.startswith("◾") and not re.match(r"^◾\s*투표", l)
                 and (_OLD_LABEL_RE.match(l) or _EMOJI_RE.search(l)
                      or re.match(r"^◾\s*아직\s*(?:확인|확정)되지\s*않은", l))]
    if bad_heads:
        problems.append("소제목에 고정 라벨·이모지: " + " / ".join(h[:30] for h in bad_heads[:3]))
    block_heads = [l for l in _lines(raw) if _BLOCK_NAME_HEAD_RE.match(l)]
    if block_heads:
        problems.append("블록 이름을 소제목으로 씀(내용을 말하는 소제목으로): " + " / ".join(block_heads[:3]))

    title_lines = _title_block(raw)
    if len(title_lines) > 1:
        problems.append("[제목]이 두 줄 이상 — 제목 한 줄만 쓰고 덱은 [핵심 요약]에 쓴다")

    problems.extend(p for p in text_problems(body) if not p.startswith("금지 표현"))
    handa_heads = [l for l in _lines(raw) if _HANDA_HEAD_RE.match(l)]
    if handa_heads:
        problems.append("소제목 한다체 — 소제목도 습니다체나 명사로 끝낸다: " + " / ".join(h[:30] for h in handa_heads[:3]))
    return problems


def _title_block(raw: str) -> list[str]:
    """[제목] 다음, [리드] 전까지의 줄(같은 줄에 쓴 제목 포함)."""
    out: list[str] = []
    inside = False
    for line in _lines(raw):
        if line.startswith("[제목]"):
            inside = True
            rest = line[len("[제목]"):].strip()
            if rest:
                out.append(rest)
            continue
        if inside:
            if line.startswith(("[", "◾", "##")):
                break
            out.append(line)
    return out


def review_flags(raw: str) -> list[str]:
    """발행은 막지 않고 사람이 확인할 항목."""
    words = sorted(set(_SUPERLATIVE_RE.findall(_QUOTE_RE.sub("", _body_text(raw)))))
    return [f"최상급 표현 확인 필요(범위·출처): {', '.join(words)}"] if words else []


# 단신 판정(기준선 6-4): 원문이 사진 캡션·단신(3문장 이하)이면 레터 대상에서 제외한다.
# 문장 수만으로는 짧은 사진 설명(고려대 학생총회 107자, 2026-12-19)이 통과했다 → 글자 수 하한을 함께 본다.
# 12/18 daily-xml 396건 중 250자 미만은 17건(4%), 10분위 357자라 정상 기사는 걸리지 않는다.
BRIEF_MAX_SENTENCES = 3
BRIEF_MIN_CHARS = 250
_SENT_SPLIT_RE = re.compile(r"(?<=[.?!])\s+|\n+")


def article_sentence_count(content: str) -> int:
    """원문 문장 수. 한글 8자 미만 조각(바이라인·사진 설명 꼬리 등)은 문장으로 세지 않는다."""
    parts = _SENT_SPLIT_RE.split((content or "").strip())
    return sum(1 for p in parts if len(re.findall(r"[가-힣]", p)) >= 8)


def article_char_count(content: str) -> int:
    """공백·문장부호를 뺀 한글+숫자 글자 수."""
    return len(re.findall(r"[가-힣0-9]", content or ""))


def is_brief_article(content: str) -> bool:
    return article_sentence_count(content) <= BRIEF_MAX_SENTENCES or article_char_count(content) < BRIEF_MIN_CHARS

def attribution_problems(raw: str, source: str) -> list[str]:
    """레터 입력에 명시된 취재 정보만 재작성 피드백으로 사용한다."""
    body = _body_text(raw)
    issues = []
    byline = re.search(r"^\[원문 기자명\] (.+)$", source, re.M)
    if byline and any(name not in body for name in byline[1].split("·")):
        issues.append("기자명 누락 — 원문 기자명을 본문에 쓴다")
    if re.search(r"^\[원문 제목\] *\[단독\]", source, re.M) and "단독" not in body:
        issues.append("단독 보도 누락 — 리드나 첫 본문에 출처와 함께 밝힌다")
    if vote_choice_count(raw) is None:
        issues.append("투표 누락 — 기사에 근거한 선택지 3개를 쓴다")
    return issues
