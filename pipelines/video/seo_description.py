"""유튜브 설명글 — 마케팅팀 SEO·GEO 템플릿(김세현, 2026-11-17 작업 결과 "7. 자동화용 프롬프트") 자동 적용 (2026-11-18).

템플릿 프롬프트를 문구 그대로 쓰고, 사람이 채우던 Input 5칸(형식·제목·날짜·대본·기사 목록)을 코드가 채운다.
템플릿에 없는 두 가지는 코드가 덧붙인다: 롱폼 챕터(Key points 아래), 투자 그룹의 투자 고지(About AI PRISM 위).

안전장치 — 결과에 (1) 대본·기사에 없는 숫자 (2) 입력에 없는 URL (3) 필수 문단 누락이 있으면 None을 돌려주고,
호출한 쪽(prism_batch)이 기존 설명글(youtube_upload.v2_description)로 대신 올린다.
"""
from __future__ import annotations

import re
from typing import Callable

TEMPLATE_PROMPT = """You write YouTube descriptions for Seoul Economic Daily's English channel
(AI PRISM series). Write one description from the input below, following
this structure exactly.

Structure:
1. Opening summary: 1-2 sentences. Put the 1-2 main keywords in the first
   sentence. For long-form, end with the date, e.g. "(Nov 17, 2026 episode)".
   It must make sense on its own.
2. "Key facts": 3 bullets for long-form, 2 for Shorts. Each bullet is one
   self-contained sentence that names the company or person, gives a concrete
   number, and says when, so it makes sense read on its own.
3. "Source articles (Seoul Economic Daily, DATE)": one line per article,
   formatted "Article title: URL". If a URL is missing, write the title only.
4. "About AI PRISM": use the fixed text below.
5. "More Korean business news: https://en.sedaily.com"
6. Exactly 5 hashtags: specific topics, companies or countries. No #Shorts,
   no brand tags, no generic tags.

Rules:
- Use only facts in the input. Never add numbers, names or claims.
- Keep numbers and proper nouns exactly as given.
- Plain, clear English. No clickbait, no emojis.
- No brackets around URLs.
- Output only the description, nothing else.

Fixed text for "About AI PRISM":
AI PRISM is Seoul Economic Daily's WAN-IFRA award-winning newsroom AI series,
delivering Korean economic news adapted for global audiences. Episodes are
produced with AI assistance."""

# 자동화에서 덧붙이는 입력 안내 — 기사 원문 제목이 한국어라, 영어 출처 목록과 짝지어 영어 제목을 쓰게 한다.
_AUTOMATION_NOTE = """
Automation note: "Source articles (title + URL)" lists the original Korean headlines with their URLs.
"English source titles" are the English titles of the same articles. In the description, write each
article with its English title and the URL of the matching Korean article. If you cannot match one
with confidence, write the English title only (no URL).
Only list articles that have an English source title; leave out any other input article.
The description must contain no Korean characters."""

_HANGUL = re.compile("[\u3131-\u318e\uac00-\ud7a3\u4e00-\u9fff]")
INVEST_NOTE = "This video is for information only and is not investment advice."
_ABOUT = "About AI PRISM"
_KEY_HEAD = re.compile(r"^\s*Key (?:facts|points)\b", re.M)  # 2026-11-30 Key points → Key facts(문장 단위로 인용되게). 옛 이름도 받는다
_NUM = re.compile(r"\d[\d,]*(?:\.\d+)?")
_URL = re.compile(r"https?://\S+")


def articles_from_input(article_text: str) -> list[tuple[str, str]]:
    """입력 기사 파일(제목:/URL: 줄) → [(제목, URL)]."""
    out: list[tuple[str, str]] = []
    title = ""
    for line in article_text.splitlines():
        if line.startswith("제목:"):
            title = line[3:].strip()
        elif line.startswith("URL:") and title:
            out.append((title, line[4:].strip()))
            title = ""
    return out


def english_sources(script_text: str) -> list[str]:
    block = script_text[script_text.find("Block D"):] if "Block D" in script_text else script_text
    m = re.search(r"Sources:\s*\n(.*?)(?:\n\s*\n|About AI PRISM)", block, re.S)
    return [ln.strip("- ").strip() for ln in (m.group(1).splitlines() if m else []) if ln.strip()]


def _numbers(text: str) -> set[str]:
    return {n.replace(",", "") for n in _NUM.findall(text)}


def _check(desc: str, script_text: str, article_text: str, urls: set[str]) -> list[str]:
    problems = []
    known = _numbers(script_text) | _numbers(article_text)
    body = _URL.sub("", desc)
    for n in _numbers(body):
        if n not in known and not re.fullmatch(r"20\d\d|[1-9]|1[0-2]|[12]\d|3[01]", n):  # 연도·날짜 숫자는 허용
            problems.append(f"입력에 없는 숫자 {n}")
    for u in _URL.findall(desc):
        u = u.rstrip(").,")
        if u not in urls and u != "https://en.sedaily.com":
            problems.append(f"입력에 없는 URL {u}")
    if not _KEY_HEAD.search(desc):
        problems.append("'Key facts' 문단 없음")
    for must in ("Source articles", _ABOUT, "https://en.sedaily.com"):
        if must not in desc:
            problems.append(f"'{must}' 문단 없음")
    if len(re.findall(r"(?<!\w)#\w+", desc)) < 3:
        problems.append("해시태그 부족")
    return problems


def _tokens(title: str) -> set[str]:
    """제목 대조용 — 숫자와 2자 이상 영문 단어(AI, ETF, Nvidia 등)."""
    return _numbers(title) | {w.lower() for w in re.findall(r"[A-Za-z]{2,}", title)}


_STOP = {"the", "and", "as", "of", "in", "to", "for", "on", "at", "by", "with", "won", "korea", "korean", "seoul"}


def verify_source_links(desc: str, arts: list[tuple[str, str]]) -> tuple[str, list[str]]:
    """'영어 제목: URL' 줄마다 그 URL의 한국어 원제목과 공통 숫자·영문 단어가 있는지 본다. 없으면 URL을 지우고 제목만 남긴다.
    (2026-11-18 시험에서 AI가 다른 기사 URL을 붙임 — '입력에 있는 URL인가'만으로는 못 거른다)"""
    by_url = {u: t for t, u in arts}
    dropped: list[str] = []
    out = []
    for line in desc.split("\n"):
        m = re.match(r"^(\s*-?\s*)(.+?):\s+(https?://\S+)\s*$", line)
        if m and m.group(3) in by_url:
            en, ko = m.group(2), by_url[m.group(3)]
            if not ((_tokens(en) - _STOP) & (_tokens(ko) - _STOP)):
                dropped.append(f"{en} ↛ {ko}")
                line = f"{m.group(1)}{en}"
        out.append(line)
    return "\n".join(out), dropped


def drop_korean_sources(desc: str, english_titles: list[str]) -> str:
    """출처 목록에서 한글이 든 줄을 뺀다 — 영어 영상 설명에 한국어 기사 제목이 그대로 나갔다(2026-11-30 SG5·SG2·PG1·PG3).
    입력 기사 중 대본에 안 쓰인 기사(영어 제목이 없는 것)가 한글 제목으로 남는 경우다. 남은 줄이 없으면 대본의 영어 출처로 채운다."""
    lines = desc.split("\n")
    start = next((i for i, ln in enumerate(lines) if ln.startswith("Source articles")), None)
    if start is None:
        return desc
    end = next((i for i in range(start + 1, len(lines)) if not lines[i].strip()), len(lines))
    kept = [ln for ln in lines[start + 1:end] if not _HANGUL.search(ln)]
    if not kept:
        kept = [re.sub(r"\s+[—-]\s+Seoul Economic Daily.*$", "", t) for t in english_titles]
    return "\n".join(lines[:start + 1] + kept + lines[end:])


def replace_sources(desc: str, en_site: list[dict], english_titles: list[str]) -> str:
    """출처 목록을 영문사이트 기사로 다시 쓴다(2026-11-30). 영문사이트에서 확정한 기사는 "영문 제목: 영문사이트 주소",
    확정 못 한 대본의 영어 출처는 제목만. 한국어 기사 주소(www.sedaily.com)는 영상 설명에 쓰지 않는다."""
    lines = desc.split("\n")
    start = next((i for i, ln in enumerate(lines) if ln.startswith("Source articles")), None)
    if start is None or not en_site:
        return desc
    end = next((i for i in range(start + 1, len(lines)) if not lines[i].strip()), len(lines))
    matched = {f["script_title"] for f in en_site}
    rows = [f"{f['title']}: {f['url']}" for f in en_site]
    rows += [re.sub(r"\s+[—-]\s+Seoul Economic Daily.*$", "", t) for t in english_titles if t not in matched]
    return "\n".join(lines[:start + 1] + rows + lines[end:])


def add_links(desc: str, links: list[str]) -> str:
    """설명글 첫 문단(요약) 바로 아래에 "▶ ..." 링크 줄을 넣는다 — 유튜브는 더보기 전 첫 두세 줄만 보여 주므로
    재생목록·본편·영문사이트 링크가 거기 보이게(2026-11-30). 해시태그만 있는 첫 줄(#Shorts)은 건너뛴다. 이미 있는 링크는 다시 넣지 않는다."""
    parts = desc.split("\n\n")
    i = 0
    while i < len(parts) - 1 and all(w.startswith("#") for w in parts[i].split()):
        i += 1
    head = "\n\n".join(parts[:i + 1])
    links = [ln for ln in links if ln and ln.split(": ", 1)[-1] not in head]  # 아래쪽 "More Korean business news" 같은 줄과는 따로 본다
    if not links:
        return desc
    parts[i] = parts[i] + "\n" + "\n".join(links)
    return "\n\n".join(parts)


def _insert_after_key_points(desc: str, text: str) -> str:
    parts = desc.split("\n\n")
    for i, p in enumerate(parts):
        if _KEY_HEAD.match(p.lstrip()):
            parts.insert(i + 1, text)
            return "\n\n".join(parts)
    return desc + "\n\n" + text


def _shorts_fix(desc: str) -> str:
    """템플릿 규칙을 코드로 강제 — 쇼츠는 Key points 2개, 날짜 꼬리("(… episode)")는 롱폼만."""
    desc = re.sub(r"\s*\([A-Z][a-z]{2} \d{1,2}, 20\d\d episode\)", "", desc, count=1)
    out, in_kp, n = [], False, 0
    for line in desc.split("\n"):
        if _KEY_HEAD.match(line.lstrip()):
            in_kp, n = True, 0
        elif in_kp and line.lstrip().startswith("-"):
            n += 1
            if n > 2:
                continue
        elif in_kp and not line.strip():
            in_kp = False
        out.append(line)
    return "\n".join(out)


def build(call: Callable[[str, str], str], *, shorts: bool, title: str, date_label: str, script_text: str,
          article_text: str, chapters: str = "", investment: bool = False,
          en_site: list[dict] | None = None) -> tuple[str | None, list[str]]:
    """(설명글, 문제 목록). 문제가 있으면 설명글은 None. call(system, user) → 모델 응답 텍스트."""
    arts = articles_from_input(article_text)
    urls = {u for _, u in arts}
    user = TEMPLATE_PROMPT + "\n" + _AUTOMATION_NOTE + "\n\nInput:\n" + "\n".join([
        f"- Format: {'Shorts' if shorts else 'Long-form'}",
        f"- Video title: {title}",
        f"- Date: {date_label}",
        "- Script or summary:\n" + script_text.split("Block D")[0].strip(),
        "- Source articles (title + URL):\n" + "\n".join(f"  - {t}: {u}" for t, u in arts),
        "- English source titles:\n" + "\n".join(f"  - {t}" for t in english_sources(script_text)),
    ])
    system = "Follow the instructions exactly. Output only the description."
    desc, problems = "", []
    for attempt in range(2):  # 처음에 입력에 없는 숫자 하나가 끼는 일이 있어(11/30 SG8 "73") 문제를 알려 한 번 더 쓰게 한다
        ask = user if not problems else (user + "\n\nYour previous description had these problems. Write it again without them:\n- "
                                          + "\n- ".join(problems))
        desc = call(system, ask).strip().strip("`").strip()
        desc = drop_korean_sources(desc, english_sources(script_text))
        problems = _check(desc, script_text, article_text, urls)
        if _HANGUL.search(desc):
            problems.append("Korean characters in the description")
        if not problems:
            break
    if problems:
        return None, problems
    desc, dropped = verify_source_links(desc, arts)
    if dropped:
        print(f"[seo_description] 짝이 확실하지 않아 URL 뺌: {dropped}")
    desc = replace_sources(desc, en_site or [], english_sources(script_text))
    if shorts:
        desc = _shorts_fix(desc)
    if chapters and not shorts:
        desc = _insert_after_key_points(desc, chapters)
    if investment:
        desc = desc.replace(_ABOUT, INVEST_NOTE + "\n\n" + _ABOUT, 1)
    desc = desc.replace("<", "").replace(">", "")
    return desc[:4900], []
