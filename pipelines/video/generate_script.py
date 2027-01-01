"""video 파이프라인 1단계 — 기사 1건 → 렌더용 각본 JSON.

pipelines/common(ddb_prompt, bedrock_client)을 재사용해 Bedrock Claude로 각본을 만든다.
Node 프로젝트(video/) 안에 있지만 렌더(scripts/render.ts)와는 별개로 실행한다.
fix_script()는 장식성 필드(아이콘, 빈 data, 커넥터 variant, stat 값 형식)만 자동 보정한다.
stat/diagram/chart 컷의 data가 비었거나 chart.points가 2개 미만이면 채우지 않고 에러로 멈춘다.
임의로 채우면 없는 통계를 지어내는 셈이기 때문이다.
"""
import datetime as dt
import json
import math
import os
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt
from bedrock_client import call_text
from claim_guard import build_party_guardrail, unsupported_numeric_claims, unsupported_party_terms
from content_rules import build_content_rules
from content_style import common_problems
from json_extract import extract_json_object, extract_json_with_key

# src/components/Icon.tsx의 ICON_MAP과 반드시 같이 갱신할 것 — 여기 없는
# 키는 렌더 시 HelpCircle(물음표)로 조용히 폴백되어 화면이 부실해진다.
ICON_WHITELIST = {
    "smartphone", "arrow-right", "arrow-down", "coin", "coins",
    "alert-triangle", "shield-alert", "phone-call", "credit-card",
    "file-warning", "megaphone", "info", "trending-down", "trending-up",
    "landmark", "scale", "users", "building", "croissant", "map-pin", "car",
}

# 화이트리스트 밖 아이콘 키에 대한 키워드 휴리스틱(모델이 실제로 만들어낸 이름 기준).
# 아이콘은 장식이라 오탐해도 사실관계에 영향이 없다.
_ICON_KEYWORD_FALLBACK = [
    ("up", "trending-up"),
    ("down", "trending-down"),
    ("car", "car"),
    ("chip", "building"),
    ("cpu", "building"),
    ("semiconductor", "building"),
    ("factory", "building"),
    ("pill", "trending-down"),
    ("shuffle", "arrow-right"),
    ("swap", "arrow-right"),
    ("money", "coins"),
    ("coin", "coins"),
    ("warn", "alert-triangle"),
    ("alert", "alert-triangle"),
    ("shield", "shield-alert"),
    ("phone", "phone-call"),
    ("bank", "landmark"),
    ("gov", "landmark"),
    ("scale", "scale"),
    ("court", "scale"),
    ("people", "users"),
    ("user", "users"),
]


def _fallback_icon(name: str) -> str:
    lowered = name.lower()
    for keyword, replacement in _ICON_KEYWORD_FALLBACK:
        if keyword in lowered:
            return replacement
    return "info"


def _fix_icon(name: str, allowed: set[str] = ICON_WHITELIST) -> str:
    if name in allowed:
        return name
    fixed = _fallback_icon(name)
    return fixed if fixed in allowed else "info"

def _photo_reachable(url: str) -> bool:
    """렌더러는 사진을 못 불러오면 렌더 자체가 실패하므로, 첫 컷 사진은 미리 열리는지 확인한다."""
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "ailens-video"})
        with urllib.request.urlopen(req, timeout=5) as res:
            return 200 <= res.status < 400
    except Exception:  # noqa: BLE001 — 사진이 안 열리면 아이콘으로 그린다(아래 fix_script)
        return False


def fix_script(
    script: dict, *, photo_url: str | None = None, photo_caption: str | None = None
) -> tuple[dict, list[str]]:
    """안전한 결함(장식성 필드)만 자동 수정. 반환: (수정된 script, 적용된 수정 로그)"""
    applied: list[str] = []
    fixed_cuts = []
    allowed_icons = ICON_WHITELIST
    for i, cut in enumerate(script.get("cuts", [])):
        cut_type = cut.get("type")
        tag = f"cut[{i}]({cut_type})"

        if cut_type in ("closing",) and not (cut.get("narration") or "").strip():
            applied.append(f"{tag}: narration 비어있음 → 컷 제거(브랜드 문구가 클로징 역할)")
            continue

        if cut_type in ("highlight", "closing") and "data" not in cut:
            cut["data"] = {}
            applied.append(f"{tag}: 빈 data 필드 추가")

        # photo 컷의 URL은 LLM이 베껴 쓰다 틀릴 수 있으므로 파이프라인이 아는 값으로 덮어쓴다.
        # 원문 사진이 없는데 photo 컷을 만들었으면, 존재하지 않는 사진을 참조해 렌더가 깨지지
        # 않도록 highlight로 강등한다.
        if cut_type == "photo":
            if photo_url:
                cut["data"] = {"url": photo_url}
                if photo_caption:
                    cut["data"]["credit"] = photo_caption
                applied.append(f"{tag}: data.url을 원문 사진 URL로 주입")
            else:
                cut["type"] = "highlight"
                cut["data"] = {}
                applied.append(f"{tag}: 원문 사진이 없는데 photo 컷을 만듦 → highlight로 강등")

        # 첫 컷(opening·stat) 사진: 프롬프트가 data.photo를 url 없이 내면 photo 컷과 같은 방식으로 원문 사진
        # 주소·출처를 채운다. 원문 사진이 없거나 열리지 않으면 항목을 지워 렌더러가 아이콘으로 그리게 한다.
        if cut_type in ("opening", "stat") and isinstance(cut.get("data"), dict) and "photo" in cut["data"]:
            if photo_url and _photo_reachable(photo_url):
                lead = {"url": photo_url}
                # credit은 프롬프트가 원문 캡션에서 뽑은 출처만 쓴다(v52: "사진 제공=○○○", 없으면 빈 문자열).
                # photo_caption은 캡션 제목+내용 전체 문장이라 한 줄짜리 출처 칸에서 잘리므로 쓰지 않는다.
                ai_photo = cut["data"].get("photo")
                credit = (ai_photo.get("credit") or "").strip() if isinstance(ai_photo, dict) else ""
                if credit:
                    lead["credit"] = credit
                cut["data"]["photo"] = lead
                applied.append(f"{tag}: 첫 컷 data.photo.url을 원문 사진 URL로 주입")
            else:
                del cut["data"]["photo"]
                applied.append(f"{tag}: 원문 사진이 없거나 열리지 않음 → data.photo 제거(아이콘으로 그림)")

        if cut_type == "opening":
            data = cut.setdefault("data", {})
            if not data.get("icon"):
                data["icon"] = "info"
                applied.append(f"{tag}: data.icon 누락 → 'info' 기본값")
            elif data["icon"] not in allowed_icons:
                fixed = _fix_icon(data["icon"], allowed_icons)
                applied.append(f"{tag}: 아이콘 '{data['icon']}' → '{fixed}'(화이트리스트 밖)")
                data["icon"] = fixed

        if cut_type == "diagram":
            for node in cut.get("data", {}).get("nodes", []):
                if node.get("kind") == "node" and node.get("icon") and node["icon"] not in allowed_icons:
                    fixed = _fix_icon(node["icon"], allowed_icons)
                    applied.append(f"{tag}: 노드 아이콘 '{node['icon']}' → '{fixed}'(화이트리스트 밖)")
                    node["icon"] = fixed
                # 스키마상 connector.variant는 'arrow' 하나뿐이다(schema.ts z.enum(['arrow'])).
                # 모델이 'divider' 같은 지원 안 하는 값을 쓰면 스키마 검증에서 렌더가 통째로 실패하므로,
                # 아이콘과 같은 장식성 필드로 보고 자동 보정한다.
                elif node.get("kind") == "connector" and node.get("variant") != "arrow":
                    applied.append(f"{tag}: 커넥터 variant '{node.get('variant')}' → 'arrow'(스키마상 유일 허용값)")
                    node["variant"] = "arrow"

        # stat의 data.value가 "1,200"처럼 콤마 섞인 문자열로 오면 schema.ts의 z.number()에서 렌더가
        # 깨진다. 수치는 이미 있고 형식만 문자열이므로 콤마·공백·단위 글자만 벗기는 순수 포맷 보정이다
        # (단위는 unit 필드가 따로 있어 "3.5조"는 숫자 부분만 남기면 unit과 짝이 맞는다).
        # 숫자가 안 남으면 건드리지 않고, validate_script()가 누락으로 잡아 재요청 경로를 탄다.
        if cut_type == "stat":
            data = cut.get("data") or {}
            value = data.get("value")
            if isinstance(value, str):
                # 콤마·공백을 벗긴 뒤 맨 앞 숫자 하나만 뽑고, 뒤에 남는 게 전부 비숫자(단위 글자 등)일
                # 때만 확정한다. "16~30"처럼 뒤에 숫자가 또 남으면 범위·목록이라 손대지 않는다
                # (비숫자 문자를 전부 지우면 "~"만 사라져 "1630"이라는 없는 숫자가 만들어진다).
                cleaned = re.sub(r"[,\s]", "", value)
                m = re.match(r"^(-?\d+(?:\.\d+)?)", cleaned)
                coerced = None
                if m and not re.search(r"\d", cleaned[m.end():]):
                    coerced = float(m.group(1))
                if coerced is not None:
                    if coerced == int(coerced):
                        coerced = int(coerced)
                    data["value"] = coerced
                    applied.append(f"{tag}: data.value 문자열 '{value}' → 숫자 {coerced}")

        fixed_cuts.append(cut)

    script["cuts"] = fixed_cuts
    return script, applied


def validate_script(script: dict) -> list[str]:
    """자동으로 못 고치는(=사실 정보가 빠진) 문제만 에러로 남긴다.

    brand/source/cuts 같은 최상위 필수 필드도 여기서 검사한다. 검사하지 않으면 빈 스크립트가 저장된 뒤
    render.ts의 Zod 스키마에서야 실패해 원인을 알기 어렵다. 여기서 막으면 재요청 경로를 타고
    어떤 필드가 비었는지 로그에 남는다."""
    errors: list[str] = []
    if not (script.get("brand") or "").strip():
        errors.append("brand: 비어있음")
    if not (script.get("source") or "").strip():
        errors.append("source: 비어있음")
    if not script.get("cuts"):
        errors.append("cuts: 비어있음(최소 1개 필요)")
    for i, cut in enumerate(script.get("cuts", [])):
        cut_type = cut.get("type")
        tag = f"cut[{i}]({cut_type})"
        data = cut.get("data")

        if not (cut.get("narration") or "").strip():
            errors.append(f"{tag}: narration이 비어있음(자동 제거 대상은 closing뿐)")
        caption = cut.get("caption")
        if isinstance(caption, str) and not caption.strip():
            errors.append(f"{tag}: caption이 빈 문자열")
        elif isinstance(caption, list) and not caption:
            errors.append(f"{tag}: caption 배열이 비어있음")

        if cut_type == "stat":
            if not data or data.get("value") is None or not data.get("unit") or not data.get("label"):
                errors.append(f"{tag}: data.value/unit/label 중 누락 — 수치 정보 직접 확인 필요")
            elif isinstance(data.get("value"), str):
                # fix_script()의 콤마·단위 보정으로도 못 고치는 경우, 즉 "16~30"처럼 숫자가 둘 이상 섞인
                # 범위값은 render.ts의 z.number() 스키마에서 죽는다. 범위는 stat 한 칸에 담을 값이 아니므로
                # 재요청으로 컷 타입을 바꾸게 한다(없는 수치를 지어내는 게 아니라 형식 문제다).
                cleaned = re.sub(r"[,\s]", "", data["value"])
                m = re.match(r"^-?\d+(?:\.\d+)?", cleaned)
                if not (m and not re.search(r"\d", cleaned[m.end():])):
                    errors.append(
                        f"{tag}: data.value가 범위/비수치 문자열('{data['value']}') — "
                        "stat이 아니라 highlight 등 수치 없는 타입으로 바꿀 것"
                    )
        elif cut_type == "compare":
            b, af = (data or {}).get("before") or {}, (data or {}).get("after") or {}
            if not (isinstance(b.get("value"), (int, float)) and isinstance(af.get("value"), (int, float)) and b.get("label") and af.get("label")):
                errors.append(f"{tag}: data.before/after의 label·value(숫자) 누락 — 기준값과 결과값이 원문에 둘 다 없으면 compare 대신 highlight 등으로 바꿀 것")
        elif cut_type == "donut":
            v = (data or {}).get("value")
            if not (isinstance(v, (int, float)) and 0 <= v <= 100 and (data or {}).get("label")):
                errors.append(f"{tag}: donut data.value(0~100 숫자)/label 누락")
        elif cut_type == "rank":
            items = (data or {}).get("items") or []
            if not (2 <= len(items) <= 5) or not all(isinstance(i.get("value"), (int, float)) for i in items):
                errors.append(f"{tag}: rank data.items가 2~5개(label·value 숫자)가 아님")
        elif cut_type == "diagram":
            if not data or not data.get("nodes"):
                errors.append(f"{tag}: data.nodes 누락/비어있음")
        elif cut_type == "chart":
            points = (data or {}).get("points") or []
            if len(points) < 2:
                errors.append(
                    f"{tag}: data.points가 {len(points)}개(최소 2개 필요) — "
                    "임의로 두 번째 값을 지어내지 않으므로 원문에서 비교값을 직접 채울 것"
                )

    return errors


_TEXT_ONLY_TYPES = ("opening", "highlight", "closing")


def _caption_text(caption) -> str:
    if isinstance(caption, list):
        return "".join(seg.get("text", "") for seg in caption if isinstance(seg, dict))
    return caption or ""


def _script_text_for_claims(script: dict) -> str:
    """한국어 수치 가드가 검사할 나레이션·자막·단일 통계값을 평문으로 모은다."""
    parts: list[str] = []
    for cut in script.get("cuts", []):
        parts.extend(((cut.get("narration") or ""), _caption_text(cut.get("caption"))))
        if cut.get("type") == "stat":
            data = cut.get("data") or {}
            if data.get("value") is not None and data.get("unit"):
                parts.append(f"{data['value']}{data['unit']}")
    return "\n".join(part for part in parts if part)


def style_issues(script: dict, article: str = "") -> list[str]:
    """각본 "스타일" 규칙 위반 목록 — 영상 프롬프트 v3(30초 숏폼)의 숫자 규칙을 코드로 센다.

    모델은 "글자 수를 세어 보라"는 지시를 해도 개수 규칙(20자, 한 방 컷 2개, 글자만 장면 2개 등)을 자주 어긴다.
    사실을 바꾸는 검사가 아니라 길이·구성 같은 형식 검사라서, 위반이 있으면 한 번만 다시 요청하고
    그래도 남으면 그대로 간다(막지 않는다 — validate_script()의 "수치 누락" 에러와 성격이 다르다).
    프롬프트가 30초 숏폼 버전일 때만 호출한다(generate_script 참고) — 옛 60~120초 프롬프트에는 맞지 않는 규칙이라서.
    """
    cuts = script.get("cuts", [])
    issues: list[str] = []
    n = len(cuts)
    if not 6 <= n <= 8:
        issues.append(f"장면(컷) 수가 {n}개 — 6~8개여야 함")
    total = 0
    short = 0
    for i, c in enumerate(cuts, 1):
        narr = (c.get("narration") or "").strip()
        total += len(narr)
        limit = 18 if i == 1 else 20
        if len(narr) > limit:
            issues.append(f"[컷{i}] 나레이션 {len(narr)}자 — {limit}자 이하여야 함: \"{narr}\"")
        if 0 < len(narr) <= 10:
            short += 1
        cap = _caption_text(c.get("caption"))
        if len(cap) > 12:
            issues.append(f"[컷{i}] 자막 {len(cap)}자 — 12자 이하여야 함: \"{cap}\"")
        if isinstance(c.get("caption"), list):
            emph = [seg for seg in c["caption"] if isinstance(seg, dict) and seg.get("emphasis")]
            if len(emph) != 1:
                issues.append(f"[컷{i}] 강조어 {len(emph)}개 — 컷마다 정확히 1개여야 함")
            elif len(emph[0].get("text", "")) > 6:
                issues.append(f"[컷{i}] 강조어 \"{emph[0]['text']}\" 6자 초과")
    if not 90 <= total <= 150:
        issues.append(f"나레이션 합계 {total}자 — 100~140자 범위여야 함")
    if short < 2:
        issues.append(f"10자 이하 짧은 한 방 컷이 {short}개 — 2개 이상이어야 함(가장 긴 컷을 줄이거나 쪼갤 것)")
    # 차트·수치 컷의 값이 원문에 실제로 있는지(지어낸 값 방지) — 원문에서 숫자 토큰을 뽑아 대조한다.
    # "2만 5천"처럼 풀어 쓴 표기는 못 잡으므로 위반이 아니라 "확인 요청"으로만 쓴다(재요청 한 번, 막지 않음).
    if article:
        nums = {m.replace(",", "") for m in re.findall(r"\d[\d,]*\.?\d*", article)}
        def _has(v) -> bool:
            if isinstance(v, (int, float)):
                t = f"{v:g}" if isinstance(v, float) else str(v)
                return t in nums or t.rstrip("0").rstrip(".") in nums
            return True
        for i, c in enumerate(cuts, 1):
            d = c.get("data") or {}
            if c.get("type") == "chart":
                for p in d.get("points", []):
                    if not _has(p.get("value")):
                        issues.append(f"[컷{i}] chart 값 {p.get('value')}({p.get('label')})이 원문에 없음 — 지어낸 값이면 chart 대신 diagram·highlight로 바꿀 것")
            elif c.get("type") == "compare":
                for k in ("before", "after"):
                    if not _has((d.get(k) or {}).get("value")):
                        issues.append(f"[컷{i}] compare {k} 값 {(d.get(k) or {}).get('value')}이 원문에 없음 — 지어낸 값이면 compare 대신 highlight·diagram으로 바꿀 것")
            elif c.get("type") == "rank":
                for it in d.get("items", []):
                    if not _has(it.get("value")):
                        issues.append(f"[컷{i}] rank 값 {it.get('value')}({it.get('label')})이 원문에 없음")
            elif c.get("type") == "stat" and not _has(d.get("value")):
                issues.append(f"[컷{i}] stat 값 {d.get('value')}이 원문에 없음 — 확인할 것")
    types = [c.get("type") for c in cuts]
    text_only = sum(1 for t in types if t in _TEXT_ONLY_TYPES)
    if text_only > 2:
        issues.append(f"글자만 있는 컷(opening·highlight·closing)이 {text_only}개 — 2개까지여야 함 (종류 순서: {', '.join(map(str, types))})")
    for i in range(len(types) - 2):
        if types[i] == types[i + 1] == types[i + 2]:
            issues.append(f"같은 종류({types[i]})가 컷{i + 1}~{i + 3} 3연속 — 다른 종류로 바꿀 것")
    return issues


# 영어 월 이름(앞 3글자) → 월 번호. 대본은 "November 5"처럼 풀어 쓴다.
_MONTHS = {
    m[:3]: i
    for i, m in enumerate(
        ["january", "february", "march", "april", "may", "june",
         "july", "august", "september", "october", "november", "december"],
        1,
    )
}
_WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
_MON_RE = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
# 특정 과거/미래를 가리키는 상대 날짜만 — 원문 시점과 어긋나기 쉬운 표현.
# "this year/this month"처럼 현재 시점은 대개 맞고 거의 모든 편에 나와(노이즈) 뺀다.
_RELATIVE_DATE_RE = r"\b(yesterday|last week|last month|last year|earlier this (?:week|month|year)|next week)\b"


def _collect_article_dates(article: str) -> tuple[set[tuple[int, int]], set[int]]:
    """원문(한국어 기사)에서 (월, 일) 쌍과, 일 없는 '○월'의 월 집합을 모은다.

    대본의 영어 날짜가 원문에 실제로 근거가 있는지 대조하는 용도다. 'M월 D일'·'YYYY-MM-DD'는
    (월, 일)로, 일 없는 'M월'은 월만 모은다(원문이 "9월 말"처럼 날짜 없이 월만 언급하는 경우가 많다)."""
    md: set[tuple[int, int]] = set()
    months: set[int] = set()
    for mm, dd in re.findall(r"(\d{1,2})월\s*(\d{1,2})일", article):
        md.add((int(mm), int(dd)))
    for mm in re.findall(r"(\d{1,2})월", article):
        months.add(int(mm))
    for mm, dd in re.findall(r"20\d\d[-./](\d{1,2})[-./](\d{1,2})", article):
        md.add((int(mm), int(dd)))
    return md, months


def date_issues(script: dict, article: str = "", *, recording_date: str | None = None) -> list[str]:
    """각본의 날짜 표현이 녹화일·원문과 맞는지 센다 — style_issues와 같은 '형식 검사'.

    두 단계로 나눈다:
      [오류] 코드가 진실을 아는 것 — 녹화일(recording_date)과 어긋나는 방송 날짜·요일.
             style_issues 위반처럼 1회 재요청으로 고치게 한다.
      [확인] 원문 해석이 필요한 것 — 원문에 근거 없는 절대 날짜, 특정 과거를 가리키는 상대 날짜.
             막지 않고 로그·알림에만 남긴다(없는 날짜를 지어내게 하지 않는다 — validate_script와 같은 원칙).

    recording_date는 'YYYY-MM-DD'. 없으면 녹화일 기준 검사(방송 날짜·요일)는 건너뛴다.
    """
    issues: list[str] = []
    cuts = script.get("cuts", [])
    rec = None
    if recording_date:
        try:
            rec = dt.date.fromisoformat(recording_date)
        except (TypeError, ValueError):
            rec = None
    md, months = _collect_article_dates(article)

    for i, c in enumerate(cuts, 1):
        text = ((c.get("narration") or "") + " " + _caption_text(c.get("caption"))).strip()
        if not text:
            continue

        # [오류] 요일+날짜 짝이 실제 달력과 맞는가 ("Thursday, November 5").
        for wd, mn, dd in re.findall(
            rf"(monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+{_MON_RE}\s+(\d{{1,2}})",
            text, re.I,
        ):
            m, d = _MONTHS[mn.lower()[:3]], int(dd)
            year = rec.year if rec else dt.date.today().year
            try:
                actual = _WEEKDAYS[dt.date(year, m, d).weekday()]
            except ValueError:
                continue
            if actual != wd.lower():
                issues.append(f"[컷{i}] 요일 불일치 '{wd}, {mn} {dd}' — 실제는 {actual.capitalize()}")

        # 월+일 하나하나 — 방송 날짜(녹화일)인지, 원문 근거가 있는지.
        for mn, dd in re.findall(rf"{_MON_RE}\s+(\d{{1,2}})", text, re.I):
            m, d = _MONTHS[mn.lower()[:3]], int(dd)
            is_broadcast = bool(re.search(rf"(it'?s|today is)[^.]*{mn}[a-z]*\s+{dd}\b", text, re.I))
            if rec and is_broadcast:
                # [오류] 방송 날짜가 녹화일과 다르면 틀린 것.
                if (m, d) != (rec.month, rec.day):
                    issues.append(f"[컷{i}] 방송 날짜 '{mn} {dd}'이 녹화일 {rec.isoformat()}과 다름")
                continue
            # 녹화일과 같은 날짜는 방송일이라 원문에 없어도 정상.
            if rec and (m, d) == (rec.month, rec.day):
                continue
            # [확인] 원문에 그 날짜(또는 그 달)가 전혀 없으면 사람이 확인.
            if (m, d) not in md and m not in months:
                issues.append(f"[컷{i}] 날짜 '{mn} {dd}'이 원문에 없음 — 확인 필요")

        # [확인] 특정 과거/미래 상대 날짜.
        for rel in sorted(set(x.lower() for x in re.findall(_RELATIVE_DATE_RE, text, re.I))):
            issues.append(f"[컷{i}] 상대 날짜 '{rel}' — 원문 시점과 맞는지 확인 필요")

    return issues


# 영어 금액 단위 → 곱수. 대본은 "1.5 trillion won"처럼 원 단위 금액을 영어 단위로 풀어 쓴다.
_MONEY_MULT = {"trillion": 10**12, "billion": 10**9, "million": 10**6, "thousand": 10**3}


def _korean_amounts(article: str) -> set[float]:
    """원문(한국어 기사)의 한글 단위 금액을 원 단위 float 집합으로.

    '○조 ○억'·'○억'·'○만'을 각각 환산한다. 대본의 'N billion won' 같은 변환값이 원문 어느 금액에도
    근거가 없으면(= 단위/배율 실수) 잡기 위한 대조용이다. 원문이 콤마로 자리수를 끊어도('4조 5082억')
    단위 글자 기준으로 끊으므로 콤마의 영향을 받지 않는다. 숫자는 반드시 숫자로 시작해야 한다 — 쉼표만
    잡으면('텍사스, 조지아'·'있고, 조건') int('')로 제작 전체가 멈췄다(2026-11-07·09 주식)."""
    vals: set[float] = set()
    num = r"\d[\d,]*(?:\.\d+)?"  # 소수점도 받는다 — '2.96조'를 '96조'로 읽어 멀쩡한 대본을 표시했다(2026-11-18)

    def _f(s: str) -> float:
        return float(s.replace(",", ""))

    # 한 금액 안의 조·억·만을 합친 값 — '2억 2375만 원'(=223.75 million)을 2억·2375만으로만 따로 읽어
    # 부동산 편이 자주 잘못 표시됐다(2026-11-18 확인, 최근 109편 중 표시 10편 대부분). 따로 읽은 값도 그대로 남긴다.
    for m in re.finditer(rf"(?:({num})\s*조)?\s*(?:({num})\s*억)?\s*(?:({num})\s*만)?", article):
        jo, eok, man = m.group(1), m.group(2), m.group(3)
        if not (jo or eok or man):
            continue
        vals.add((_f(jo) if jo else 0) * 10**12 + (_f(eok) if eok else 0) * 10**8 + (_f(man) if man else 0) * 10**4)
    for unit, mult in (("조", 10**12), ("억", 10**8), ("만", 10**4)):
        for m in re.finditer(rf"({num})\s*{unit}", article):
            vals.add(_f(m.group(1)) * mult)
    return vals


def _amount_hint(value: float, amounts: set[float]) -> str:
    """각본 금액이 원문 어느 금액과도 안 맞을 때, 가장 가까운(로그비 최소) 원문 금액을 참고로 붙인다.
    배율이 10의 거듭제곱에 가까우면 '단위 변환 실수 의심'이라고 덧붙이되, 어느 항목과 대응하는지는
    코드가 단정하지 않는다(기사에 금액이 여럿이면 틀린 항목과 매칭될 수 있다 — 판정이 아니라 힌트)."""
    if not amounts:
        return ""
    positive = [k for k in amounts if k > 0]
    if not positive:
        return ""
    nearest = min(positive, key=lambda k: abs(math.log10(value / k)))
    ratio = value / nearest
    power = round(math.log10(ratio)) if ratio > 0 else 0
    if power != 0 and abs(ratio - 10**power) <= 10**power * 0.15:
        return f" — 원문 {nearest:,.0f}원의 약 {10**power:g}배(단위 변환 실수 의심)"
    return f" — 가장 가까운 원문 금액 {nearest:,.0f}원과 불일치"


def number_issues(script: dict, article: str = "") -> list[str]:
    """각본의 원화 금액이 원문에 근거가 있는지 센다 — style_issues·date_issues와 같은 '형식 검사'.

    대본의 'N trillion/billion/million won'을 원 단위로 환산해, 원문 한글 금액(조/억/만) 중
    ±5% 안에 드는 게 하나도 없으면 [확인]으로 플래그한다. style_issues의 숫자 대조는 콤마·한글 단위를
    못 읽어 '4조 5082억'도 '2159억'도 원문에서 못 찾아 노이즈만 냈는데, 여기서는 단위를 환산해 대조한다.

    배율이 몇 배 틀렸는지는 '힌트'로만 붙이고 [오류]로 단정하지 않는다 — 각본 금액이 원문의 어느 항목과
    대응하는지는 코드가 알 수 없어(기사에 금액이 여럿) 틀린 매칭으로 재요청하면 오히려 값을 망칠 수 있다.
    없는 사실을 지어내게 하지 않는다는 validate_script·date_issues와 같은 원칙이다.
    """
    issues: list[str] = []
    amounts = _korean_amounts(article)
    for i, c in enumerate(script.get("cuts", []), 1):
        text = ((c.get("narration") or "") + " " + _caption_text(c.get("caption"))).strip()
        for m in re.finditer(r"([\d,.]+)\s*(trillion|billion|million|thousand)\s*won", text, re.I):
            try:
                value = float(m.group(1).replace(",", "")) * _MONEY_MULT[m.group(2).lower()]
            except ValueError:
                continue
            if any(abs(value - k) <= max(k, value) * 0.05 for k in amounts):
                continue  # 원문에 근거 있는 정상 변환
            issues.append(f"[컷{i}] 금액 '{m.group(0).strip()}'{_amount_hint(value, amounts)}")
    return issues


def generate_script(
    name: str,
    article_path: str,
    output_root: Path = Path("."),
    resume: bool = True,
    *,
    photo_url: str | None = None,
    photo_caption: str | None = None,
    headline: str | None = None,
    published_at: str | None = None,
) -> Path:
    out = output_root / name
    out.mkdir(parents=True, exist_ok=True)
    article = Path(article_path).read_text(encoding="utf-8")
    tag = f"[{name}]"

    json_path = out / "script.json"
    if resume and json_path.exists():
        print(f"{tag} 각본 JSON 재사용 — {json_path}")
        return json_path

    print(f"{tag} video 프롬프트 로드")
    guide = ddb_prompt.load_prompt("video")

    # 원문 사진 여부만 알린다. URL 문자열은 주지 않으며(LLM이 photo 컷을 쓰면 fix_script()가 실제 URL로
    # 덮어쓴다), letters의 [공용 팩트시트]처럼 원문 뒤에 짧게 이어붙인다.
    article_input = article + (
        f"\n\n---\n[원문 사진]\n있음 — {photo_caption}" if photo_url and photo_caption
        else "\n\n---\n[원문 사진]\n있음" if photo_url
        else ""
    )

    print(f"{tag} 각본 생성 중...")
    # 결과물 종류를 못박는 문구는 넣지 않는다(services/admin-api/routes/prompts.py::_CATEGORY_BEDROCK 주석 참고).
    # 무엇을 만들지는 저장된 video 지침(guide, system 메시지)에 전적으로 맡긴다.
    raw = call_text(guide, f"[입력 기사]\n{article_input}{build_party_guardrail(article_input)}{build_content_rules()}", max_tokens=8000)  # Sonnet 5 는 "0단계 사실 추출" 블록을 먼저 내 본 각본이 4000 토큰에서 잘렸다(2026-10-11 시험)
    (out / "raw_response.txt").write_text(raw, encoding="utf-8")

    # Claude는 문자열 값 안에 따옴표를 이스케이프 없이 써서(` vs 정부 "법적 근거에 따라 집행"" `)
    # JSON 자체가 깨지는 경우가 있다. validate_script() 이전의 파싱 단계 에러이므로, 내용을 다시
    # 지어내게 하지 않고 형식만 고쳐 달라는 재요청을 1회 한다.
    try:
        script = extract_json_with_key(raw, "cuts")  # 응답에 JSON 블록이 여럿이면 각본(cuts 보유)을 고른다
    except (ValueError, json.JSONDecodeError) as e:
        print(f"{tag} JSON 파싱 실패({e}), 형식만 고쳐서 1회 재요청 시도...")
        retry_raw = call_text(
            guide,
            "방금 만든 아래 응답이 유효한 JSON이 아니었습니다"
            f"(파싱 에러: {e}). 내용은 그대로 두고 형식만 고쳐서 다시 주세요 — "
            "특히 문자열 값 안에 큰따옴표를 그대로 쓰지 말고, 꼭 필요하면 "
            "작은따옴표를 쓰거나 백슬래시로 이스케이프하세요.\n\n"
            f"[방금 만든 응답]\n{raw}",
            max_tokens=8000,
        )
        (out / "raw_response_retry.txt").write_text(retry_raw, encoding="utf-8")
        script = extract_json_object(retry_raw)

    script, applied = fix_script(script, photo_url=photo_url, photo_caption=photo_caption)
    for line in applied:
        print(f"{tag} [자동수정] {line}")

    errors = validate_script(script)

    # 이 에러는 원문에 수치가 없어서가 아니라, 정성적 문장("산업 전반에 어떤 영향을 미칠까요?")에
    # stat 타입(숫자 하나)을 잘못 배정해서 나는 경우가 많다(value에 "?"·"상시 추경" 같은 비숫자가 들어간다).
    # 팩트를 지어내라는 것이 아니라 컷 타입을 원문에 맞게 다시 고르라는 재요청이다.
    # 재시도 후에도 수치가 진짜 누락이면 에러로 멈춘다.
    if errors:
        print(f"{tag} 검증 실패 {len(errors)}건, 1회 재요청 시도...")
        error_text = "\n".join(f"  - {e}" for e in errors)
        retry_message = (
            f"방금 만든 아래 각본 JSON에 문제가 있습니다:\n{error_text}\n\n"
            "이 문제는 대부분 정성적인 문장(수치가 아닌 서술)에 stat이나 chart "
            "타입을 잘못 배정해서 생깁니다. 문제가 된 컷만 고쳐서 전체 JSON을 "
            "다시 주세요 — 원문에 실제 수치가 있으면 그 값을 정확히 채우고, "
            "원문에 애초에 수치가 없는 정성적 내용이면 stat/chart 대신 "
            "highlight나 closing처럼 수치가 필요 없는 타입으로 바꿔주세요. "
            "없는 수치를 지어내지는 마세요.\n\n"
            f"[원문]\n{article_input}\n\n[방금 만든 JSON]\n{json.dumps(script, ensure_ascii=False)}"
        )
        try:
            retry_raw = call_text(guide, retry_message, max_tokens=8000)
            retry_script = extract_json_object(retry_raw)
            retry_script, retry_applied = fix_script(retry_script, photo_url=photo_url, photo_caption=photo_caption)
            for line in retry_applied:
                print(f"{tag} [자동수정·재시도] {line}")
            retry_errors = validate_script(retry_script)
            if not retry_errors:
                print(f"{tag} 재시도로 해결됨")
                script, errors = retry_script, []
            else:
                print(f"{tag} 재시도해도 {len(retry_errors)}건 남음 — 사람 확인 필요")
                errors = retry_errors
        except Exception as e:
            print(f"{tag} 재시도 자체가 실패({e}) — 원래 에러로 처리")

    # 문체 패스(2026-12-21, 기본 꺼짐) — VIDEO_STYLE_PASS=1 일 때만. 원문 + 기준일만으로 컷별 나레이션을 습니다체 입말 단문으로
    # 다시 쓰고(1층 가드 + 재요청 최대 2회, 최선본 유지) 기존 컷의 narration 만 덮어쓴다. 통과하지 못하거나 컷 수가 다르면 원본 유지.
    if not errors and os.environ.get("VIDEO_STYLE_PASS") == "1":
        try:
            from script_style_pass import merge_narration, style_pass
            cuts = script.get("cuts") or []
            if 6 <= len(cuts) <= 8:
                first_line = next((ln.strip() for ln in article.splitlines() if ln.strip()), "")
                sp = style_pass(
                    article, headline or first_line,
                    published_at or dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d"),
                    n_cuts=len(cuts), cuts_hint=[{"type": c.get("type"), "caption": _caption_text(c.get("caption"))} for c in cuts],
                )
                merged = merge_narration(script, sp["script"]) if sp["passed"] else None
                if merged is not None and not validate_script(merged):
                    script = merged
                    print(f"{tag} 문체 패스 적용 — 호출 {sp['calls']}회")
                else:
                    print(f"{tag} 문체 패스 미적용(원본 유지) — 통과={sp['passed']}, 호출 {sp['calls']}회")
        except Exception as e:  # noqa: BLE001 — 문체 패스 실패가 영상 생성을 막으면 안 된다
            print(f"{tag} 문체 패스 실패({e}) — 원본 유지")

    # 스타일(길이·구성) 규칙 위반이 있으면 한 번만 다시 요청한다. 30초 숏폼 프롬프트일 때만.
    if not errors and "30초 이내" in guide:
        issues = style_issues(script, article_input)
        if issues:
            print(f"{tag} 스타일 규칙 위반 {len(issues)}건 — 1회 재요청")
            for line in issues:
                print(f"{tag}   - {line}")
            issue_text = "\n".join(f"  - {x}" for x in issues)
            polish_message = (
                f"방금 만든 아래 각본 JSON이 형식 규칙 몇 가지를 어겼습니다:\n{issue_text}\n\n"
                "위반한 항목만 고쳐서 전체 JSON을 다시 주세요. 사실·수치·컷의 핵심 내용은 그대로 두고, "
                "나레이션 문장 줄이기, 자막 줄이기, 짧은 컷 만들기, 컷 종류 바꾸기로만 해결하세요. "
                "컷 종류를 바꿀 때 없는 수치를 지어내지 마세요(원문에 값이 없으면 highlight나 diagram을 쓰세요). "
                "각본(검수용) 텍스트 없이 JSON만 주세요.\n\n"
                f"[원문]\n{article_input}\n\n[방금 만든 JSON]\n{json.dumps(script, ensure_ascii=False)}"
            )
            try:
                polish_raw = call_text(guide, polish_message, max_tokens=8000)
                polished = extract_json_object(polish_raw)
                polished, _ = fix_script(polished, photo_url=photo_url, photo_caption=photo_caption)
                if not validate_script(polished):
                    left = style_issues(polished, article_input)
                    if len(left) < len(issues):
                        print(f"{tag} 재요청으로 위반 {len(issues)}건 → {len(left)}건")
                        script = polished
                    else:
                        print(f"{tag} 재요청해도 개선 없음({len(left)}건) — 원래 결과 유지")
            except Exception as e:  # noqa: BLE001 — 형식 다듬기 실패가 영상 생성을 막으면 안 된다
                print(f"{tag} 스타일 재요청 실패({e}) — 원래 결과 유지")

    # 4포맷 공통 문체·정보 검수(2026-12-21) — 금지 표현·과장어·내부 용어. 한 번만 고쳐 달라고 요청하고,
    # 고친 결과가 형식 검증·수치 대조를 통과하고 문제가 줄었을 때만 바꾼다. 남으면 로그만 남기고 진행한다.
    if not errors:
        common = common_problems(_script_text_for_claims(script), article_input)
        if common:
            print(f"{tag} 공통 검수 위반 {len(common)}건 — 1회 재요청")
            fix_message = (
                "방금 만든 아래 각본 JSON의 나레이션·자막에 [공통 정보 규칙] 위반이 있습니다:\n"
                + "\n".join(f"  - {x}" for x in common)
                + "\n\n위반한 표현만 고쳐서 전체 JSON을 다시 주세요. 사실·수치·컷 구성은 그대로 둡니다. "
                "과장어는 늘었다·줄었다로, 크기는 숫자로 말합니다. JSON만 주세요.\n\n"
                f"[원문]\n{article_input}\n\n[방금 만든 JSON]\n{json.dumps(script, ensure_ascii=False)}"
            )
            try:
                fixed = extract_json_object(call_text(guide, fix_message, max_tokens=8000))
                fixed, _ = fix_script(fixed, photo_url=photo_url, photo_caption=photo_caption)
                left = common_problems(_script_text_for_claims(fixed), article_input)
                if (not validate_script(fixed)
                        and not unsupported_numeric_claims(_script_text_for_claims(fixed), article_input, allow_converted_units=True)
                        and len(left) < len(common)):
                    print(f"{tag} 공통 검수 재요청으로 {len(common)}건 → {len(left)}건")
                    script, common = fixed, left
            except Exception as e:  # noqa: BLE001 — 문체 다듬기 실패가 영상 생성을 막으면 안 된다
                print(f"{tag} 공통 검수 재요청 실패({e}) — 원래 결과 유지")
            if common:
                print(f"{tag} 공통 검수 미통과로 진행(사람 확인 필요) — {' / '.join(common)}")

    # 렌더 비용을 쓰기 전에 원문에 없는 고위험 수치·금액을 마지막으로 차단한다.
    # 날짜 검사는 원문 해석이 필요한 항목이 있어 경고로 남기고, 코드가 확정할 수 있는 수치만 막는다.
    if not errors:
        unsupported = unsupported_numeric_claims(
            _script_text_for_claims(script), article_input, allow_converted_units=True
        )
        money_flags = number_issues(script, article_input)
        if unsupported:
            errors.extend(f"원문에 없는 고위험 수치: {claim}" for claim in unsupported)
        errors.extend(
            f"원문에 없는 여야 표현: {term}"
            for term in unsupported_party_terms(_script_text_for_claims(script), article_input)
        )
        if money_flags:
            errors.extend(money_flags)
        for warning in date_issues(script, article_input):
            print(f"{tag} [날짜 확인] {warning}")

    json_path.write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

    if errors:
        error_text = "\n".join(f"  - {e}" for e in errors)
        raise ValueError(
            f"{tag} 자동 수정+재시도 후에도 사람 확인이 필요한 문제 {len(errors)}건:\n{error_text}\n"
            f"(JSON은 일단 {json_path}에 저장됨 — 직접 고친 뒤 다시 render 하면 됨)"
        )

    print(f"{tag} 완료 — {json_path}")
    return json_path


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="기사 원문으로 영상 각본 JSON 생성(렌더 전 단계)")
    parser.add_argument("name", help="출력 폴더명")
    parser.add_argument("article_path", help="기사 원문 텍스트 파일 경로")
    parser.add_argument("--output-root", default="output")
    parser.add_argument("--no-resume", action="store_true")
    args = parser.parse_args()
    path = generate_script(
        args.name, args.article_path, Path(args.output_root), resume=not args.no_resume
    )
    print(f"\n다음: npm run render -- --input {path} --format horizontal --output out/{args.name}.mp4")
