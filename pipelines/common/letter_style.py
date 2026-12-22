"""레터 문체·화면 검수 — 2026-12-20 레터 점검 기준선(docs/prompt/letters/v17-report-baseline-2026-12-20.md) 6-2의 자동 검수.

순수 함수만 둔다(네트워크·파일 접근 없음). letters/pipeline.py 가 생성 직후 부르고, 걸리면 이유를 붙여 한 번 다시 쓰게 한다.
숫자 대조는 claim_guard.unsupported_numeric_claims 가 이미 맡으므로 여기서는 다루지 않는다.

- style_problems(): 다시 쓰게 할 문제(금지 표현, 해요체 섞임, 질문으로 시작하는 리드, 선택지 3개 미만 투표, 고정 라벨·이모지 소제목).
- review_flags(): 발행은 막지 않고 로그로만 남길 항목("처음·최초·유일·완성" — 범위·출처는 사람이 본다).
"""
from __future__ import annotations

import re
from decimal import Decimal

from letter_editing import commissioned_by_paper, denial_actor, has_denial, price_turn_years, quote_problems, side_topics, source_text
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


REPEATED_LEAD = "요약과 리드 문장이 겹친다. 출처와 조건을 지키고 리드에는 새 사례나 근거를 둔다"
HEADING_STYLE = "소제목 한다체 — 소제목 끝의 동사를 빼고 비교 지표나 사건을 나타내는 명사구로 바꾼다: "


def informal_headings(raw: str) -> list[str]:
    return [line for line in _lines(raw) if _HANDA_HEAD_RE.match(line)]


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
    if len(handa) >= 2 or _HANDA_END_RE.search(_QUOTE_RE.sub("", lead_text(raw))):
        problems.append(f"한다체 종결 {len(handa)}곳 — 직접인용 밖은 습니다체 하나로 쓴다")

    lead = lead_text(raw)
    first = re.split(r"(?<=[.?!])\s+", lead, maxsplit=1)[0] if lead else ""
    if first.rstrip().endswith("?"):
        problems.append("리드 첫 문장이 질문 — 장면이나 숫자로 시작한다")

    prose = re.split(r"^◾\s*투표", body, maxsplit=1, flags=re.M)[0]
    if re.search(r"(?:^|[.!?]\s+|\n)다음(?:에)?\s*확인(?:할)?\s*(?:지표는|지점은|숫자는|것은)", _QUOTE_RE.sub("", prose)):
        problems.append("고정 결말을 빼고 원문에 있는 마지막 새 사실이나 인용에서 끝낸다")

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
    handa_heads = informal_headings(raw)
    if handa_heads:
        problems.append(HEADING_STYLE + " / ".join(h[:30] for h in handa_heads[:3]))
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


def repeats_sentence(previous: str, following: str) -> bool:
    """앞 구간의 긴 문장을 어미 정도만 바꿔 다시 썼는지 검사한다."""
    def triples(sentence: str) -> set[str]:
        words = re.sub(r"[^가-힣a-z0-9]", "", sentence.lower())
        return {words[i:i + 3] for i in range(len(words) - 2)}

    before = [triples(sentence) for sentence in _SENT_SPLIT_RE.split(previous)]
    for sentence in _SENT_SPLIT_RE.split(following):
        current = triples(sentence)
        if len(current) >= 25 and any(
            len(old & current) >= 0.8 * max(len(old), len(current)) for old in before
        ):
            return True
    return False


def attribution_problems(raw: str, source: str) -> list[str]:
    """레터 입력에 명시된 취재 정보만 재작성 피드백으로 사용한다."""
    body = _body_text(raw)
    issues = []
    from letter_parse import parse_letter_summary_bullets
    deck = parse_letter_summary_bullets(raw)
    if "[핵심 요약]" in raw:
        if len(deck) != 1 or len(re.split(r"(?<=[.!?])\s+", deck[0])) > 2:
            issues.append("핵심 요약을 불릿 한 줄에 1~2문장으로 쓴다")
    if re.search(r"서울경제(?:신문)?\s+[가-힣]{2,5}(?:[·,]\s*[가-힣]{2,5})*\s+기자(?:가|는|의|\s|$)", raw):
        issues.append("개인 기자명을 빼고 매체명으로 출처를 표시한다")
    if re.search(r"^\[원문 제목\] *\[단독\]", source, re.M) and "단독" not in body:
        issues.append("단독 보도 누락 — 리드나 첫 본문에 출처와 함께 밝힌다")
    article = source_text(source)
    if "[리드" in raw and "[핵심 요약]" in raw and not _title_block(raw):
        issues.append("제목은 [제목] 뒤에 한 줄로 쓰고 개정안과 확정 사항을 구분한다")
    prose = re.split(r"^◾\s*투표", body, maxsplit=1, flags=re.M)[0]
    sections = re.split(r"^(?:◾|##)\s*", prose, flags=re.M)[1:]
    if not has_denial(article):
        lead = lead_text(raw)
        if repeats_sentence(" ".join(deck), lead):
            issues.append(REPEATED_LEAD)
        if sections and repeats_sentence(lead, sections[0].partition("\n")[2]):
            issues.append("리드와 첫 본문 문장이 겹친다. 첫 본문은 같은 사건의 다른 조건이나 반응으로 잇는다")
    for section in sections:
        heading, _, detail = section.partition("\n")
        if (re.search(r"수익성|이익률", heading) and re.search(r"판매가격|판매가|단가", detail)
                and not re.search(r"이익|수익|마진", detail)):
            issues.append("소제목의 수익성·이익률을 뒷받침하는 근거가 없다. 실제 비교한 가격 지표로 쓴다")
    if sections:
        for number, line in side_topics(article).items():
            if any(phrase in sections[-1] for phrase in re.findall(r"[가-힣A-Za-z]+(?: [가-힣A-Za-z]+){3}", line)
                   if len(phrase) >= 12 and article.count(phrase) == 1):
                issues.append(f"원문 {number}번 문단의 추가 안건이 결말에 섞였다. 중심 사건과 관계없는 내용만 빼고 반론과 조건은 지킨다")
                break
    # 같은 회사의 계좌 개설 방식이 빠지면 혜택 대상이 확대돼 보일 수 있다.
    # 같은 문장에 여러 회사가 나와도 다른 회사의 조건을 가져오지 않는다.
    def company_clauses(text):
        parts = re.split(r"([가-힣A-Za-z0-9]{1,16}증권)(?:은|는|이|가|에서)\s+", text)
        for company, tail in zip(parts[1::2], parts[2::2]):
            yield company, re.split(r"[.!?\n]", tail, 1)[0][:80]

    conditions = set()
    for company, clause in company_clauses(article):
        match = re.search(r"비대면 (종합계좌|계좌)를? ?(?:처음 |새로 )?개설", clause)
        if match:
            conditions.add((company, match[1]))
    for company, clause in company_clauses(prose):
        match = re.search(r"(종합계좌|계좌)를?\s*(?:(?:처음|새로)\s*)?(?:개설|열(?:거나|면|어|고|었|기|때)|연\s*고객)", clause)
        if match and (company, match[1]) in conditions and "비대면" not in clause:
            issues.append(f"{company}의 비대면 {match[1]} 개설 조건이 빠졌는지 확인하고 원문대로 쓴다")
    if "개정안" in article and "현행" not in article:
        poll = re.search(r"^◾ *투표[^\n]*(?:\n[ \t]*①[^\n]*)?", raw, re.M)
        if poll and "현행" in poll[0]:
            issues.append("투표에서 개정안을 현행 제도로 표현했다. 개정안의 조건을 가정해 질문과 선택지를 쓴다")
    if "영업이익률" in prose and "영업이익률" not in article and re.search(r"영업이익[이가은는] (?:현재 )?[0-9~., ]+%", article):
        issues.append("원문의 영업이익을 영업이익률로 바꾸지 않는다. 지표가 불분명한 수치는 생략한다")
    turns = price_turn_years(article)
    if turns and not has_denial(article):
        prices = re.compile(r"\d[\d,]*(?:\.\d+)? *(?:달러|원|엔)")
        shared = set(prices.findall(" ".join(deck))) & set(prices.findall(lead_text(raw)))
        if len(shared) >= 3:
            issues.append("요약과 리드에 같은 가격이 세 개 이상 반복된다. 요약에는 변화 방향과 결과를, 리드에는 시점별 가격을 둔다")
    for year in sorted(turns):
        for text in [*_title_block(raw), lead_text(raw), *deck]:
            if (re.search(rf"가격.{{0,20}}{year}까지.{{0,12}}(?:하락|내려|떨어|낮아)", text)
                    and not re.search(r"오른|오를|오르|올랐|올라|정점|상승|고점|반등", text)):
                issues.append(f"가격 전망에서 내년 상승이 빠졌다. {year}까지 하락과 {year}에 올해보다 낮아진다는 비교를 구분한다")
                break
    actor = denial_actor(article)
    if actor:
        for label, text in (("리드", lead_text(raw)), ("요약", " ".join(deck))):
            if text and actor not in text:
                issues.append(f"{label}에 원문 반박 주체({actor})를 명시한다")
    agency = commissioned_by_paper(article)
    if agency:
        if not any("서울경제" in sentence and agency in sentence and "의뢰" in sentence
                   for sentence in re.split(r"[.!?]\s+|\n", prose)):
            issues.append(f"조사 출처 누락 — 서울경제가 {agency}에 의뢰한 사실을 같은 문장에 쓴다")
    if vote_choice_count(raw) is None:
        issues.append("투표 누락 — 기사에 근거한 선택지 3개를 쓴다")
    return issues


def editorial_problems(raw: str, source: str) -> list[str]:
    """원문에 명시된 표현만 검사한다. 팩트시트와 보도일 메타데이터는 사건 근거가 아니다."""
    from letter_parse import parse_letter_summary_bullets, parse_letter_title

    article = source_text(source)
    lead = lead_text(raw)
    deck = parse_letter_summary_bullets(raw)
    title = parse_letter_title(raw) or ""
    issues = quote_problems(raw, article)
    # 명시적인 작성·공유 부인과 보도 반박만 차단한다. 일반적인 찬반 기사는 제외.
    if has_denial(article):
        for label, text in (("리드", lead), ("요약", deck[0] if deck else "")):
            if not re.search(r"부인|반박|사실(?:이|과)?\s*(?:없|아니|달|다르)|적이?\s*없|"
                             r"(?:작성|공유|배포)[^.!?\n]{0,25}않았다고", text):
                issues.append(f"{label}에 원문에 있는 반박과 그 주체를 함께 명시한다")
    for day, event in re.findall(r"(\d{1,2}일) [^.\n]{1,20}에 따르면 [^.\n]{0,35}최근 [^.\n]{0,35}(간담회|회동|회의)", article):
        if re.search(rf"(?<!\d){day}(?![^.\n]*(?:따르면|최근))[^.\n]{{0,35}}{event}[을를]?\s*(?:열|갖|개최)", raw):
            issues.append(f"보도일 {day}을 {event} 날짜로 쓰지 않는다. 원문은 최근이다")
    for text in (title, lead, *deck):
        issues.extend(qualifier_problems(text, article))
    # 수치 두 개가 각각 원문에 있어도 "2.52GW는 25GW에 해당"은 잘못된 관계다.
    # 목적어의 단위까지 동일하고 직접 등치한 경우만 잡는다. "25GW의 10분의 1"은 허용한다.
    equivalence = re.compile(
        r"(?<![\d.,])([\d]+(?:,\d{3})*(?:\.\d+)?) *(GW|MW|조 원|억 원|만 원|%)(?:은|는|이|가) "
        r"([^.!?\n]{0,70}?)(?<![\d.,])([\d]+(?:,\d{3})*(?:\.\d+)?) *\2(?:에 해당|와 같|과 같)"
    )
    for left, unit, between, right in equivalence.findall(raw.replace("**", "")):
        if re.search(r"합계|가량|반올림|약 |안팎|환산|수준|육박|거의", between):
            continue
        if Decimal(left.replace(",", "")) != Decimal(right.replace(",", "")):
            issues.append(f"{left}{unit}와 {right}{unit}를 같은 값으로 썼다. 원문 비교 기준과 배수를 보존하거나 등치 문장을 뺀다")
    return list(dict.fromkeys(issues))


def qualifier_problems(text: str, article: str) -> list[str]:
    """생성된 레터와 별도로 선정하는 최종 제목에 동일한 한정어 검사를 적용한다."""
    issues = []
    for subject in re.findall(r"한국인\s*추정\s*(계정|계좌)", article):
        if re.search(rf"한국인\s*{subject}", text):
            issues.append(f"한국인 추정 {subject}의 추정 표기를 유지한다")
    dates = re.findall(r"이르면\s*((?:올해|내년|다음 달|이달|[0-9]{4}년) *(?:초|말|상반기|하반기|[0-9]{1,2}월))", article)
    for date in dates:
        if date in text and "이르면" not in text:
            issues.append(f"일정의 한정어 '이르면 {date}'를 제목·리드·요약에도 유지한다")
    return issues
