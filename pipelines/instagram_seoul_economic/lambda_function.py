"""sedaily-instagram-seoul-economic — 서울경제 지면 1면 기사를 인스타 @seoul_economic에 '사진 1장 + 본문형 캡션'으로 게시.

LENS 시험 채널(pipelines/instagram_single/)과 같은 카드 형식을 서울경제 공식 계정용으로 바꾼 것.
LENS와 다른 점:
  - 기사: LENS 발행을 기다리지 않고 S3 daily-xml에서 지면 1면을 직접 읽는다(새벽 6시 첫 게시가 가능하도록).
    1면 기사는 전날 저녁~자정 무렵 웹에 올라오므로 지면 날짜 D와 D-1 파일을 함께 본다.
    순서: 지면 맨 위(TOP) 기사 → 나머지는 웹 게재 시각 순. 사진 없는(또는 너무 작은) 기사는 건너뛴다.
  - 제목: SNS 말투(ㄷㄷ 등) 대신 담백한 뉴스 제목체.
  - 로고: 오른쪽 위 LENS 로고 대신 아래 가운데 서울경제 로고(S 아이콘 + 서울경제).
  - 알림: Slack 보내지 않음(결과는 CloudWatch 로그).

EventBridge가 매일 부른다. 한 번 부를 때 1건.
  - 1면: 06·07·08·12·14시 KST, 하루 최대 MAX_PER_DAY(5)건. 남은 1면 기사가 없으면(4건뿐인 날의 14시,
    일요일·휴간일) 아무것도 하지 않는다.
  - 연예: 10·16·19·21시 KST, 하루 최대 MAX_ENT_PER_DAY(4)건. 최근 24시간 연예·영화 기사(사진 있는 것) 중
    '문화 많이 본 뉴스'에 오른 것을 먼저, 아니면 AI가 1건 고른다. 민감 기사(열애설·이혼·사건사고·투병·폭로)와
    최근 3일 올린 것과 같은 이야기는 뺀다.

수동 실행 이벤트:
  {"dry_run": true}                     만들기만(업로드·게시 안 함), 결과는 로그
  {"date": "2026-11-26"}                특정 지면 날짜
  {"kind": "front"} / {"kind": "ent"}   종류 지정(없으면 지금 시각으로 판단)
  {"now": "2026-11-26T16:00:00"}        시험용 — 그 시각인 것처럼 후보를 고른다
게시 기록은 S3 비공개 키(STATE_KEY)로 중복을 막는다.

직접 올리기 사이트(Function URL): GET / 화면, POST /prepare 카드 후보 3개 만들기 → POST /publish 고른 카드 올리기
(11/30, README "카드 후보 3개 보고 고르기"). 예전 POST /post(바로 게시)도 남겨 둠.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import html
import io
import json
import math
import os
import re
import time
import unicodedata
import uuid
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, ParamValidationError
from PIL import Image, ImageDraw, ImageFont

KST = timezone(timedelta(hours=9))
HERE = Path(__file__).parent

XML_BUCKET = os.environ.get("XML_BUCKET", "sedaily-news-xml-storage")
XML_PREFIX = "daily-xml"
GRAPH = "https://graph.facebook.com/v27.0"
IG_USER_ID = os.environ.get("IG_USER_ID", "17841401925138933")       # @seoul_economic
S3_BUCKET = os.environ.get("S3_BUCKET", "sedaily-mbti-cms-media-dev")
S3_PREFIX = "media/instagram/seoul_economic"                           # 공개 읽기(버킷 정책 media/*)
STATE_KEY = os.environ.get("STATE_KEY", "instagram/seoul_economic_posted.json")  # 비공개 — media/ 밖
TOKEN_PARAM = os.environ.get("TOKEN_PARAM", "/sedaily-lens/instagram/token-seoul-economic")  # "서울경제 LENS" 시스템 사용자 seoul-economic-publisher
MODEL_ID = os.environ["MODEL_ID"]
MAX_PER_DAY = int(os.environ.get("MAX_PER_DAY", "5"))              # 1면
MAX_ENT_PER_DAY = int(os.environ.get("MAX_ENT_PER_DAY", "4"))      # 연예
MIN_PHOTO_W = 500                          # 이보다 작은 사진은 1080px로 키우면 흐려져 건너뜀(12/1 600→500: 지면 기사 7%가 500px대,
                                           # 12/1자 1면 LG엔솔 500px 카드도 볼 만했음. 400px 이하는 대부분 인물 얼굴 컷)

FONT = HERE / "fonts" / "Pretendard-ExtraBold.otf"
FONT_SEMI = HERE / "fonts" / "Pretendard-SemiBold.otf"
LOGO = HERE / "sedaily-logo-white.png"     # sedaily.com의 로고(SVG, 흰색으로)와 S 아이콘을 합친 것
W, H = 1080, 1350
BLUE = (91, 141, 239)
SAFE_W = 900                               # 프로필 격자(3:4)는 4:5 사진 양옆을 34px씩 자름 → 글자는 가운데 900px 안에
LOGO_H = 65                                 # 11/26 40→65(크게)
WEEKDAY = "월화수목금토일"
UA = {"User-Agent": "Mozilla/5.0 (sedaily-instagram)"}

s3 = boto3.client("s3")
bedrock = boto3.client("bedrock-runtime", config=Config(read_timeout=240, retries={"max_attempts": 2}))


# ── 공용 ─────────────────────────────────────────────────────────────

def http_json(url: str, data: dict | None = None) -> dict:
    body = urllib.parse.urlencode(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, method="POST" if body else "GET", headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode('utf-8', 'replace')[:500]}") from None


def http_bytes(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def get_token() -> str:
    return boto3.client("ssm").get_parameter(Name=TOKEN_PARAM, WithDecryption=True)["Parameter"]["Value"].strip()


def load_state() -> dict:
    try:
        return json.loads(s3.get_object(Bucket=S3_BUCKET, Key=STATE_KEY)["Body"].read())
    except ClientError as e:
        if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404"):
            return {}
        raise


def save_state(state: dict) -> None:
    """기록 전체를 그대로 덮어쓴다 — 복구·수동 작업용. 게시 코드는 update_state()를 쓴다."""
    s3.put_object(Bucket=S3_BUCKET, Key=STATE_KEY, ContentType="application/json",
                  Body=json.dumps(state, ensure_ascii=False, indent=1).encode("utf-8"))


def _read_state() -> tuple[dict, str | None]:
    try:
        o = s3.get_object(Bucket=S3_BUCKET, Key=STATE_KEY)
        return json.loads(o["Body"].read()), o.get("ETag")
    except ClientError as e:
        if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404"):
            return {}, None
        raise


def update_state(fn, tries: int = 6) -> dict:
    """게시 기록에 내 줄만 더한다(12/1 사고 — 같은 시각에 돈 두 실행이 시작할 때 읽은 기록 전체를 끝에 덮어써
    서로의 줄을 지웠다: 10시 연예↔코주부, 12시 1면↔어썸머니, 13시 코주부↔어썸머니 → 13시 어썸머니 중복 게시).
    저장 직전에 최신 기록과 ETag를 다시 읽고 fn(state)로 고친 뒤 If-Match 조건부로 쓴다. 그 사이 다른 실행이 먼저 썼으면
    S3가 412로 거절 → 잠깐 쉬고 다시 읽어 다시 고친다. fn은 여러 번 불려도 같은 결과여야 한다(이미 있으면 안 더함)."""
    import copy, random
    for i in range(tries):
        state, etag = _read_state()
        fn(state)
        body = json.dumps(state, ensure_ascii=False, indent=1).encode("utf-8")
        cond = {"IfMatch": etag} if etag else {"IfNoneMatch": "*"}
        try:
            s3.put_object(Bucket=S3_BUCKET, Key=STATE_KEY, ContentType="application/json", Body=body, **cond)
            return state
        except ParamValidationError:
            # 런타임 botocore가 조건부 쓰기를 모르면: 그냥 쓰고 다시 읽어 내 줄이 남았는지 확인
            s3.put_object(Bucket=S3_BUCKET, Key=STATE_KEY, ContentType="application/json", Body=body)
            after, _ = _read_state()
            check = copy.deepcopy(after)
            fn(check)
            if check == after:
                return after
        except ClientError as e:
            code = str(e.response.get("Error", {}).get("Code", ""))
            if code not in ("PreconditionFailed", "ConditionalRequestConflict", "412", "409"):
                raise
        print(f"게시 기록 저장 겹침 → 다시 ({i + 1}/{tries})")
        time.sleep(0.3 * (i + 1) + random.random() * 0.5)
    raise RuntimeError("게시 기록 저장 실패(동시 저장이 계속 겹침)")


def add_row(key: str, row: dict):
    """update_state용 — key 목록에 row를 더한다(같은 id가 이미 있으면 그대로)."""
    def fn(state: dict) -> None:
        rows = state.setdefault(key, [])
        if not any(isinstance(d, dict) and d.get("id") == row["id"] for d in rows):
            rows.append(row)
    return fn


def add_failed(key: str, art_id: str):
    """update_state용 — {key}_failed에 기사 id를 더한다(이미 있으면 그대로)."""
    def fn(state: dict) -> None:
        ids = state.setdefault(f"{key}_failed", [])
        if art_id not in ids:
            ids.append(art_id)
    return fn


def strip_html(s: str) -> str:
    s = re.sub(r"<br\s*/?>|</p>", "\n", s or "", flags=re.I)
    s = html.unescape(re.sub(r"<[^>]+>", "", s))
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", s)).strip()


# ── 1. 기사(S3 daily-xml 지면 1면) ──────────────────────────────────

def _xml_root(day: str) -> ET.Element | None:
    try:
        raw = s3.get_object(Bucket=XML_BUCKET, Key=f"{XML_PREFIX}/{day}.xml")["Body"].read()
    except ClientError as e:
        if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404"):
            return None
        raise
    return ET.fromstring(raw)


def front_page(date: str) -> list[dict]:
    """지면 날짜 date(YYYY-MM-DD)의 1면 기사. TOP 먼저, 나머지는 웹 게재 시각 순. 사진 없거나 작은 기사는 뺀다."""
    paper = date.replace("-", "")
    prev = (datetime.strptime(paper, "%Y%m%d") - timedelta(days=1)).strftime("%Y%m%d")
    found: dict[str, dict] = {}
    for day in (prev, paper):
        root = _xml_root(day)
        if root is None:
            continue
        for it in root:
            p = it.find("paper")
            if p is None or (p.findtext("editingInfo/paperNumber") or "").strip() != "1" \
                    or (p.findtext("publishInfo/date") or "").strip() != paper:
                continue
            a = _article(it)
            if a:
                a["top"] = (p.findtext("editingInfo/paragraph") or "").strip() == "TOP"
                found[a["id"]] = a                                # 같은 기사가 두 파일에 있으면 뒤(최신)로 덮음
    arts = sorted(found.values(), key=lambda a: (not a["top"], a["at"]))
    return [a for a in arts if (_top_photo_ok(a) if a["top"] else _photo_ok(a))]


def _article(it: ET.Element) -> dict | None:
    nsid = (it.findtext("nsid") or "").strip()
    title = (it.findtext("title") or "").strip()
    if not nsid or not title:
        return None
    img = it.find("image")
    return {
        "id": nsid,
        "key": (it.findtext("key") or "").strip(),                # sedaily.com/article/{key} 공개 번호
        "title": title,
        "sub_title": strip_html(it.findtext("subTitle") or ""),
        "content": strip_html(it.findtext("content") or ""),
        "categories": [c.get("name", "") for c in it.findall("category")],
        "url": (it.find("url").get("href") if it.find("url") is not None else "") or "",
        "photo_url": img.get("href") if img is not None else None,
        "photo_w": int(img.get("width") or 0) if img is not None else 0,
        "photo_caption": " ".join(x for x in ((img.get("caption_title") or "").strip(),
                                              (img.get("caption_content") or "").strip()) if x)
                         if img is not None else "",
        "photos": _photos(it),                                    # 기사에 붙은 사진 전부(직접 올리기 후보용, 11/30)
        "at": f"{(it.findtext('date') or '').strip()} {(it.findtext('time') or '').strip()}",
        "authors": _authors([w.get("name", "") for w in it.findall("writers/writer")], it.findtext("author") or ""),
        "pub_date": (it.findtext("date") or "").strip(),          # 웹 게재일(YYYY-MM-DD) — 캡션 출처 줄용
    }


def _authors(names: list[str], author_text: str = "") -> list[str]:
    """기자 이름 목록. XML writers → 없으면 author 글("홍길동 기자(…)")에서 "OOO 기자" 추출. 중복 제거, 순서 유지."""
    out = [n.strip() for n in names if n and n.strip()]
    if not out:
        out = re.findall(r"([가-힣]{2,4})\s*기자", author_text or "")
    return list(dict.fromkeys(out))


def citation(art: dict) -> str:
    """캡션 끝 출처 줄(11/30 요청) — "📰 남윤정 기자 (2026. 11. 29.). 원 기사 제목. 서울경제, https://www.sedaily.com/article/…".
    기자 이름이 없으면 "📰 서울경제 (2026. 11. 29.). 제목. URL"(출판사 이름 중복 없이), 날짜를 모르면 날짜 칸을 뺀다."""
    key = (art.get("key") or "").strip()
    url = f"https://www.sedaily.com/article/{key}" if key else re.sub(r"[?#].*$", "", art.get("url") or "")
    m = re.match(r"(\d{4})-(\d{1,2})-(\d{1,2})", art.get("pub_date") or art.get("at") or "")
    when = f" ({m.group(1)}. {int(m.group(2))}. {int(m.group(3))}.)" if m else ""
    title = (art.get("title") or "").strip()
    end = " " if title.endswith(("?", "!", ".", "…", "？", "！")) else ". "   # "…있길래?." 처럼 마침표가 겹치지 않게
    authors = art.get("authors") or []
    if authors:
        return f"📰 {'·'.join(authors)} 기자{when}. {title}{end}서울경제, {url}"
    return f"📰 서울경제{when}. {title}{end}{url}"


def _photos(it: ET.Element) -> list[dict]:
    """XML image 요소 전부 → [{url, w, caption}] (같은 주소는 한 번만)."""
    out: list[dict] = []
    for img in it.findall("image"):
        url = img.get("href")
        if not url or any(p["url"] == url for p in out):
            continue
        out.append({"url": url, "w": int(img.get("width") or 0),
                    "caption": " ".join(x for x in ((img.get("caption_title") or "").strip(),
                                                    (img.get("caption_content") or "").strip()) if x)})
    return out


# 사진 설명으로 알아보는 그래픽·표·로고 이미지 — 제목을 얹으면 글자가 겹쳐 지저분해 건너뜀(11/27)
GRAPHIC_RE = re.compile(r"그래픽|자료\s*=|인포그래픽|도표|\bCI\b|로고|캡처|캡쳐")


def _maybe_graphic(a: dict) -> bool:
    """사진 설명이 비어 있고 이미지 주소가 사진(news-p)이 아니면 지면 그래픽·표로 본다. 서울경제 이미지 주소는
    사진 news-p, 그래픽 news-g로 나뉜다(12/1 확인 — 설명 없는 이미지 229건 중 news-g 129·news-p 96).
    전엔 설명이 비면 모두 뺐는데, 설명만 빠진 진짜 사진(news-p)은 살린다."""
    if (a.get("photo_caption") or "").strip():
        return False
    return "/news-p." not in (a.get("photo_url") or "")


def _top_photo_ok(a: dict) -> bool:
    """면머리(TOP) 기사 — 사진만 있으면 된다. 작아도(12/1자 1면 LG엔솔 500px), 표·그래프여도(12/1 차장님) 올린다."""
    if not a["photo_url"]:
        print(f"면머리지만 사진 없음 — 건너뜀: {a['title']}")
        return False
    return True


def _photo_ok(a: dict) -> bool:
    if not a["photo_url"]:
        print(f"사진 없음 — 건너뜀: {a['title']}")
        return False
    if a["photo_w"] and a["photo_w"] < MIN_PHOTO_W:
        print(f"사진 작음({a['photo_w']}px) — 건너뜀: {a['title']}")
        return False
    if GRAPHIC_RE.search(a.get("photo_caption") or ""):
        print(f"그래픽·표 사진 — 건너뜀: {a['title']}")
        return False
    return True


# ── 1-3. 코주부(@co.ju.boo) 기사 — 그날 지면의 주식·부동산·코인 ────────

COJUBOO_GROUPS = ("주식", "부동산", "코인")


def cojuboo_group(a: dict, market: set[int] | None = None) -> str | None:
    """코주부 주제. 주식 = 마켓 시그널 면(market)에 실린 기사(12/1 — 코주부 주식은 마켓 시그널 지면).
    market을 모르면(None) 예전 규칙: 첫 분류가 증권인 6면 이상 기사(12/1 — 11면 현대차그룹 기사가 세 번째 분류 '증권'
    하나로 주식이 됐던 것을 막은 규칙). 부동산·코인은 분류·제목으로 찾는다(그대로)."""
    tops = {c.split(",")[0] for c in a["categories"]}
    text = " ".join(a["categories"]) + " " + a["title"]
    if "블록체인" in tops or "코인" in text or "가상자산" in text:
        return "코인"
    if "부동산" in tops:
        return "부동산"
    if market is not None:
        return "주식" if a.get("page") in market else None
    first = (a["categories"][0] if a["categories"] else "").split(",")[0].strip()
    if first == "증권" and a.get("page", 0) >= 6:
        return "주식"
    return None


def market_signal_pages(arts: list[dict]) -> set[int]:
    """그날 지면 기사(page·categories) → 마켓 시그널 면 번호. XML엔 면 이름이 없어 분류로 찾는다.
    마켓 시그널은 산업 섹션(어썸머니 4개 면) 바로 뒤에 오는 증권 면 2~3개다(12/1 사용자 확인: 12/1자 17·19면,
    21·22면은 부동산 면이라 아님). 산업 섹션 뒤에서 첫 분류가 증권·Signal인 기사가 과반인 면부터, 그런 면이 이어지는 데까지.
    (11/24자 14면처럼 산업 섹션 안에 증권 분류가 섞인 면은 건너뛴다.)"""
    pages: dict[int, list[str]] = {}
    for a in arts:
        if a["page"] >= 6:
            pages.setdefault(a["page"], []).append((a["categories"][0] if a["categories"] else "").split(",")[0].strip())
    section = awm_section_pages(arts)
    start = max(section) if section else 5
    out: set[int] = set()
    for pg in sorted(pages):
        if pg <= start:
            continue
        tops = pages[pg]
        if sum(1 for x in tops if x in ("증권", "Signal")) * 2 > len(tops):
            out.add(pg)
        elif out:
            break
    return out


def cojuboo_candidates(date: str) -> list[dict]:
    """지면 날짜 date의 기사 중 코주부 주제(주식·부동산·코인), 사진 쓸 수 있는 것. group·page·top(면머리)을 붙여 돌려준다."""
    paper = date.replace("-", "")
    prev = (datetime.strptime(paper, "%Y%m%d") - timedelta(days=1)).strftime("%Y%m%d")
    found: dict[str, dict] = {}
    for day in (prev, paper):
        root = _xml_root(day)
        if root is None:
            continue
        for it in root:
            p = it.find("paper")
            if p is None or (p.findtext("publishInfo/date") or "").strip() != paper:
                continue
            a = _article(it)
            if not a:
                continue
            a["page"] = int((p.findtext("editingInfo/paperNumber") or "0").strip() or 0)
            a["top"] = (p.findtext("editingInfo/paragraph") or "").strip() == "TOP"
            found[a["key"] or a["id"]] = a
    market = market_signal_pages(list(found.values()))
    if not market:
        print("마켓 시그널 면을 못 찾음 — 주식은 첫 분류가 증권인 기사로")
    for k in list(found):
        g = cojuboo_group(found[k], market or None)
        if g:
            found[k]["group"] = g
        else:
            del found[k]
    out = []
    for a in sorted(found.values(), key=lambda a: (a["page"], a["at"])):
        if a["page"] < 6:                                   # 1~5면 종합면 제외 — 분류가 엉뚱하게 붙은 기사가 많다(11/27 신현송 기사가 '부동산')
            continue
        if a["top"]:
            # 면머리는 이미지가 표·그래프뿐이어도 올린다(12/1 — 어썸머니와 같이). 작은 사진도 올린다(사진 없음만 뺌).
            if not _top_photo_ok(a):
                continue
        elif not _photo_ok(a):
            continue
        elif _maybe_graphic(a):                             # 지면 그래픽·표는 사진 설명이 비어 있는 경우가 많다(11/27 K바이오 기사)
            print(f"사진 설명 없음(그래픽 가능성) — 건너뜀: {a['title']}")
            continue
        out.append(a)
    return out


# 하루 10건 = 주식 4 · 부동산 3 · 코인 3 (11/30 결정, 평일). 시각별 주제는 EventBridge 입력 topic으로 준다:
#   05:30·06:30·07:30·08:30 주식 / 10:00·13:00·16:00 부동산 / 11:30·14:30·17:30 코인 (KST).
# topic이 없으면(수동 호출 등) 하루 시간표 순서(COJUBOO_ORDER)의 n번째 주제를 쓴다(하위 호환).
COJUBOO_ORDER = ("주식", "주식", "주식", "주식", "부동산", "코인", "부동산", "코인", "부동산", "코인")
COJUBOO_QUOTA = {g: COJUBOO_ORDER.count(g) for g in ("주식", "부동산", "코인")}


def pick_cojuboo(cands: list[dict], recent_groups: list[str], topic: str | None = None) -> dict | None:
    """topic(또는 오늘 n번째 칸의 COJUBOO_ORDER 주제)의 면머리(TOP) → 지면 앞쪽 기사. 그 주제 후보가 없으면 아직 몫이
    남은 다른 주제, 그래도 없으면 아무 주제."""
    if not cands:
        return None
    n = len(recent_groups)
    want = topic if topic in COJUBOO_QUOTA else COJUBOO_ORDER[n % len(COJUBOO_ORDER)]
    quota = {g: COJUBOO_QUOTA[g] - recent_groups.count(g) for g in COJUBOO_GROUPS if g in COJUBOO_QUOTA}
    key = lambda a: (not a.get("top"), a["page"], a["at"])  # noqa: E731  — 12/1: 면머리 먼저
    for pool in ([a for a in cands if a["group"] == want],
                 [a for a in cands if quota.get(a["group"], 0) > 0],
                 cands):
        if pool:
            return min(pool, key=key)
    return None



# ── 1-4. 어썸머니(@awsomemoney_official) 기사 — 산업 섹션 4개 면(12/1 결정) ──────────
# 차장님 요청(11/30): 하루 10건, Biz&Company + Tech&biz + Bio&biz + Life&biz 면 기사.
# XML엔 면 이름이 없고(면 번호·TOP만) 면 번호는 날마다 바뀐다(11/30·12/1자 11·12·14·16면, 10/27자 13~16면,
# 11/20자 14~19면). 순서는 늘 Biz → Tech → Bio → Life라서, "산업 기사가 과반인 첫 면(6면 이상)부터 산업 계열 기사가
# 과반인 면이 이어지는 데까지"를 산업 섹션으로 잡고, 기사마다 분류로 네 분야를 나눈다. 한 분야가 2~3개 면에 걸치거나
# 바이오 기사가 증권 기사와 한 면에 섞인 날(11/24·26·27자)도 있어서 면 단위가 아니라 기사 단위로 나눈다.

AWM_SECTIONS = ("Biz&Company", "Tech&biz", "Bio&biz", "Life&biz")   # 이 순서로 돌아가며 1건씩


def awm_section(cats: list[str]) -> str | None:
    """기사 분류 → 산업 섹션 분야. 산업 섹션 밖 분류(증권·부동산·금융 등)는 None."""
    first = cats[0] if cats else ""
    top = first.split(",")[0].strip()
    if first.startswith("산업,생활") or first.startswith("문화·라이프,라이프"):
        return "Life&biz"
    if any(w in first for w in ("생명과학", "바이오", "건강·의료", "제약")):
        return "Bio&biz"
    if top == "IT·과학" or first.startswith("산업,중기·벤처"):
        return "Tech&biz"
    if top == "산업":
        return "Biz&Company"
    return None


def awm_section_pages(arts: list[dict]) -> dict[int, str]:
    """그날 지면 기사(page·categories) → {산업 섹션 면 번호: 그 면의 분야}. 시작 = Biz&Company 기사가 과반이고 2건 이상인
    첫 면(6면 이상), 그 뒤로 산업 섹션 분야 기사가 절반 이상인 면이 이어지는 데까지(기사 없는 면 번호는 건너뛰고 본다).
    면의 분야 = 그 면 기사 분야 중 가장 많은 것(같으면 AWM_SECTIONS 앞쪽). 16면(Life)에 실린 '산업,기업' 분류 빈폴 기사처럼
    기사 분류와 면이 어긋나도 면을 따른다(12/1)."""
    pages: dict[int, list] = {}
    for a in arts:
        if a["page"] >= 6:
            pages.setdefault(a["page"], []).append(awm_section(a["categories"]))
    out: dict[int, str] = {}
    for pg in sorted(pages):
        secs = pages[pg]
        if not out:
            if not (len(secs) >= 2 and secs.count("Biz&Company") * 2 > len(secs)):
                continue
        elif sum(1 for s in secs if s) * 2 < len(secs):
            break
        out[pg] = max(AWM_SECTIONS, key=lambda s: (secs.count(s), -AWM_SECTIONS.index(s)))
    return out


def awm_candidates(date: str) -> list[dict]:
    """지면 날짜 date의 산업 섹션 기사, 사진 쓸 수 있는 것. group(=분야)·page·top(면머리)을 붙여 돌려준다.
    산업 섹션 면에 실린 '경제' 분류 기사는 Biz&Company로 넣는다(10/27자 13면 K타이어처럼). 증권·부동산 등은 뺀다.
    사진 설명이 빈 기사는 코주부와 같이 뺀다(지면 그래픽·표 가능성)."""
    paper = date.replace("-", "")
    prev = (datetime.strptime(paper, "%Y%m%d") - timedelta(days=1)).strftime("%Y%m%d")
    found: dict[str, dict] = {}
    for day in (prev, paper):
        root = _xml_root(day)
        if root is None:
            continue
        for it in root:
            p = it.find("paper")
            if p is None or (p.findtext("publishInfo/date") or "").strip() != paper:
                continue
            a = _article(it)
            if not a:
                continue
            a["page"] = int((p.findtext("editingInfo/paperNumber") or "0").strip() or 0)
            a["top"] = (p.findtext("editingInfo/paragraph") or "").strip() == "TOP"
            found[a["key"] or a["id"]] = a
    section = awm_section_pages(list(found.values()))
    out = []
    for a in sorted(found.values(), key=lambda a: (a["page"], not a["top"], a["at"])):
        if a["page"] not in section:
            continue
        if (not a["top"] and awm_section(a["categories"]) is None
                and not (a["categories"][0] if a["categories"] else "").startswith("경제")):
            continue                                        # 섹션 면에 끼어 있는 증권·부동산 등은 뺀다(면머리는 분류와 상관없이 그 면 대표 —
                                                            # 11/27자 15면 Bio 면머리 "현금 대신 지분…K바이오" 첫 분류가 증권)
        g = section[a["page"]]
        if a["top"]:
            # 면머리는 이미지가 표·그래프 한 장뿐이어도 올린다(12/1 차장님 "표 있어도 괜찮음" — Bio&biz 면머리 절반 넘게,
            # Biz&Company 면머리 약 40%가 그래픽뿐). 작은 사진도 올린다(사진 없음만 뺌, 12/1).
            if not _top_photo_ok(a):
                continue
        elif not _photo_ok(a):
            continue
        elif _maybe_graphic(a):
            print(f"사진 설명 없음(그래픽 가능성) — 건너뜀: {a['title']}")
            continue
        a["group"] = g
        out.append(a)
    return out


def _lead_word(title: str) -> str:
    """제목 첫 낱말(따옴표·괄호·[단독] 등 뗀 것) — 같은 회사·주제가 연달아 나가지 않게 비교용."""
    t = re.sub(r"^\s*(\[[^\]]*\]\s*)+", "", title or "")
    t = re.sub(r"[\"'“”‘’()\[\]<>《》「」…·,]", " ", t)
    words = t.split()
    return re.sub(r"(은|는|이|가|의|도|와|과|에|로|으로|,)$", "", words[0]) if words else ""


def pick_awm(cands: list[dict], recent_groups: list[str], recent_titles: list[str] | None = None) -> dict | None:
    """후보가 남은 분야 중 오늘 가장 덜 올린 분야부터(같으면 Biz → Tech → Bio → Life 순) — 바이오 후보가 없는 날에도
    한 분야가 연달아 나가지 않게. 분야 안에서는 면머리(TOP) → 앞 면 → 먼저 올라온 기사.
    바로 전 게시물과 제목 첫 낱말이 같으면(같은 회사) 다음 후보."""
    if not cands:
        return None
    last = _lead_word(recent_titles[-1]) if recent_titles else ""
    key = lambda a: (not a.get("top"), a["page"], a["at"])  # noqa: E731
    order = sorted(AWM_SECTIONS, key=lambda s: (recent_groups.count(s), AWM_SECTIONS.index(s)))
    pools = [sorted([a for a in cands if a["group"] == s], key=key) for s in order]
    pools.append(sorted(cands, key=key))                   # 분야 밖(예전 기록 등) 대비
    for pool in pools:
        fresh = [a for a in pool if not last or _lead_word(a["title"]) != last]
        if fresh:
            return fresh[0]
    for pool in pools:
        if pool:
            return pool[0]
    return None

# ── 1-2. 홈페이지 '많이 본 뉴스' 순위(12/1 — 서울경제 연예 칸을 대신함) ──────────────
# 차장님 요청(12/1): 연예 자리(매일 10·16·19·21시, EventBridge 입력 {"kind":"ent"} 그대로)에 홈페이지 www.sedaily.com
# '많이 본 뉴스' 1~10위를 순위대로 올린다. 오피니언(칼럼·사설)만 빼고 사건사고 등은 그대로. 다 쓰면 사회·정치 면
# '많이 본 뉴스'를 번갈아(사회1·정치1·사회2…). 기사는 링크의 기사 번호(key)로 daily-xml에서 찾는다(최근 7일).
# 우리 회사 사이트(robots.txt 허용). 순위·분야는 XML에 없어 화면을 읽는다.

POPULAR_HOME = "https://www.sedaily.com/"
POPULAR_SUB = ("https://www.sedaily.com/society", "https://www.sedaily.com/politics")   # 번갈아
POPULAR_XML_DAYS = 7


def popular_ranking(url: str) -> list[dict]:
    """그 페이지 '많이 본 뉴스' → [{rank, key, title, cate}] (최대 10). 읽기 실패·구조 변경이면 빈 목록."""
    try:
        page = http_bytes(url).decode("utf-8", "ignore")
    except Exception as e:  # noqa: BLE001
        print(f"많이 본 뉴스 읽기 실패 {url}: {type(e).__name__}: {e}")
        return []
    i = page.find("많이 본 뉴스")
    if i < 0:
        print(f"많이 본 뉴스 못 찾음 {url}")
        return []
    out = []
    for m in re.finditer(r'<span class="counter">(\d+)</span>.*?article/(\d+).*?<h2 class="headline">\s*<a[^>]*>(.*?)</a>'
                         r'.*?<p class="cate">\s*(.*?)\s*</p>', page[i:i + 20000], re.S):
        out.append({"rank": int(m.group(1)), "key": m.group(2),
                    "title": html.unescape(re.sub(r"<[^>]+>", "", m.group(3))).strip(), "cate": m.group(4).strip()})
        if len(out) >= 10:
            break
    return out


def popular_queue() -> list[dict]:
    """올릴 순서: 홈 1~10위 → 사회·정치 번갈아. 오피니언(목록 분야)은 여기서 뺀다. 같은 기사는 한 번만."""
    home = [{**x, "src": "홈"} for x in popular_ranking(POPULAR_HOME)]
    soc, pol = ([{**x, "src": name} for x in popular_ranking(u)] for name, u in zip(("사회", "정치"), POPULAR_SUB))
    mixed = [x for i in range(max(len(soc), len(pol))) for x in (soc[i:i + 1] + pol[i:i + 1])]   # 사회1·정치1·사회2…
    out, seen = [], set()
    for x in home + mixed:
        if x["key"] in seen or x["cate"].startswith("오피니언"):
            continue
        seen.add(x["key"])
        out.append(x)
    return out


def articles_by_keys(keys: set[str], now: datetime, days: int = POPULAR_XML_DAYS) -> dict[str, dict]:
    """기사 번호 → XML 기사. 오늘부터 하루씩 거슬러 읽다가 다 찾으면 멈춘다(최대 days일)."""
    found: dict[str, dict] = {}
    for i in range(days):
        if keys <= found.keys():
            break
        root = _xml_root((now - timedelta(days=i)).strftime("%Y%m%d"))
        for it in (root if root is not None else []):
            k = (it.findtext("key") or "").strip()
            if k in keys and k not in found:
                a = _article(it)
                if a:
                    found[k] = a
    return found


def pick_popular(queue: list[dict], arts: dict[str, dict], skip_ids: set[str]) -> dict | None:
    """순서대로 첫 '올릴 수 있는' 기사 — XML에 있고, 오피니언 분류 아니고, 세 채널 미게시·미실패, 사진 규칙 통과."""
    for x in queue:
        a = arts.get(x["key"])
        if not a:
            print(f"많이 본 뉴스 {x['src']} {x['rank']}위 XML에 없음 — 다음: {x['title'][:30]}")
            continue
        if (a["categories"][0] if a["categories"] else "").startswith("오피니언"):
            continue
        if a["id"] in skip_ids:
            continue
        if not _photo_ok(a) or _maybe_graphic(a):
            continue
        a["group"] = f"{x['src']} {x['rank']}위"
        return a
    return None


# ── (예전) 연예 기사 — 12/1부터 쓰지 않음(위 '많이 본 뉴스'로 바뀜). 되돌릴 때를 위해 남겨 둔다 ──────

def ent_candidates(now: datetime) -> list[dict]:
    """now 기준 최근 24시간에 웹에 올라온 연예 기사 + 영화 기사(리뷰·인터뷰 판단은 AI), 사진 있는 것만."""
    since = (now - timedelta(hours=24)).strftime("%Y-%m-%d %H:%M:%S")
    until = now.strftime("%Y-%m-%d %H:%M:%S")
    found: dict[str, dict] = {}
    for day in ((now - timedelta(days=1)).strftime("%Y%m%d"), now.strftime("%Y%m%d")):
        root = _xml_root(day)
        if root is None:
            continue
        for it in root:
            a = _article(it)
            if not a or not (since <= a["at"] <= until):
                continue
            if any(c.startswith("연예,") or c == "문화·라이프,문화,영화" for c in a["categories"]):
                found[a["id"]] = a
    return [a for a in sorted(found.values(), key=lambda a: a["at"]) if _photo_ok(a)]


def popular_keys() -> list[str]:
    """서울경제 모바일 '문화 많이 본 뉴스'(조회수 순위)의 기사 번호. 실패하면 빈 목록(고르기는 AI만으로)."""
    try:
        page = http_bytes("https://m.sedaily.com/culture/movie").decode("utf-8", "ignore")
    except Exception as e:  # noqa: BLE001
        print(f"많이 본 뉴스 읽기 실패: {e}")
        return []
    i = page.find("많이 본 뉴스")
    return re.findall(r'href="[^"]*article/(\d+)"', page[i:i + 6000]) if i >= 0 else []


ENT_PICK_PROMPT = """아래는 서울경제 연예·영화 기사 후보다. 서울경제 공식 인스타그램(뉴스 계정)에 지금 올릴 기사 1건을 고른다.

1) 빼야 할 기사(민감): 사건·사고·범죄·마약 등 논란, 투병·건강 악화, 폭로·악플.
   (열애설·결별·이혼·불륜 소식, 공식 결혼·열애 발표, 임신·출산 소식, 자녀 이야기, 고인 추모, 성형·시술 고백은 괜찮다.)
2) 영화 분류 기사는 영화 리뷰·배우 인터뷰·흥행 소식만 후보로 본다. 영화 정책·산업 기사는 뺀다.
3) [최근 올린 기사]와 같은 인물·같은 이야기면 뺀다. [최근 올린 기사]의 마지막 줄(바로 전 게시물)과 같은 종류의 소재
   (예: 자녀 자랑 → 자녀 자랑, 결혼 소식 → 결혼 소식)는 연달아 고르지 않는다.
4) 남은 후보 중 인스타에서 반응이 좋을 기사 1건: 많이 알려진 작품·인물, 흥미로운 장면·발언, 새 작품·흥행 소식.
   [많이 본 뉴스] 표시가 있는 후보가 조건을 만족하면 그것을 먼저 고른다.
올릴 만한 기사가 없으면 no를 0으로.

JSON만 출력: {"no": 번호, "why": "짧게"}

[최근 올린 기사]
%s

[후보]
%s"""


def pick_ent(cands: list[dict], recent_titles: list[str], popular: list[str]) -> dict | None:
    if not cands:
        return None
    lst = "\n".join(f"{i}. {'[많이 본 뉴스] ' if a['key'] in popular else ''}[{a['categories'][0].split(',')[-1]}] "
                    f"{a['title']} — {a['content'][:200]}" for i, a in enumerate(cands, 1))
    resp = bedrock.converse(
        modelId=MODEL_ID,
        messages=[{"role": "user", "content": [{"text": ENT_PICK_PROMPT % ("\n".join(recent_titles) or "(없음)", lst)}]}],
        inferenceConfig={"maxTokens": 8000})
    text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
    g = json.loads(text[text.find("{"): text.rfind("}") + 1])
    no = int(g.get("no") or 0)
    print(f"연예 고르기: 후보 {len(cands)}건 → {no} ({g.get('why', '')})")
    return cands[no - 1] if 1 <= no <= len(cands) else None


_DATE_TAIL = re.compile(r"[\s,]*(?:\d{2,4}[.\-/]\d{1,2}(?:[.\-/]\d{1,2})?\.?|\d{1,2}일)\s*$")
_AGENCY = re.compile(r"([A-Za-z가-힣]*연합뉴스|뉴스1|뉴시스|클립아트코리아|게티이미지뱅크)")   # 11/30: 이미지 사이트 2곳 추가
_REPORTER = re.compile(r"(?<![가-힣])([가-힣]{2,4})\s?기자(?![가-힣])")
_JUNK = " \t/,.·:;|-=()[]'\"“”‘’"


def photo_credit(caption: str) -> str:
    """사진 설명에서 출처 → "사진=…". 없으면 ""(캡션에서 줄을 뺀다).

    순서(11/30 요청 — 출처는 OOO 기자 / 연합뉴스 / 뉴스1 / 뉴시스): ① 통신사(AP연합뉴스 등 원문 표기 그대로·뉴스1·뉴시스, 이미지 사이트 클립아트코리아·게티이미지뱅크)
    ② "이름 기자" ③ "사진=…"/"사진 제공=…" 표기(기업 제공 사진 등 — 기존대로 유지).
    전엔 마지막 마침표 뒤 짧은 글을 출처로 봐서 "…오승현 기자 2026.11.27"이 "사진=27"로 나갔다 → 끝의 날짜는 버리고,
    숫자·날짜·기호뿐인 값은 출처로 쓰지 않는다."""
    text = re.sub(r"(?<!\d)\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}\.?", " ", (caption or "")).strip()   # 가운데 낀 날짜도("… 2026.11.29 청와대사진기자단")
    while True:                                              # 끝에 붙은 날짜(2026.11.27, 11.27, 27일) 떼기
        t = _DATE_TAIL.sub("", text).strip()
        if t == text:
            break
        text = t

    def ok(v: str) -> str:
        v = v.strip(_JUNK)
        return v if v and re.search(r"[가-힣A-Za-z]", v) else ""

    hits = list(_AGENCY.finditer(text))
    if hits:
        return "사진=" + hits[-1].group(1)
    hits = list(_REPORTER.finditer(text))
    if hits:
        return f"사진={hits[-1].group(1)} 기자"
    m = re.search(r"(?:사진|이미지)?\s*제공\s*=\s*([^\s,.]+)|(?:사진|이미지)\s*=\s*([^\s,.]+)", text)  # 사진=·사진 제공=·제공=
    if m and ok(m.group(1) or m.group(2)):
        return "사진=" + ok(m.group(1) or m.group(2))
    m = re.search(r"/\s*([가-힣A-Za-z][가-힣A-Za-z0-9]{1,14})$", text)   # "… /현대차그룹"
    if m:
        return "사진=" + m.group(1)
    m = re.search(r"[.。]\s*([^.。]{2,15})$", text)       # 기업·기관 제공 사진: 마지막 짧은 문장("… 금호타이어")
    return "사진=" + ok(m.group(1)) if m and ok(m.group(1)) else ""


# 카드 제목 글꼴(Pretendard)에 한자가 없어 네모(▤)로 깨진다 → 신문 제목에 자주 나오는 한자를 한글로 바꾼다.
# 12/1 확장: LENS 단일 이미지 "현대차 中서 고백"이 깨져 나감, 1면 "訪中"으로 06시 실패 → 나라 약칭·성씨·기관·경제·흔한 글자를 넉넉히.
# 여러 글자 단어는 글자 바꾸기 전에 먼저(HANJA_WORDS). 표에 없는 한자가 남으면 각 파이프라인의 기존 방식대로 처리.
HANJA_WORDS = {"臺灣": "대만", "中國": "중국", "美國": "미국", "日本": "일본", "北韓": "북한", "英國": "영국",
               "靑瓦臺": "청와대", "大統領": "대통령", "國會": "국회", "與野": "여야", "檢察": "검찰", "政府": "정부",
               "中企": "중기", "大企業": "대기업", "株價": "주가", "金利": "금리"}
HANJA = {
    # 나라·지역 약칭(기사 관례)
    "美": "미", "中": "중", "日": "일", "韓": "한", "北": "북", "南": "남", "英": "영", "獨": "독", "佛": "프",
    "露": "러", "伊": "이", "印": "인", "濠": "호", "豪": "호", "加": "캐", "歐": "유", "亞": "아", "臺": "대",
    "越": "베", "泰": "태", "蘇": "소", "東": "동", "西": "서", "灣": "만", "港": "항", "京": "경", "滬": "후",
    # 성씨
    "李": "이", "尹": "윤", "文": "문", "朴": "박", "金": "김", "崔": "최", "鄭": "정", "姜": "강", "趙": "조",
    "張": "장", "安": "안", "吳": "오", "徐": "서", "申": "신", "權": "권", "黃": "황", "宋": "송", "全": "전",
    "孫": "손", "盧": "노", "曺": "조", "秋": "추", "沈": "심", "劉": "유", "朱": "주", "任": "임", "洪": "홍",
    "林": "임", "柳": "유", "羅": "나", "閔": "민", "禹": "우", "梁": "양", "裵": "배", "白": "백", "許": "허",
    "南宮": "남궁", "元": "원", "千": "천", "方": "방", "孔": "공", "康": "강", "玄": "현", "卞": "변", "廉": "염",
    "邊": "변", "呂": "여", "魯": "노", "陸": "육", "丁": "정", "成": "성", "車": "차", "具": "구", "辛": "신",
    "閔": "민", "池": "지", "嚴": "엄", "蔡": "채", "片": "편", "奇": "기", "陳": "진", "習": "시", "毛": "모",
    # 기관·정치·사회
    "靑": "청", "與": "여", "野": "야", "檢": "검", "警": "경", "軍": "군", "黨": "당", "政": "정", "法": "법",
    "府": "부", "院": "원", "會": "회", "長": "장", "官": "관", "委": "위", "省": "성", "市": "시", "道": "도",
    "區": "구", "郡": "군", "國": "국", "統": "통", "領": "령", "議": "의", "選": "선", "票": "표", "權": "권",
    "憲": "헌", "司": "사", "判": "판", "罪": "죄", "刑": "형", "獄": "옥", "訴": "소", "公": "공", "私": "사",
    "民": "민", "族": "족", "戰": "전", "爭": "쟁", "兵": "병", "將": "장", "使": "사", "館": "관", "校": "교",
    "學": "학", "敎": "교", "醫": "의", "病": "병", "藥": "약", "災": "재", "火": "화", "水": "수", "兵": "병",
    # 경제·산업
    "株": "주", "證": "증", "銀": "은", "兆": "조", "億": "억", "萬": "만", "弗": "달러", "円": "엔", "元": "원",
    "稅": "세", "債": "채", "價": "가", "油": "유", "産": "산", "業": "업", "電": "전", "船": "선", "鐵": "철",
    "車": "차", "社": "사", "企": "기", "財": "재", "貨": "화", "幣": "폐", "利": "리", "率": "률",
    "賃": "임", "貸": "대", "買": "매", "賣": "매", "輸": "수", "出": "출", "入": "입", "貿": "무", "易": "역",
    "投": "투", "資": "자", "減": "감", "增": "증", "益": "익", "損": "손", "富": "부", "貧": "빈", "營": "영",
    "商": "상", "市場": "시장", "場": "장", "建": "건", "設": "설", "住": "주", "宅": "택", "地": "지", "農": "농",
    "漁": "어", "工": "공", "藝": "예", "技": "기", "術": "술", "半": "반", "導": "도", "體": "체", "核": "핵",
    "原": "원", "發": "발", "炭": "탄", "素": "소", "氣": "기", "光": "광", "銅": "동", "石": "석", "化": "화",
    # 흔한 글자
    "新": "신", "舊": "구", "前": "전", "現": "현", "故": "고", "對": "대", "反": "반", "親": "친", "非": "비",
    "不": "불", "無": "무", "最": "최", "初": "초", "第": "제", "總": "총", "大": "대", "小": "소", "高": "고",
    "低": "저", "上": "상", "下": "하", "內": "내", "外": "외", "男": "남", "女": "여", "訪": "방", "號": "호",
    "年": "년", "月": "월", "日日": "일일", "時": "시", "分": "분", "代": "대", "世": "세", "子": "자", "父": "부",
    "母": "모", "兄": "형", "弟": "제", "人": "인", "家": "가", "王": "왕", "主": "주", "史": "사", "第一": "제일",
    "一": "일", "二": "이", "三": "삼", "四": "사", "五": "오", "六": "육", "七": "칠", "八": "팔", "九": "구",
    "十": "십", "百": "백", "全": "전", "半": "반", "多": "다", "少": "소", "强": "강", "弱": "약", "急": "급",
    "超": "초", "後": "후", "先": "선", "再": "재", "合": "합", "同": "동", "共": "공", "和": "화", "平": "평",
    "安": "안", "危": "위", "機": "기", "險": "험", "動": "동", "向": "향", "直": "직", "間": "간", "接": "접",
    "實": "실", "質": "질", "正": "정", "式": "식", "初": "초", "終": "종", "必": "필", "要": "요", "重": "중",
    "要點": "요점", "賞": "상", "罰": "벌", "愛": "애", "惡": "악", "善": "선", "美談": "미담", "眞": "진", "假": "가",
    "生": "생", "死": "사", "老": "노", "幼": "유", "靑年": "청년", "心": "심", "身": "신", "力": "력", "名": "명",
    "門": "문", "口": "구", "手": "수", "足": "족", "目": "목", "頭": "두", "尾": "미", "星": "성", "海": "해",
    "山": "산", "江": "강", "空": "공", "天": "천", "雪": "설", "雨": "우", "風": "풍", "冬": "동", "夏": "하",
    "春": "춘", "秋季": "추계", "歲": "세", "席": "석", "株主": "주주", "說": "설", "論": "론", "言": "언", "話": "화",
}
# 사전 키 중 여러 글자는 단어 표로 옮긴다(글자 바꾸기는 한 글자만 본다)
HANJA_WORDS.update({k: v for k, v in HANJA.items() if len(k) > 1})
HANJA = {k: v for k, v in HANJA.items() if len(k) == 1}

# 12/1 가독성: 한자 그대로 그리기는 읽기 어려워 다시 한글로 — 단 소리가 아니라 뜻대로 풀어서("中서"→"중국서", 習→시진핑).
# 여러 글자 단어를 먼저 바꾸고(訪中→방중, 韓美→한미), 남은 한 글자 나라·지역 약칭은 나라 이름 전체로.
HANJA_WORDS.update({
    "訪中": "방중", "訪美": "방미", "訪日": "방일", "訪韓": "방한", "訪北": "방북", "訪露": "방러",
    "韓美日": "한미일", "韓美": "한미", "韓中": "한중", "韓日": "한일", "韓露": "한러", "韓英": "한영", "韓獨": "한독",
    "美中": "미중", "美日": "미일", "美北": "미북", "美露": "미러", "美英": "미영", "中日": "중일", "中露": "중러",
    "日韓": "일한", "北美": "북미", "北中": "북중", "北日": "북일", "北露": "북러", "南北": "남북", "朝美": "북미",
    "中企": "중기", "中小": "중소", "中東": "중동", "中南美": "중남미", "中央": "중앙", "中國": "중국",
    "北核": "북핵", "美軍": "미군", "英美": "영미", "歐美": "구미", "臺灣": "대만", "香港": "홍콩",
    "習近平": "시진핑", "李在明": "이재명",
})
HANJA.update({
    "中": "중국", "美": "미국", "日": "일본", "北": "북한", "英": "영국", "獨": "독일", "佛": "프랑스", "露": "러시아",
    "伊": "이탈리아", "印": "인도", "濠": "호주", "豪": "호주", "加": "캐나다", "歐": "유럽", "亞": "아시아",
    "臺": "대만", "越": "베트남", "泰": "태국", "習": "시진핑",
})


def _hanja_words(t: str) -> str:
    for w in sorted(HANJA_WORDS, key=len, reverse=True):
        t = t.replace(w, HANJA_WORDS[w])
    return t


def check_quotes(t: str, art: dict) -> str:
    """제목의 따옴표 안 글이 기사(제목·부제·본문)에 그대로 없으면 따옴표를 뗀다 — 지어낸 말을 발언처럼 보이게 하지 않도록.
    띄어쓰기·문장부호는 무시하고 비교한다."""
    norm = lambda s: re.sub(r"[\s\"'“”‘’.,…·!?~]", "", s)  # noqa: E731
    # 같은 문장 안에 따옴표 속 단어가 모두 있으면 통과(조사를 뺀 정도의 줄임은 허용)
    sents = [norm(s) for s in re.split(r"[.!?\n…]", " ".join((art["title"], art["sub_title"], art["content"])))]
    for q in re.findall(r"[\"“'‘]([^\"”'’]+)[\"”'’]", t):
        words = [norm(w) for w in q.split() if norm(w)]
        ok = any(all(w in s or (len(w) > 2 and w[:-1] in s) for w in words) for s in sents)
        if words and not ok:
            print(f"따옴표 안 글이 기사에 없음 → 따옴표 뗌: {q}")
            t = re.sub(r"[\"“'‘]" + re.escape(q) + r"[\"”'’]", q, t)
    return t


HANJA_RE = re.compile(r"[一-鿿㐀-䶿豈-﫿]")


def hanja_left(t: str) -> list[str]:
    """카드에 그릴 수 없는 한자(대체 글꼴에도 없고 HANJA 표로도 못 바꾸는 글자). 12/1부터 한자는 그대로 그린다."""
    return hanja_undrawable(t)


def no_hanja(t: str) -> str:
    """제목 글꼴(Pretendard)에 한자가 없어 네모로 깨진다 → 신문에 자주 쓰는 한자는 한글로, 나머지가 남으면 실패."""
    t = "".join(HANJA.get(c, c) for c in _hanja_words(t))
    if HANJA_RE.search(t):
        raise RuntimeError(f"제목에 한자가 남음: {t}")
    return t


# ── 한자 그대로 그리기(12/1) ───────────────────────────────────────────
# 제목 글꼴 Pretendard엔 한자가 없어 네모(▤)로 깨졌다(11/28 LENS "현대차 中서 고백").
# 12/1 두 번 바뀜: 한자 그대로 그리기 → 가독성이 떨어져 다시 한글로(뜻대로 풀어서, 위 표). 대체 글꼴(Noto Sans CJK KR Black —
# KS X 1001 한자 4888자 서브셋, SIL OFL 1.1)은 **안전장치로만** 남긴다: 표로도 못 바꾼 한자가 있을 때 그 글자만 네모 대신 그린다.
# 대체 글꼴에도 없는 글자가 남으면 실패(자동 게시는 한 번 다시 쓰기).
HANJA_FONT = HERE / "fonts" / "NotoSansCJKkr-Black-hanja.otf"
_HANJA_CHARS_RE = re.compile("[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]")


def _ksx1001_hanja() -> frozenset:
    """KS X 1001(EUC-KR) 한자 4888자 — 대체 글꼴 서브셋과 같은 목록."""
    out = set()
    for b1 in range(0xCA, 0xFE):
        for b2 in range(0xA1, 0xFF):
            try:
                c = bytes([b1, b2]).decode("euc-kr")
            except UnicodeDecodeError:
                continue
            if _HANJA_CHARS_RE.match(c):
                out.add(c)
    return frozenset(out)


HANJA_DRAWABLE = _ksx1001_hanja()


def _map_undrawable(t: str) -> str:
    """한자를 표로 한글로(여러 글자 단어 먼저, 한 글자 나라 약칭은 나라 이름 전체로). 표에 없는 한자는 그대로 남긴다
    (대체 글꼴에 있으면 그대로 그리고, 없으면 hanja_undrawable이 잡는다)."""
    return "".join(HANJA.get(c, c) for c in _hanja_words(t))


def hanja_after_table(t: str) -> list:
    """표로 바꾸고도 남는 한자(대체 글꼴로는 그릴 수 있어도 읽기 어려움) — 자동 게시는 첫 답에서 다시 쓰게 한다."""
    return _HANJA_CHARS_RE.findall(_map_undrawable(t))


def hanja_undrawable(t: str) -> list:
    """표로 바꾸고도 남는, 대체 글꼴에도 없는 한자."""
    return [c for c in _HANJA_CHARS_RE.findall(_map_undrawable(t)) if c not in HANJA_DRAWABLE]


def fit_hanja(t: str) -> str:
    """카드 제목 한 줄 — 단위 기호는 보통 글자로(12/3), 한자는 뜻대로 풀어 한글로. 표에 없는 한자는 대체 글꼴로 그리고,
    그것도 없거나 제목 글꼴에 없는 글자가 남으면 실패(네모로 깨진 카드를 올리지 않는다)."""
    t = _map_undrawable(fix_symbols(t))
    if hanja_undrawable(t):
        raise RuntimeError(f"제목에 그릴 수 없는 한자가 남음: {t}")
    bad = missing_glyphs(t)
    if bad:
        raise RuntimeError(f"제목에 카드 글꼴에 없는 글자({''.join(bad)})가 남음: {t}")
    return t


# ── 글꼴에 없는 글자(12/3) ──────────────────────────────────────────
# 12/3 09시 어썸머니 "4㎿급 CDU 내년 양산" — 기사 제목의 ㎿(U+33BF, MW를 한 칸에 담은 기호)가 Pretendard에 없어 네모로 깨졌다.
# 한자 검사만 있어 통과됐다. ① 단위 기호는 보통 글자로 풀고 ② 그리기 전에 제목 글자가 모두 글꼴에 있는지 확인한다.
_SYMBOL_MAP = {"㎡": "m²", "㎥": "m³", "㎠": "cm²", "㎢": "km²", "㎤": "cm³", "℃": "°C", "℉": "°F"}


def fix_symbols(t: str) -> str:
    """한 칸짜리 단위 기호(㎿·㎾·㎞·㎏·㎡ 등, U+3371~33DF)와 ℃를 보통 글자로(㎿→MW, ㎡→m²)."""
    out = []
    for c in t:
        if c in _SYMBOL_MAP:
            out.append(_SYMBOL_MAP[c])
        elif "㍱" <= c <= "㏟":
            out.append(unicodedata.normalize("NFKC", c))
        else:
            out.append(c)
    return "".join(out)


_GLYPH_CACHE: dict = {}


def _has_glyph(c: str) -> bool:
    """제목 글꼴(Pretendard)에 이 글자가 있나 — 없는 글자는 '없는 글자 모양(.notdef 네모)'으로 그려지므로 그 모양과 비교한다."""
    if c not in _GLYPH_CACHE:
        if not Path(FONT).exists():                 # 글꼴 없는 단위 테스트 환경 — 확인 생략(배포 zip엔 늘 있음)
            return True
        f = ImageFont.truetype(str(FONT), 40)

        def shape(ch: str) -> bytes:
            im = Image.new("L", (100, 100))
            ImageDraw.Draw(im).text((20, 10), ch, font=f, fill=255)
            return im.tobytes()
        if "notdef" not in _GLYPH_CACHE:
            _GLYPH_CACHE["notdef"] = shape("\U0010fffd")                    # 사용자 정의 영역 끝 — 어느 글꼴에도 없음
        _GLYPH_CACHE[c] = c.isspace() or shape(c) != _GLYPH_CACHE["notdef"]
    return _GLYPH_CACHE[c]


def missing_glyphs(t: str) -> list[str]:
    """카드에 그리면 네모로 깨질 글자 — 한자는 대체 글꼴 몫이라 빼고(hanja_undrawable이 따로 본다), 제목 글꼴에 없는 글자만."""
    return sorted({c for c in t if not _HANJA_CHARS_RE.match(c) and not _has_glyph(c)})


def _title_runs(t: str) -> list:
    """제목을 (글자들, 한자인가) 구간으로 나눈다."""
    out: list = []
    for c in t:
        h = bool(_HANJA_CHARS_RE.match(c))
        if out and out[-1][1] == h:
            out[-1][0] += c
        else:
            out.append([c, h])
    return out


def title_width(d, t: str, f, fh) -> float:
    return sum(d.textlength(s, font=fh if h else f) for s, h in _title_runs(t))


def draw_title(d, cx: int, top: int, t: str, f, fh, fill) -> None:
    """가운데 정렬로 한 줄 그리기 — 위치는 예전 anchor "mt"(위=어센더)와 같고, 한자 구간만 대체 글꼴로. 기준선을 맞춘다."""
    base = top + f.getmetrics()[0]
    x = cx - title_width(d, t, f, fh) / 2
    for s, h in _title_runs(t):
        ft = fh if h else f
        d.text((x, base), s, font=ft, fill=fill, anchor="ls", stroke_width=2, stroke_fill=(0, 0, 0))
        x += d.textlength(s, font=ft)


# ── 숫자 대조·투자 권유 검사(11/27) ─────────────────────────────────
# AI가 지시를 어기고 기사에 없는 숫자(예: 700조·2000조 → "3배")를 만들어 낸 적이 있어, 프롬프트만 믿지 않고 코드로 대조한다.

class CopyCheckError(RuntimeError):
    """AI 글이 숫자·표현 검사를 두 번 다 통과하지 못함 → 그 기사는 실패 처리(다음 칸은 다음 기사)."""


_BIG = {"조": 10**12, "억": 10**8, "만": 10**4, "천": 10**3}
_NUM_RE = re.compile(
    r"(약\s*)?"
    r"((?:\d+(?:\.\d+)?\s*(?:조|억|만|천)\s*)*\d+(?:\.\d+)?(?:\s*(?:조|억|만|천))?)"
    r"\s*(%\s*p|%\s*P|%\s*포인트|퍼센트\s*포인트|%|퍼센트|포인트|배|"
    r"년\s*(?:간|만에|만(?!기)|째)|개월(?:\s*(?:간|만에|만(?!기)|째))?|일\s*(?:간|만에|만(?!기)|째)|년|월|일|분기|차|호|위|시|세|회|번째|주년|기|대|명|건|가구|원|달러|위안|엔|유로|개|곳|종|단|층|주|㎡|GWh|MWh|GW|MW|kWh|톤)?")
_STRICT = {"pct", "pp", "times"}                     # 이 단위는 기사에도 같은 단위로 있어야 함
_LENIENT = {"년", "월", "일", "분기", "차", "호", "위", "시", "세", "회", "번째", "주년", "기"}  # 날짜·서수: 숫자만 있으면 통과


def _norm_num_text(s: str) -> str:
    s = unicodedata.normalize("NFKC", s or "")
    return re.sub(r"(?<=\d),(?=\d{3})", "", s)     # 3,000 → 3000


def _unit_class(u: str) -> str:
    u = (u or "").replace(" ", "")
    if u in ("%p", "%P", "%포인트", "퍼센트포인트"):
        return "pp"
    if u in ("%", "퍼센트"):
        return "pct"
    if u == "배":
        return "times"
    m = re.match(r"(년|개월|일)(간|만에|만|째)?$", u)
    if m and (m.group(2) or m.group(1) == "개월"):
        return "period:" + m.group(1)   # 기간(21년간·3개월·5일째, 11/30) — 기사에도 같은 단위의 기간 표현이 있어야 함
    if u in _LENIENT:
        return "lenient"
    return "other"


def _num_value(body: str) -> tuple[float, float]:
    """'72만6454' → (726454, 1), '3000억' → (3e11, 1e8), '1.2조' → (1.2e12, 1e11). (값, 마지막 자리 크기)"""
    body = body.replace(" ", "")
    total, prec = 0.0, 1.0
    for num, big in re.findall(r"(\d+(?:\.\d+)?)(조|억|만|천)?", body):
        mult = _BIG.get(big, 1)
        total += float(num) * mult
        dec = len(num.split(".")[1]) if "." in num else 0
        prec = mult / (10 ** dec)
    return total, prec


def extract_numbers(text: str) -> list[dict]:
    out = []
    for m in _NUM_RE.finditer(_norm_num_text(text)):
        approx, body, unit = m.group(1), m.group(2), m.group(3) or ""
        v, prec = _num_value(body)
        out.append({"raw": m.group(0).strip(), "value": v, "prec": prec, "cls": _unit_class(unit),
                    "approx": bool(approx), "digits": re.findall(r"\d+(?:\.\d+)?", body)})
    return out


def missing_numbers(text: str, source: str) -> list[str]:
    """text(AI 글)의 숫자 중 source(기사)에 근거가 없는 것. 쉼표·띄어쓰기·전각 차이는 무시.
    %·%p·배·기간(N년간·N년 만에·N개월·N일째 등, 11/30)은 기사에도 같은 단위여야 하고, 날짜·서수(년·월·일·분기·차·호·위 등)는 숫자만 있으면 통과.
    "약"이 붙으면 기사 숫자를 같은 자리에서 내림·반올림한 값까지 인정(약 72만 ← 72만6454), "약" 없이 반올림하면 불일치."""
    src = extract_numbers(source)
    src_digits = {d for s in src for d in s["digits"]}
    bad = []
    for n in extract_numbers(text):
        if n["cls"] == "lenient":
            if not all(d in src_digits for d in n["digits"]):
                bad.append(n["raw"])
            continue
        if n["cls"] in _STRICT or n["cls"].startswith("period:"):
            pool = [s for s in src if s["cls"] == n["cls"]]
        else:
            pool = [s for s in src if s["cls"] != "times"]
        ok = any(abs(s["value"] - n["value"]) <= 1e-9 * max(1.0, abs(s["value"])) for s in pool)
        if not ok and n["approx"]:
            p = n["prec"]
            ok = any(abs(math.floor(s["value"] / p) * p - n["value"]) < p * 1e-6
                     or abs(round(s["value"] / p) * p - n["value"]) < p * 1e-6 for s in pool)
        if not ok:
            bad.append(n["raw"])
    return bad


ADVICE_RE = re.compile(
    r"(매수|매도|투자)\s*(기회|추천|타이밍|적기|하세요|해야|할\s*때)|지금\s*(사|팔|담|매수|매도)|사야\s*(할|한다|해|합니다)|팔아야|"
    r"급등\s*(예상|임박)|추천\s*(종목|주)|기회(를\s*잡|입니다|예요|일까|로\s*삼)|수익\s*보장|대박|놓치지\s*마|담아야")


def _article_date_words(art: dict) -> str:
    """기사 날짜(웹 게재일·지면 날짜)와 그 전날의 연·월·일을 숫자 대조 원문에 더할 글로 — AI가 "12월", "1일",
    "12월 1일"처럼 기사 날짜를 쓰는 건 지어낸 숫자가 아니다(12/1 사이트 20121121 "기사에 없는 숫자: 12월"로 실패).
    그 밖의 날짜는 그대로 잡는다."""
    days = set()
    for v in (art.get("pub_date"), art.get("at"), art.get("paper_date"), art.get("date")):
        m = re.match(r"(\d{4})-?(\d{1,2})-?(\d{1,2})", str(v or "").strip())
        if not m:
            continue
        try:
            d = datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            continue
        days |= {d, d - timedelta(days=1)}
    return " ".join(f"{d.year}년 {d.month}월 {d.day}일 {d.month}.{d.day}" for d in sorted(days))


def copy_problems(g: dict, art: dict, kind: str) -> list[str]:
    """AI 결과(제목 2줄·캡션 본문)의 숫자·표현 문제. 캡션 본문 = 출처·원문·해시태그를 붙이기 전 g['caption']."""
    text = "\n".join((g.get("title1", ""), g.get("title2", ""), g.get("caption", "")))
    source = "\n".join((art.get("title", ""), art.get("sub_title", ""), art.get("content", ""), art.get("photo_caption", ""),
                        _article_date_words(art)))
    probs = [f"기사에 없는 숫자: {x}" for x in missing_numbers(text, source)]
    left = hanja_left(g.get("title1", "") + g.get("title2", ""))
    if left:                                              # 12/1: 바로 실패하지 않고 한 번 다시 쓰게 한다
        probs.append(f"카드 제목에 그릴 수 없는 한자({''.join(sorted(set(left)))}) — 이 글자는 한글로 쓸 것")
    bad = missing_glyphs(fix_symbols(g.get("title1", "") + g.get("title2", "")))
    if bad:                                               # 12/3: 글꼴에 없는 글자 → 한 번 다시 쓰게
        probs.append(f"카드 제목에 글꼴에 없는 특수문자({''.join(bad)}) — 보통 글자로 쓸 것")
    if kind == "cojuboo":
        probs += [f"투자 권유 표현: {m.group(0)}" for m in ADVICE_RE.finditer(text)]
    return probs


TITLE_REVIEW_PROMPT = """너는 신문 편집 데스크다. 아래 [카드 제목] 두 줄은 인스타그램 카드 사진 위에 크게 들어간다.
독자는 기사를 읽지 않았고 이 두 줄만 본다. 다음을 엄격히 판단하라.
1) 두 줄만 보고 '누가 무엇을 했고, 그래서 어떻게 됐는지'를 한 문장으로 말할 수 있는가?
2) 기사 제목의 핵심 동작(늘렸다·줄였다·결정했다·연다 등)이 빠지지 않았는가?
3) 숫자가 있다면 무엇의 숫자인지(인원·비중·금액 등) 드러나는가? 설명 없는 숫자 나열("40·40·20%%")은 실패.
4) 문장이 "..."·"…"로 끊기거나, 1줄과 2줄이 기사에서 이어지지 않는 말끼리 엮이지 않았는가?
하나라도 걸리면 ok=false. 반드시 JSON 한 개만: {"ok": true/false, "reason": "걸린 점 한 문장(ok면 빈 문자열)"}

[기사 제목] %s
[부제] %s
[카드 제목] %s / %s"""


def title_problems(g: dict, art: dict) -> list[str]:
    """카드 제목 두 줄이 기사를 모르는 사람에게 읽히는지 AI 데스크가 한 번 본다(12/1 — '증권사 실적 악화에도 /
    핀테크 순증 81.4%'처럼 핵심 동작이 빠지거나 숫자만 엮인 제목). 판단 실패(오류·형식)는 문제 없음으로 넘긴다."""
    t1, t2 = g.get("title1", "").strip(), g.get("title2", "").strip()
    if t1.endswith(("...", "…")) or t2.endswith(("...", "…")):
        return ["카드 제목이 '...'로 끊김 — 완결된 말로 쓸 것"]
    try:
        resp = bedrock.converse(
            modelId=MODEL_ID,
            messages=[{"role": "user", "content": [{"text": TITLE_REVIEW_PROMPT % (
                art.get("title", ""), art.get("sub_title", "") or "(없음)", t1, t2)}]}],
            inferenceConfig={"maxTokens": 4000})
        text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
        r = json.loads(text[text.find("{"): text.rfind("}") + 1])
    except Exception as e:  # noqa: BLE001
        print(f"제목 검토 건너뜀: {type(e).__name__}: {e}")
        return []
    if r.get("ok") is False:
        return [f"카드 제목이 잘 안 읽힘({t1} / {t2}): {r.get('reason', '')} — 누가 무엇을 했는지 드러나게 다시 쓸 것"]
    return []


# ── 2. 글(AI) ───────────────────────────────────────────────────────

PROMPT = """아래는 서울경제신문 지면 1면 기사와, 게시물에 쓸 기사 사진(첨부)·사진 설명이다.
서울경제 공식 인스타그램에 올릴 '사진 1장 + 본문형 캡션' 게시물을 만들어라.

[이미지 제목] 사진 아래 크게 들어가는 2줄. 각 줄 공백 포함 14자 이내. 신문 기사 제목처럼 담백한 뉴스 제목체.
- 1줄은 주체·상황, 2줄은 핵심 내용·숫자. 발언이 핵심이면 짧은 따옴표 인용("...") 가능.
- 예시 톤: "민주당, 조희대 탄핵 / 12월 안에 의결 목표", "블랙먼데이 공포에 / 증안펀드 가동 착수", "이 대통령 울산 방문 / \\"내년엔 더 좋아질 것\\""
- 이미지 제목은 [기사 제목]·[부제]의 핵심을 짧게 다듬은 것이어야 한다. 제목·부제에 없는 본문 소재를 주제로 삼지 말 것.
- 가장 중요: 두 줄을 이어 읽으면 기사를 안 본 사람도 '누가 무엇을 했는지(무슨 일인지)'를 한 문장으로 알 수 있어야 한다. 기사 제목의 핵심 동작(늘렸다·줄였다·결정했다 등)을 빼지 말 것.
- 숫자는 그 숫자가 '무엇의' 숫자인지가 같은 줄에 드러날 때만 쓴다. 숫자를 넣으려고 주어·동작을 지우거나, 기사에서 이어지지 않는 말과 엮지 말 것. 이해되는 제목이 숫자보다 우선이고, 자연스럽게 안 들어가면 숫자를 빼라.
  (나쁜 예: 기사 "실적 악화에도 인력 늘린 증권사…정규직 순증 81%%가 핀테크" → "증권사 실적 악화에도 / 핀테크 순증 81.4%%" — 무엇이 늘었는지 빠져 뜻을 알 수 없음.
   좋은 예: "실적 나빠도 증권사 증원 / 새 정규직 81%%가 핀테크")
- 1줄에는 '누가 + 무엇을 했나'(주체와 핵심 동작)를 넣는다. 2줄은 그 일의 결과·핵심 숫자·이유다. 주체나 동작을 줄이느라 '~에도', '~속'만 남기고 동작을 빼지 말 것.
- 설명 없는 숫자 나열 금지(예: "3개 지수 40·40·20" — 무엇의 비율인지 모름). 숫자 앞뒤에 무엇인지(비중·인원·금액 등)를 붙인다.
- 다 쓴 뒤 스스로 확인: 기사를 모르는 사람이 두 줄만 보고 "누가 무엇을 했고, 그래서 어떻게 됐다"를 말할 수 있는가? 아니면 다시 쓴다.
- 따옴표 안에는 기사에 나온 발언을 그대로 쓴다. 줄일 수는 있어도 단어를 바꿔 쓰지 말 것. 그대로 넣기 길면 따옴표 없이 풀어 쓴다.
- 한자 쓰지 말 것. 기사 제목의 한자 약칭은 소리가 아니라 뜻대로 풀어 한글로: 中→중국, 美→미국, 日→일본, 北→북한, 習→시진핑, 李 대통령→이 대통령, 訪中→방중, 韓美→한미, 美中→미중 (예: "현대차 中서 고백"이 아니라 "현대차 중국서 고백").
- 금지: ㄷㄷ·ㅋㅋ 같은 인터넷 말투, 감탄사, 궁금증만 부추기는 물음표, 과장된 표현, 이모지.
- 사실을 과장·왜곡하지 말 것. 줄이다가 뜻이 바뀌면 안 된다(예: '첫 여성'을 '65년 만의 여성'으로 줄이면 예전에도 있었던 것처럼 읽힌다 → 금지).
- 숫자는 기사에 쓰인 그대로만. 기사 숫자로 배수·비율·합계를 직접 계산해 새 숫자를 만들지 말 것(예: 영업익 700조·시총 2000조 → "3배" 금지).
- 숫자에는 단위를 붙인다(예: "3000억"이 아니라 "3000억 원", "73만"이 아니라 "73만 명"). %%와 %%p(퍼센트포인트)를 기사 표기대로 구분한다.
- 숫자를 반올림·줄이면 반드시 "약"을 붙인다(예: 72만6454명 → "약 72만 명"). "약" 없이 반올림 금지.
- 전망·목표·계획·추정을 확정된 일처럼 쓰지 말 것(예: "~할 전망"을 "~했다"로, "목표 50만 가구"를 "50만 가구 공급"으로 바꾸기 금지).
- 기사 속 서로 다른 대상·조치를 한 문장으로 합치지 말 것. 1줄의 주어·상황과 2줄의 결과는 기사에서 실제로 이어진 내용이어야 한다(예: 내신 부정행위는 '퇴학', 국가자격시험 부정행위는 '징역 5년'인데 "시험때 스마트워치 / 퇴학+징역 5년"으로 쓰면 한 사람이 둘 다 받는 것처럼 읽힌다 → 금지).

[사진 자르기] 사진은 세로 4:5로 잘린다. 사진 설명을 근거로, 제목에서 말하는 주인공이 사진 가로 어디에 있는지 focus_x(0=왼쪽 끝, 1=오른쪽 끝)로 답하라.
- 사진 설명에 "왼쪽부터" 같은 순서가 있으면 그 순서로 위치를 정한다. 얼굴로 사람을 알아보려 하지 말 것.
- 제목 주인공이 사진에 없거나 위치를 알 수 없으면, 제목에 사진에 없는 특정 인물 이름을 넣지 말고 focus_x는 0.5.

[캡션] 다음 형식을 정확히 따른다. 기사에 있는 사실·숫자만 쓴다. 추측 금지. ~입니다/~했는데요 체.
1) 도입 2~3문장 (첫 문장은 한눈에 무슨 일인지)
2) 빈 줄
3) "📌 소제목" 줄 + "- 요점" 3줄
4) 빈 줄
5) "📌 소제목" 줄 + "- 요점" 2~3줄
6) 빈 줄
7) 마무리 1~2문장 (앞으로 볼 점)
해시태그는 쓰지 말고 hashtags 배열로 따로 5~7개 (#없이). 기사 내용에 맞는 단어로.

반드시 JSON 한 개만 출력: {"title1": "...", "title2": "...", "focus_x": 0.5, "caption": "...", "hashtags": ["..."]}

[사진 설명] %s
[기사 제목] %s
[부제] %s
[본문]
%s
"""


PROMPT_LABEL = {"front": "서울경제신문 지면 1면 기사", "ent": "서울경제 홈페이지 많이 본 뉴스 기사",
                "cojuboo": "서울경제신문 지면 증권·부동산·코인 기사",
                "awm": "서울경제신문 지면 산업 섹션(Biz&Company·Tech&biz·Bio&biz·Life&biz) 기사",
                "daily": "서울경제신문 기사"}
COJUBOO_RULE = """
[코주부 추가 규칙] 코인·주식·부동산 정보 계정이다. 투자 권유로 읽힐 표현 금지: 매수·매도 권유, "지금 사야", "급등 예상", "추천 종목", "투자 기회" 같은 말.
기사 사실만 전하고, 특정 종목을 사라·팔라는 뉘앙스를 피한다.
"""

# ── @seoul_economic_daily(서울경제_경제용) — 12/4 연결, 사이트 직접 올리기만(자동 게시 없음) ─────────────
# 이 계정에 원래 올라가던 게시물(사람이 만든 것)에 맞춘 제목·캡션 규칙. 사실·숫자 규칙은 서울경제와 같다(검사도 같음).
# 카드: 1줄 흰색 = 눈길 끄는 말(구어체·물음표 가능), 2줄 파란색(더 큼) = 핵심 사실. "ㄷㄷ"는 가끔.
# 캡션: 이야기체 도입("~했습니다." "~는데요.") → "📌 소제목" 2~3개 → 물음·전망으로 마무리.
DAILY_TITLE_RULES = """[이미지 제목] 사진 아래 크게 들어가는 2줄. 1줄 공백 포함 14자 이내, 2줄 공백 포함 12자 이내(2줄이 더 크게 들어간다).
- 이 계정은 경제 소식을 쉽고 재미있게 전하는 서울경제 인스타그램이다. 딱딱한 신문 제목체가 아니라 눈길을 끄는 말투로 쓴다.
- 1줄(흰색)은 눈길을 끄는 한마디: 상황·반응·궁금증. 구어체·물음표 가능. 예: "현차 이대로는 안 된다?", "한미반도체 미친 자신감", "이제는 'SSG 구자욱'", "211조 재산의 99%%"
- 2줄(파란색)은 핵심 사실: 누가 무엇을 했는지, 또는 핵심 숫자. 예: "칼 빼든 정의선", "회장 또 100억 추매", "8년에 308억 ㄷㄷ", "버핏의 마지막 투자", "14개월 연속 판매 감소"
- 두 줄을 이어 읽으면 기사를 안 본 사람도 무슨 일인지 알 수 있어야 한다. 1줄만 재미있고 2줄에 핵심이 빠지면 안 된다.
- "ㄷㄷ"는 놀라운 숫자·사실일 때 2줄 끝에만 가끔 쓴다(후보 중 많아야 1개). ㅋㅋ·이모지·욕설·비하 금지.
- 이미지 제목은 [기사 제목]·[부제]의 핵심을 다듬은 것이어야 한다. 제목·부제에 없는 본문 소재를 주제로 삼지 말 것.
- 따옴표 안에는 기사에 나온 발언을 그대로 쓴다. 줄일 수는 있어도 단어를 바꿔 쓰지 말 것.
- 한자 쓰지 말 것. 기사 제목의 한자 약칭은 뜻대로 풀어 한글로: 中→중국, 美→미국, 日→일본, 北→북한, 習→시진핑, 李 대통령→이 대통령.
- 사실을 과장·왜곡하지 말 것. 말투는 가볍게 해도 내용은 기사 그대로다. 사건·사고·사망·재판 기사는 조롱·가벼운 말투 금지.
- 숫자는 기사에 쓰인 그대로만. 기사 숫자로 배수·비율·합계를 직접 계산해 새 숫자를 만들지 말 것. 숫자는 무엇의 숫자인지 드러나게.
- 숫자를 반올림·줄이면 "약"을 붙인다. 전망·목표·계획을 확정된 일처럼 쓰지 말 것.
- 기사 속 서로 다른 대상·조치를 한 문장으로 합치지 말 것.

"""
DAILY_CAPTION_RULES = """[캡션] 이 계정의 기존 게시물 형식을 따른다. 기사에 있는 사실·숫자만 쓴다. 추측 금지. ~입니다/~했는데요 체.
1) 도입: 첫 문장은 무슨 일인지 한눈에("~했습니다."), 이어서 궁금증을 잇는 1~2문장("그런데 ~는데요." 같은 말투)
2) 빈 줄
3) "📌 소제목" 줄, 빈 줄, 짧은 문단 1~3개(한 문단 1~2문장, 문단 사이 빈 줄). 숫자가 많으면 "- 항목: 숫자" 목록 2~4줄로.
4) 같은 형식의 "📌 소제목" 섹션을 2~3개
5) 빈 줄
6) 마무리 1~2문장: 앞으로 볼 점이나 물음("~될까요?", "~주목됩니다.")
소제목은 내용을 요약한 짧은 말(예: "📌 2023년부터 총 802억 원 매수", "📌 회장이 계속 사들이는 이유는?").
투자 권유(사라·팔라) 표현 금지. 사진 출처·기사 출처·해시태그는 캡션에 쓰지 말 것(따로 붙인다).
해시태그는 hashtags 배열로 따로 5~8개 (#없이). 기사 속 회사·인물·주제 단어로.

"""
_INTRO = "서울경제 공식 인스타그램에 올릴"
_DAILY_INTRO = "서울경제 경제 정보 인스타그램(@seoul_economic_daily)에 올릴"
DAILY_PROMPT = (PROMPT[:PROMPT.find("[이미지 제목]")].replace(_INTRO, _DAILY_INTRO) + DAILY_TITLE_RULES
                + PROMPT[PROMPT.find("[사진 자르기]"):PROMPT.find("[캡션]")] + DAILY_CAPTION_RULES
                + PROMPT[PROMPT.find("반드시 JSON"):])
DAILY_CITATION = os.environ.get("DAILY_CITATION", "") == "1"   # 기존 경제용 게시물엔 "📰 기자…" 출처 줄이 없다 → 기본 끔


def write_copy(art: dict, photo: Image.Image, kind: str = "front", note: str = "") -> dict:
    """AI가 가끔 항목을 빠뜨리고 답해서 한 번 더 묻는다. note = 다시 쓰게 할 때 붙이는 지적."""
    try:
        return _write_copy(art, photo, kind, note)
    except (RuntimeError, ValueError) as e:
        print(f"AI 응답 문제 → 한 번 더: {e}")
        return _write_copy(art, photo, kind, note)


def _write_copy(art: dict, photo: Image.Image, kind: str, note: str = "") -> dict:
    # 11/27 고침: 전엔 front가 아니면 모두 '연예·영화 기사'로 바뀌어 코주부도 연예 기사라고 소개됐다
    base = (DAILY_PROMPT if kind == "daily" else PROMPT).replace("서울경제신문 지면 1면 기사",
                                                                PROMPT_LABEL.get(kind, PROMPT_LABEL["front"]))
    prompt = base % (art["photo_caption"] or "(없음)", art["title"], art["sub_title"] or "(없음)", art["content"][:6000])
    if kind == "cojuboo":
        prompt += COJUBOO_RULE
    if note:
        prompt += "\n[다시 쓰기] 이전 답에 문제가 있었다. 아래를 고쳐서 처음부터 다시 써라.\n" + note + \
                  "\n숫자는 기사 본문에 있는 그대로(단위 포함)만 쓰고, 기사에서 찾을 수 없는 숫자는 빼라.\n"
    small = photo.copy()
    small.thumbnail((1200, 1200))
    buf = io.BytesIO()
    small.save(buf, "JPEG", quality=85)
    resp = bedrock.converse(
        modelId=MODEL_ID,
        messages=[{"role": "user", "content": [
            {"image": {"format": "jpeg", "source": {"bytes": buf.getvalue()}}},
            {"text": prompt}]}],
        inferenceConfig={"maxTokens": 12000})      # Sonnet 5는 답 전에 생각 토큰을 써서 넉넉히
    text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
    if "{" not in text:
        raise RuntimeError(f"AI 응답에 JSON 없음 (stop={resp.get('stopReason')})")
    g = json.loads(text[text.find("{"): text.rfind("}") + 1])
    for k in ("title1", "title2", "caption"):
        if not str(g.get(k, "")).strip():
            raise RuntimeError(f"AI 응답에 {k} 없음")
    return g


# ── 3. 이미지 ───────────────────────────────────────────────────────

def card_style(kind: str) -> str:
    """카드 모양 — 경제용(@seoul_economic_daily)만 따로, 나머지 채널은 서울경제 카드."""
    return "daily" if kind == "daily" else "seoul"


def make_image(photo: Image.Image, t1: str, t2: str, focus_x: float, date: str, style: str = "seoul") -> Image.Image:
    bad = missing_glyphs(t1 + t2) + hanja_undrawable(t1 + t2)
    if bad:                                    # 12/3 마지막 확인: 네모로 깨질 글자가 있으면 카드를 만들지 않는다(게시 안 됨)
        raise RuntimeError(f"카드 제목에 그릴 수 없는 글자({''.join(bad)}): {t1} / {t2}")
    if style == "daily":
        return _make_daily_image(photo, t1, t2, focus_x)
    s = max(W / photo.width, H / photo.height)
    if photo.width / photo.height > 2:         # 여러 명이 나란히 선 긴 사진 → 조금 더 당겨 옆 사람·경계선 제외
        s *= 1.15
    im = photo.resize((round(photo.width * s), round(photo.height * s)), Image.LANCZOS)
    x = min(max(0, round(im.width * focus_x - W / 2)), im.width - W)
    y = min(max(0, (im.height - H) // 3), im.height - H)
    im = im.crop((x, y, x + W, y + H))
    grad = Image.new("L", (1, H))
    for yy in range(H):
        t = max(0.0, (yy - H * 0.40) / (H * 0.42))
        grad.putpixel((0, yy), int(245 * min(1, t) ** 1.2))
    im = Image.composite(Image.new("RGB", (W, H), "black"), im, grad.resize((W, H)))
    d = ImageDraw.Draw(im)
    size = 104
    while size > 60 and max(title_width(d, t, ImageFont.truetype(str(FONT), size), ImageFont.truetype(str(HANJA_FONT), size))
                             for t in (t1, t2)) > SAFE_W:
        size -= 2
    f = ImageFont.truetype(str(FONT), size)
    fh = ImageFont.truetype(str(HANJA_FONT), size)               # 한자 글자만(12/1)
    y2 = H - 131 - size                        # 로고가 커져(11/26) 제목을 조금 올림
    y1 = y2 - size - int(size * 0.24)
    for txt, yy, col in ((t1, y1, "white"), (t2, y2, BLUE)):
        draw_title(d, W // 2, yy, txt, f, fh, col)
    # 제목 위 날짜는 넣지 않는다(11/26 결정 — LENS 카드와 다름)
    logo = Image.open(LOGO).convert("RGBA")
    logo = logo.resize((round(logo.width * LOGO_H / logo.height), LOGO_H), Image.LANCZOS)
    im.paste(logo, ((W - logo.width) // 2, H - 46 - LOGO_H), logo)    # 아래 가운데(기존 서울경제 게시물과 같은 자리)
    return im


# 경제용 카드(12/4) — 기존 경제용 게시물(1080×1350)을 재서 맞춤: 오른쪽 위 S 아이콘(흰 테두리, 약 66×118, x 959·y 28),
# 아래 로고 없음, 제목 1줄 흰색 약 90px·2줄 파란색 약 128px(더 큼), 2줄 글자 아래끝 y≈1226, 두 줄 글자 사이 약 37px.
DAILY_BLUE = (86, 122, 182)
DAILY_T1, DAILY_T2 = 90, 128                 # 기본 글자 크기(넓으면 줄마다 줄임)
DAILY_SAFE_W = 960
DAILY_T2_BOTTOM = 1226
DAILY_ICON_H, DAILY_ICON_XY = 112, (962, 31)
_daily_icon_cache: dict = {}


def _daily_icon() -> Image.Image:
    """서울경제 로고 PNG 왼쪽의 S 아이콘만 잘라 흰 테두리를 두른다(기존 경제용 게시물의 S 아이콘 모양)."""
    if "v" not in _daily_icon_cache:
        from PIL import ImageFilter
        logo = Image.open(LOGO).convert("RGBA")
        icon = logo.crop((0, 0, 90, logo.height))
        icon = icon.crop(icon.getchannel("A").getbbox())
        icon = icon.resize((round(icon.width * DAILY_ICON_H / icon.height), DAILY_ICON_H), Image.LANCZOS)
        pad = 4
        canvas = Image.new("RGBA", (icon.width + pad * 2, icon.height + pad * 2), (0, 0, 0, 0))
        canvas.paste(icon, (pad, pad), icon)
        ring = canvas.getchannel("A").filter(ImageFilter.MaxFilter(2 * pad - 1))
        out = Image.new("RGBA", canvas.size, (255, 255, 255, 0))
        out.putalpha(ring)
        out.alpha_composite(canvas)
        _daily_icon_cache["v"] = out
    return _daily_icon_cache["v"]


def _make_daily_image(photo: Image.Image, t1: str, t2: str, focus_x: float) -> Image.Image:
    s = max(W / photo.width, H / photo.height)
    if photo.width / photo.height > 2:
        s *= 1.15
    im = photo.resize((round(photo.width * s), round(photo.height * s)), Image.LANCZOS)
    x = min(max(0, round(im.width * focus_x - W / 2)), im.width - W)
    y = min(max(0, (im.height - H) // 4), im.height - H)
    im = im.crop((x, y, x + W, y + H))
    grad = Image.new("L", (1, H))                # 아래쪽은 거의 검정(기존 게시물: 제목 뒤 배경이 검정)
    for yy in range(H):
        t = max(0.0, (yy - H * 0.42) / (H * 0.30))
        grad.putpixel((0, yy), int(255 * min(1, t) ** 1.3))
    im = Image.composite(Image.new("RGB", (W, H), "black"), im, grad.resize((W, H)))
    d = ImageDraw.Draw(im)

    def fit(t: str, size: int) -> int:
        while size > 56 and title_width(d, t, ImageFont.truetype(str(FONT), size),
                                        ImageFont.truetype(str(HANJA_FONT), size)) > DAILY_SAFE_W:
            size -= 2
        return size
    s1, s2 = fit(t1, DAILY_T1), fit(t2, DAILY_T2)
    f1, f2 = ImageFont.truetype(str(FONT), s1), ImageFont.truetype(str(FONT), s2)
    h1, h2 = ImageFont.truetype(str(HANJA_FONT), s1), ImageFont.truetype(str(HANJA_FONT), s2)
    base2 = DAILY_T2_BOTTOM - round(s2 * 0.10)            # 글자 아래끝 → 기준선
    base1 = base2 - round(s2 * 0.81) - 37 - round(s1 * 0.10)
    draw_title(d, W // 2, base1 - f1.getmetrics()[0], t1, f1, h1, "white")
    draw_title(d, W // 2, base2 - f2.getmetrics()[0], t2, f2, h2, DAILY_BLUE)
    icon = _daily_icon()
    im.paste(icon, DAILY_ICON_XY, icon)
    return im


# ── 4. 게시 ─────────────────────────────────────────────────────────

def wait_ready(container_id: str, token: str, tries: int = 30) -> None:
    for _ in range(tries):
        st = http_json(f"{GRAPH}/{container_id}?fields=status_code&access_token={token}")
        if st.get("status_code") == "FINISHED":
            return
        if st.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"컨테이너 {container_id} 상태 {st}")
        time.sleep(4)
    raise RuntimeError(f"컨테이너 {container_id} 준비 시간 초과")


def publish_single(jpeg: bytes, key: str, caption: str, token: str, ig_user_id: str = IG_USER_ID) -> str:
    s3.put_object(Bucket=S3_BUCKET, Key=key, Body=jpeg, ContentType="image/jpeg")
    url = f"https://{S3_BUCKET}.s3.us-east-1.amazonaws.com/{urllib.parse.quote(key)}"
    c = http_json(f"{GRAPH}/{ig_user_id}/media", {"image_url": url, "caption": caption, "access_token": token})
    wait_ready(c["id"], token)
    media = http_json(f"{GRAPH}/{ig_user_id}/media_publish", {"creation_id": c["id"], "access_token": token})
    return http_json(f"{GRAPH}/{media['id']}?fields=permalink&access_token={token}").get("permalink", media["id"])


# ── 진입점 ───────────────────────────────────────────────────────────

def build_post(art: dict, date: str, kind: str = "front") -> tuple[bytes, str, dict]:
    """기사 1건 → (JPEG, 캡션, AI 결과)."""
    photo = Image.open(io.BytesIO(http_bytes(art["photo_url"]))).convert("RGB")
    g = write_copy(art, photo, kind)
    probs = copy_problems(g, art, kind)                  # 숫자 대조(+코주부 투자 권유) — 걸리면 지적을 붙여 1회 다시 쓰기
    probs += title_problems(g, art)                      # 제목이 읽히는지(12/1) — 첫 답에만 보고, 다시 쓴 뒤엔 숫자 검사만 막는다
    left = hanja_after_table(g.get("title1", "") + g.get("title2", ""))
    if left:                                             # 12/1: 표로도 못 바꾼 한자 — 첫 답에서만 한글로 다시 쓰게(남으면 대체 글꼴로 그림)
        probs.append(f"카드 제목에 한자({''.join(sorted(set(left)))}) — 뜻대로 풀어 한글로 쓸 것")
    if probs:
        print(f"글 검사 걸림 → 다시 쓰기: {probs}")
        g = write_copy(art, photo, kind, note="\n".join("- " + p for p in probs))
        probs = copy_problems(g, art, kind)
        if probs:
            print(f"글 검사 다시 걸림 → 이 기사 실패: {probs}")
            raise CopyCheckError("; ".join(probs))
    g["title1"], g["title2"] = fit_hanja(g["title1"].strip()), fit_hanja(g["title2"].strip())
    g["title1"], g["title2"] = check_quotes(g["title1"], art), check_quotes(g["title2"], art)
    # 따옴표가 두 줄에 걸친 경우("…시총 / 영업익…")도 이어서 검사(11/27)
    g["title1"], g["title2"] = (check_quotes(g["title1"] + "\n" + g["title2"], art).split("\n", 1) + [""])[:2]
    fx =min(1.0, max(0.0, float(g.get("focus_x", 0.5))))
    buf = io.BytesIO()
    make_image(photo, g["title1"].strip(), g["title2"].strip(), fx, date, card_style(kind)).save(buf, "JPEG", quality=92)
    caption = assemble_caption(g["caption"], photo_credit(art["photo_caption"]), kind, g.get("hashtags", []),
                               citation(art))
    g["focus_x"] = fx
    return buf.getvalue(), caption, g


def assemble_caption(body: str, credit: str, kind: str, hashtags: list, cite: str = "",
                     always_cite: bool = False) -> str:
    """캡션 본문 + 사진 출처 + 기사 출처(인용 형식 citation(), 없으면 "원문: 서울경제신문") + 해시태그.
    코주부 면책 문구("※ 본 게시물은 투자 권유가 아닙니다.")는 12/1 요청으로 뺐다(자동·수동 모두).
    경제용(kind "daily", 12/4)은 기존 게시물처럼 "사진=…" 다음 바로 해시태그 — 기사 출처 줄은 DAILY_CITATION=1일 때만.
    always_cite(다른 매체 기사 직접 입력, 12/4)면 경제용에도 출처 줄을 넣는다."""
    tags = " ".join("#" + str(h).lstrip("#").replace(" ", "") for h in hashtags or [])
    if kind == "daily":
        tail = "\n".join(x for x in (credit, cite if (DAILY_CITATION or always_cite) else "") if x)
        return (body.strip() + ("\n\n" + tail if tail else "") + "\n\n" + tags)[:2200]
    return (body.strip() + "\n\n" + (credit + "\n" if credit else "") + (cite or "원문: 서울경제신문") + "\n\n"
            + tags)[:2200]


# ── 직접 올리기: 카드 후보 3개(11/30) ────────────────────────────────
# 사람이 후보 3개 중 하나를 고른 뒤 올린다. 후보 = 제목 2줄이 서로 다른 카드. 기사에 쓸 만한 사진이 여러 장이면
# 후보마다 다른 사진(최대 3장, 모자라면 앞에서부터 돌려 씀), 1장뿐이면 같은 사진에 제목만 다르다. 캡션은 하나.
# AI 호출은 제목 후보 4개(1개는 예비)와 캡션을 따로 '동시에' 2번(둘 다 사진 첨부)(12/4 — 한꺼번에 쓰던
# 때는 28~95초). 다시 쓰기는 첫 답이 빨리 왔을 때만, 검사에 걸린 쪽(제목 또는 캡션)만.

N_CANDIDATES = 3               # 화면에 보여 줄 후보 수
N_ASK = 4                      # AI에게는 1개 더(예비) 받아, 검사에 1개 걸려도 다시 쓰기 없이 3개를 채운다
PICK_RETRY_BUDGET = 15         # 첫 AI 답이 이 초 안에 왔을 때만 다시 쓰기
PREVIEW_PREFIX = "instagram/preview"   # 비공개(media/ 밖) — 고르기 전 카드·캡션 보관

_TITLE_RULES = PROMPT[PROMPT.find("[이미지 제목]"):PROMPT.find("[사진 자르기]")]
_CROP_RULES = PROMPT[PROMPT.find("[사진 자르기]"):PROMPT.find("[캡션]")]
_CAPTION_RULES = PROMPT[PROMPT.find("[캡션]"):PROMPT.find("반드시 JSON")]
_PICK_HEAD = ("아래는 서울경제신문 지면 1면 기사와, 게시물에 쓸 기사 사진(첨부, 첨부 순서대로 사진 1·2·3)·사진 설명이다.\n"
              "서울경제 공식 인스타그램에 올릴 '사진 1장 + 본문형 캡션' 게시물의 ")
PICK_TITLE_PROMPT = (
    _PICK_HEAD + "[이미지 제목] 후보 4개를 만들어라. 사람이 후보 중 하나를 골라 올린다. 캡션은 따로 쓰니 쓰지 말 것.\n"
    "- 네 후보는 서로 다른 각도로 쓴다(예: 주체·상황 중심 / 핵심 숫자 중심 / 발언·결과 중심 / 배경·의미 중심)."
    " 같은 문장을 조금만 바꾼 후보는 금지. 네 후보 모두 아래 규칙을 똑같이 지킨다.\n"
    "- 후보 k는 [사진 배정]에 적힌 사진 위에 올라간다. 각 후보의 focus_x는 그 후보 사진 기준으로 답한다.\n\n"
    + _TITLE_RULES + _CROP_RULES
    + '반드시 JSON 한 개만 출력: {"candidates": [{"title1": "...", "title2": "...", "focus_x": 0.5},'
      ' {"title1": "...", "title2": "...", "focus_x": 0.5}, {"title1": "...", "title2": "...", "focus_x": 0.5},'
      ' {"title1": "...", "title2": "...", "focus_x": 0.5}]}\n\n'
    "[사진 설명]\n%s\n[사진 배정] %s\n[기사 제목] %s\n[부제] %s\n[본문]\n%s\n")
PICK_CAPTION_PROMPT = (
    "아래는 서울경제신문 지면 1면 기사와, 게시물에 쓸 기사 사진(첨부)·사진 설명이다.\n"
    "서울경제 공식 인스타그램에 올릴 '사진 1장 + 본문형 캡션' 게시물의 캡션 1개를 만들어라."
    " 이미지 제목은 따로 쓰니 쓰지 말 것.\n\n"
    + _CAPTION_RULES
    + '반드시 JSON 한 개만 출력: {"caption": "...", "hashtags": ["..."]}\n\n'
    "[사진 설명]\n%s\n[기사 제목] %s\n[부제] %s\n[본문]\n%s\n")
DAILY_PICK_TITLE_PROMPT = PICK_TITLE_PROMPT.replace(_TITLE_RULES, DAILY_TITLE_RULES).replace(_INTRO, _DAILY_INTRO)
DAILY_PICK_CAPTION_PROMPT = PICK_CAPTION_PROMPT.replace(_CAPTION_RULES, DAILY_CAPTION_RULES).replace(_INTRO, _DAILY_INTRO)


def usable_photos(art: dict, limit: int = N_CANDIDATES) -> list[dict]:
    """카드로 쓸 만한 사진(가로 MIN_PHOTO_W 이상, 그래픽·표 아님) 최대 limit장. 하나도 없으면 대표 사진 1장(기존 직접 올리기와 같게)."""
    ps = [p for p in art.get("photos") or []
          if (not p.get("w") or p["w"] >= MIN_PHOTO_W) and not GRAPHIC_RE.search(p.get("caption") or "")]
    if not ps and art.get("photo_url"):
        ps = [{"url": art["photo_url"], "w": art.get("photo_w", 0), "caption": art.get("photo_caption", "")}]
    return ps[:limit]


def photo_for(k: int, n_photos: int) -> int:
    """후보 k(0부터)가 쓰는 사진 번호(0부터) — 모자라면 앞에서부터 돌려 씀."""
    return k % n_photos


def _ask_card_json(content: list) -> dict:
    resp = bedrock.converse(modelId=MODEL_ID, messages=[{"role": "user", "content": content}],
                            inferenceConfig={"maxTokens": 12000})      # Sonnet 5는 답 전에 생각 토큰을 써서 넉넉히
    text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
    if "{" not in text:
        raise RuntimeError(f"AI 응답에 JSON 없음 (stop={resp.get('stopReason')})")
    return json.loads(text[text.find("{"): text.rfind("}") + 1])


def _pick_prompt(art: dict, kind: str, title: bool) -> str:
    label = art.get("prompt_label") or PROMPT_LABEL.get(kind, PROMPT_LABEL["front"])   # 직접 입력은 "○○일보 기사"(12/4)
    if title:
        base = DAILY_PICK_TITLE_PROMPT if kind == "daily" else PICK_TITLE_PROMPT
    else:
        base = DAILY_PICK_CAPTION_PROMPT if kind == "daily" else PICK_CAPTION_PROMPT
    return base.replace("서울경제신문 지면 1면 기사", label)


def _photo_caps(photos: list[dict]) -> str:
    return "\n".join(f"사진 {i}: {p.get('caption') or '(없음)'}" for i, p in enumerate(photos, 1))


def _photo_blocks(photos: list[dict]) -> list[dict]:
    out = []
    for p in photos:
        small = p["img"].copy()
        small.thumbnail((1000, 1000))
        buf = io.BytesIO()
        small.save(buf, "JPEG", quality=82)
        out.append({"image": {"format": "jpeg", "source": {"bytes": buf.getvalue()}}})
    return out


def _write_titles(art: dict, photos: list[dict], kind: str, note: str = "") -> dict:
    """제목 후보 4개(+focus_x) — 후보마다 사진이 정해져 있어 사진을 첨부한다."""
    assign = ", ".join(f"후보 {k + 1}=사진 {photo_for(k, len(photos)) + 1}" for k in range(N_ASK))
    prompt = _pick_prompt(art, kind, True) % (_photo_caps(photos), assign, art["title"], art["sub_title"] or "(없음)",
                                              art["content"][:6000])
    if kind == "cojuboo":
        prompt += COJUBOO_RULE
    if note:
        prompt += ("\n[다시 쓰기] 이전 답의 일부 후보에 문제가 있었다. 아래 문제를 피해서 후보 4개를 처음부터 다시 써라.\n"
                   + note + "\n숫자는 기사 본문에 있는 그대로(단위 포함)만 쓰고, 기사에서 찾을 수 없는 숫자는 빼라.\n")
    g = _ask_card_json(_photo_blocks(photos) + [{"text": prompt}])
    if not isinstance(g.get("candidates"), list) or not g["candidates"]:
        raise RuntimeError("AI 응답에 후보 없음")
    return {"candidates": g["candidates"]}


def _write_caption(art: dict, photos: list[dict], kind: str, note: str = "") -> dict:
    """캡션 본문+해시태그. 사진도 첨부한다 — 글만 주면 기사 속 인물 이름을 AI가 아는 다른 이름으로 바꿔 쓰는 일이
    있었다(12/4 실측: 사진 없이 4번 중 4번 틀림, 사진 첨부 3번 모두 맞음. 속도 차이 거의 없음)."""
    prompt = _pick_prompt(art, kind, False) % (_photo_caps(photos), art["title"], art["sub_title"] or "(없음)",
                                               art["content"][:6000])
    if kind == "cojuboo":
        prompt += COJUBOO_RULE
    if note:
        prompt += ("\n[다시 쓰기] 이전 캡션에 문제가 있었다. 아래 문제를 피해서 캡션을 처음부터 다시 써라.\n"
                   + note + "\n숫자는 기사 본문에 있는 그대로(단위 포함)만 쓰고, 기사에서 찾을 수 없는 숫자는 빼라.\n")
    g = _ask_card_json(_photo_blocks(photos) + [{"text": prompt}])
    if not str(g.get("caption", "")).strip():
        raise RuntimeError("AI 응답에 캡션 없음")
    return {"caption": g["caption"], "hashtags": g.get("hashtags", [])}


def _once_more(fn, *args):
    try:
        return fn(*args)
    except (RuntimeError, ValueError) as e:                 # 항목 빠뜨림·JSON 깨짐 — 한 번 더
        print(f"AI 후보 응답 문제 → 한 번 더: {e}")
        return fn(*args)


def write_candidates(art: dict, photos: list[dict], kind: str, title_note: str = "", caption_note: str = "",
                     titles: bool = True, caption: bool = True) -> dict:
    """제목 후보·캡션을 따로 동시에 묻고 합친다 → {"candidates", "caption", "hashtags"}(요청한 쪽만)."""
    jobs = ([(_write_titles, title_note)] if titles else []) + ([(_write_caption, caption_note)] if caption else [])
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=max(1, len(jobs))) as ex:
        futs = [ex.submit(_once_more, fn, art, photos, kind, note) for fn, note in jobs]
        g: dict = {}
        for f in futs:
            g.update(f.result())
    return g


def screen_candidates(g: dict, art: dict, kind: str, n_photos: int,
                      flagged: list[dict] | None = None) -> tuple[list[dict], list[str]]:
    """후보 제목마다 숫자·투자 권유·한자·따옴표 검사 → (통과한 후보, 문제 목록). 후보엔 사진 번호(photo)를 붙인다.
    flagged를 주면 숫자·표현 검사에만 걸린 후보를 warnings와 함께 거기에 담는다(12/1 — 사이트는 사람이 보고 고치므로
    버리지 않고 경고로 보여 준다. 통과한 후보가 우선)."""
    good, probs = [], []
    for k, c in enumerate(g.get("candidates", [])[:N_ASK]):
        if len(good) >= N_CANDIDATES:                      # 앞에서부터 통과한 3개만(4번째는 예비)
            break
        t1, t2 = str(c.get("title1", "")).strip(), str(c.get("title2", "")).strip()
        if not t1 or not t2:
            probs.append(f"후보 {k + 1}: 제목 빠짐")
            continue
        p = copy_problems({"title1": t1, "title2": t2, "caption": ""}, art, kind)
        if p:
            probs += [f"후보 {k + 1}({t1} / {t2}): {x}" for x in p]
            if flagged is None:
                continue
        try:
            t1, t2 = fit_hanja(t1), fit_hanja(t2)
        except RuntimeError as e:
            probs.append(f"후보 {k + 1}: {e}")
            continue
        t1, t2 = check_quotes(t1, art), check_quotes(t2, art)
        t1, t2 = (check_quotes(t1 + "\n" + t2, art).split("\n", 1) + [""])[:2]
        fx = min(1.0, max(0.0, float(c.get("focus_x", 0.5) or 0.5)))
        cand = {"title1": t1.strip(), "title2": t2.strip(), "focus_x": fx, "photo": photo_for(k, n_photos)}
        if p:
            flagged.append({**cand, "warnings": [x for x in p if not x.startswith("카드 제목에 그릴 수 없는 한자")]})
        else:
            good.append(cand)
    return good, probs


def _merge(good: list[dict], more: list[dict]) -> list[dict]:
    seen = {(c["title1"], c["title2"]) for c in good}
    for c in more:
        if len(good) >= N_CANDIDATES:
            break
        if (c["title1"], c["title2"]) not in seen:
            good.append(c)
            seen.add((c["title1"], c["title2"]))
    return good


def _jpeg(im: Image.Image, quality: int, size: tuple[int, int] | None = None) -> bytes:
    if size:
        im = im.resize(size, Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality)
    return buf.getvalue()


def prepare_cards(art: dict, kind: str, date: str) -> dict:
    """기사 1건 → 카드 후보(최대 3, 최소 1) + 캡션. 게시·S3 저장은 하지 않는다(호출한 쪽이 함)."""
    t0 = time.time()
    metas = usable_photos(art)
    if not metas:
        raise UserError("사진이 없는 기사라 카드를 만들 수 없어요.")
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=len(metas)) as ex:
        raws = list(ex.map(lambda m: _try_bytes(m["url"]), metas))
    photos = [{**m, "img": Image.open(io.BytesIO(b)).convert("RGB")} for m, b in zip(metas, raws) if b]
    if not photos:
        raise UserError("기사 사진을 내려받지 못했어요. 잠시 뒤 다시 시도해 주세요.")
    # 숫자 대조 원문엔 모든 사진 설명을 넣는다(후보마다 다른 사진 설명을 근거로 쓸 수 있음)
    src = {**art, "photo_caption": "\n".join(p.get("caption") or "" for p in photos)}
    g = write_candidates(art, photos, kind)
    t_first = time.time() - t0
    flagged: list[dict] = []                                # 숫자·표현 검사에 걸린 후보 — 모자라면 경고와 함께 보여 줌(12/1)
    good, probs = screen_candidates(g, src, kind, len(photos), flagged)
    cap_probs = copy_problems({"caption": g["caption"]}, src, kind)
    body, tags = g["caption"], g.get("hashtags", [])
    retried = False
    need_titles, need_caption = len(good) < N_CANDIDATES, bool(cap_probs)
    if (need_titles or need_caption) and t_first < PICK_RETRY_BUDGET:
        retried = True                                      # 걸린 쪽(제목 후보 / 캡션)만 다시 쓴다
        t_note = "\n".join("- " + p for p in probs) or "- 후보 4개를 모두 채워라."
        c_note = "\n".join("- " + x for x in cap_probs)
        print(f"후보 검사 걸림 → 다시 쓰기(제목 {need_titles}, 캡션 {need_caption}): {probs + cap_probs}")
        g2 = write_candidates(art, photos, kind, title_note=t_note, caption_note=c_note,
                              titles=need_titles, caption=need_caption)
        if need_titles and g2.get("candidates"):
            good2, probs2 = screen_candidates(g2, src, kind, len(photos), flagged)
            good = _merge(good, good2)
        if need_caption and str(g2.get("caption", "")).strip():
            cap2 = copy_problems({"caption": g2["caption"]}, src, kind)
            if not cap2:
                body, tags, cap_probs = g2["caption"], g2.get("hashtags", []), []
    # 12/1: 사이트는 숫자·표현 검사에 걸려도 실패하지 않고 경고로 — 사람이 캡션·제목을 보고 고쳐 올린다
    warnings = [f"캡션: {x}" for x in cap_probs]
    if len(good) < N_CANDIDATES:
        good = _merge(good, flagged)
    if not good:
        raise CopyCheckError("제목 후보가 모두 검사에 걸렸어요")
    cands = []
    for n, c in enumerate(good, 1):
        p = photos[c["photo"] % len(photos)]
        im = make_image(p["img"], c["title1"], c["title2"], c["focus_x"], date, card_style(kind))
        if art.get("external"):                             # 다른 매체 직접 입력(12/4): 입력한 사진 출처·원문 출처
            credit, cite = art["credit_line"], ext_citation(art)
        else:
            credit, cite = photo_credit(p.get("caption") or ""), citation(art)
        cands.append({**c, "n": n, "photo": c["photo"] + 1, "photo_url": p["url"], "jpeg": _jpeg(im, 92),
                      "preview": _jpeg(im, 80, (540, 675)),
                      "caption": assemble_caption(body, credit, kind, tags, cite,
                                                  always_cite=bool(art.get("external")))})
    print(f"카드 후보 {len(cands)}개(사진 {len(photos)}장, 다시 쓰기 {'함' if retried else '안 함'}, 경고 {warnings}) "
          f"{time.time() - t0:.1f}초")
    return {"candidates": cands, "n_photos": len(photos), "retried": retried, "seconds": round(time.time() - t0, 1),
            "warnings": warnings}


def photo_bytes(url: str) -> bytes:
    """사진 내려받기 — "s3://버킷/키"(직접 입력으로 올린 사진, 비공개 보관)면 S3에서, 아니면 웹에서."""
    if url.startswith("s3://"):
        bucket, key = url[5:].split("/", 1)
        return s3.get_object(Bucket=bucket, Key=key)["Body"].read()
    return http_bytes(url)


def _try_bytes(url: str) -> bytes | None:
    try:
        return photo_bytes(url)
    except Exception as e:  # noqa: BLE001
        print(f"사진 내려받기 실패 {url}: {e}")
        return None


LAST_JPEG: bytes | None = None
FRONT_HOURS = {6, 7, 8, 12, 14}             # 1면 — EventBridge 입력 {"kind": "front"}가 없을 때 시각으로 판단
ENT_HOURS = {10, 16, 19, 21}                # 연예 칸(12/1부터 홈페이지 많이 본 뉴스)
# 코주부(09·11·13·15·17시)는 EventBridge 입력 {"kind": "cojuboo"}로만 부른다(시각 판단 없음).
COJUBOO_IG_ID = os.environ.get("COJUBOO_IG_ID", "17841446436396009")   # @co.ju.boo — 같은 시스템 사용자 토큰
MAX_COJUBOO_PER_DAY = int(os.environ.get("MAX_COJUBOO_PER_DAY", "10"))   # 11/30: 주식 4·부동산 3·코인 3
MAX_AWM_PER_DAY = int(os.environ.get("MAX_AWM_PER_DAY", "10"))   # 12/1: 5→10 (차장님 요청)
AWM_START = os.environ.get("AWM_START", "2026-12-01")                 # 어썸머니 자동 게시 시작일(11/30 결정, 평일만은 cron MON-FRI)
COJUBOO_START = os.environ.get("COJUBOO_START", "2026-11-30")         # 이 날짜 전엔 게시 안 함(11/27 결정: 다음 주 월요일 시작). 평일만은 EventBridge cron(MON-FRI)이 맡는다.


def auto_post(event: dict) -> dict:
    """EventBridge 자동 게시(1면·연예·코주부·어썸머니) — 한 번에 1건."""
    now = datetime.fromisoformat(event["now"]).replace(tzinfo=KST) if event.get("now") else datetime.now(KST)  # now는 시험용
    date = event.get("date") or now.strftime("%Y-%m-%d")
    kind = event.get("kind") or ("ent" if now.hour in ENT_HOURS else "front")
    dry_run = bool(event.get("dry_run"))
    if kind == "cojuboo" and date < COJUBOO_START and not dry_run:
        print(f"코주부는 {COJUBOO_START}부터 — {date} 건너뜀")
        return {"date": date, "kind": kind, "skipped": "before start"}
    if kind == "awm" and date < AWM_START and not dry_run:
        print(f"어썸머니는 {AWM_START}부터 — {date} 건너뜀")
        return {"date": date, "kind": kind, "skipped": "before start"}
    limit = {"front": MAX_PER_DAY, "ent": MAX_ENT_PER_DAY, "cojuboo": MAX_COJUBOO_PER_DAY, "awm": MAX_AWM_PER_DAY}[kind]
    key = {"front": date, "ent": f"{date}_ent", "cojuboo": f"{date}_cojuboo", "awm": f"{date}_awm"}[kind]   # 기록 키
    ig_user_id = {"cojuboo": COJUBOO_IG_ID, "awm": AWESOME_IG_ID}.get(kind, IG_USER_ID)

    state = load_state()
    done = state.get(key, [])
    if len(done) >= limit and not dry_run:
        print(f"{key} 이미 {len(done)}건 게시 — 오늘 몫 끝")
        return {"date": date, "kind": kind, "skipped": "daily limit"}

    failed = state.get(f"{key}_failed", [])
    # 세 계정(서울경제·코주부·어썸머니) 어디든 한 번 올린 기사는 다시 올리지 않는다(12/1 — 11/30 현대차그룹 기사가
    # 어썸머니 13시·코주부 17:30에 겹쳐 나감. 예전엔 계정별로만 봤다). 수동 게시 기록도 포함.
    posted_ids = {d["id"] for k, v in state.items() if not k.endswith("_failed") for d in v}
    skip_ids = posted_ids | set(failed)                       # 실패한 기사는 다음 시간대에 건너뜀
    if kind == "front":
        todo = [a for a in front_page(date) if a["id"] not in skip_ids]
        art = todo[0] if todo else None
    elif kind == "cojuboo":
        art = pick_cojuboo([a for a in cojuboo_candidates(date) if a["id"] not in skip_ids],
                           [d.get("group", "") for d in done], event.get("topic"))
    elif kind == "awm":
        art = pick_awm([a for a in awm_candidates(date) if a["id"] not in skip_ids],
                       [d.get("group", "") for d in done], [d.get("title", "") for d in done])
    else:
        # 12/1: 연예 대신 홈페이지 '많이 본 뉴스' 순위(기록 키 {date}_ent·규칙 그대로)
        queue = popular_queue()
        art = pick_popular(queue, articles_by_keys({x["key"] for x in queue}, now), skip_ids)
    if not art:
        print(f"{key} 올릴 기사 없음 (게시 {len(done)}건)")      # 1면 4건뿐인 날의 14시·일요일·휴간일, 연예 후보 없음
        return {"date": date, "kind": kind, "skipped": "no article"}

    try:
        jpeg, caption, g = build_post(art, date, kind)
        print(f"[{kind}] [{art['title']}] 제목: {g['title1']} / {g['title2']} focus_x={g['focus_x']}\n{caption}")
        if dry_run:
            global LAST_JPEG
            LAST_JPEG = jpeg                                  # 로컬 시험용(Lambda 응답엔 바이트를 넣지 않음)
            return {"date": date, "kind": kind, "dry_run": True, "article": art["title"], "group": art.get("group"),
                    "id": art["id"], "title": [g["title1"], g["title2"]], "caption": caption}
        sub = {"cojuboo": f"cojuboo/{date}", "awm": f"awm/{date}"}.get(kind, date)
        link = publish_single(jpeg, f"{S3_PREFIX}/{sub}/{art['id']}.jpg", caption, get_token(), ig_user_id)
        row = {"id": art["id"], "title": art["title"], "link": link, "at": now.strftime("%H:%M")}
        if kind in ("cojuboo", "awm", "ent"):
            row["group"] = art.get("group", "")               # ent = '홈 2위'처럼 출처·순위
        state = update_state(add_row(key, row))           # 최신 기록에 내 줄만 더함(12/1 — 전체 덮어쓰기 사고)
        print(f"게시 완료 {key} ({len(state.get(key, []))}/{limit}) {link}")
        return {"date": date, "kind": kind, "link": link}
    except Exception as e:  # noqa: BLE001
        if not dry_run:
            update_state(add_failed(key, art["id"]))
        print(f"게시 실패 {key} {art['title']}: {type(e).__name__}: {e}")
        raise


# ── 직접 올리기(기사 링크 → 바로 게시) ─────────────────────────────

class UserError(Exception):
    """화면에 그대로 보여 줄 쉬운 말 오류."""


def article_key(url: str) -> str:
    """sedaily.com/article/20118961, m.sedaily.com/article/…, signal.sedaily.com/article/… → '20118961'."""
    m = re.search(r"sedaily\.com/(?:[\w-]+/)*article/(\d+)", url or "", re.I)
    if not m:
        raise UserError("서울경제 기사 링크가 아니에요. sedaily.com/article/… 주소를 붙여 넣어 주세요.")
    return m.group(1)


def find_in_xml(key: str, days: int = 4) -> dict | None:
    """최근 days일 daily-xml에서 공개 기사 번호(key)로 찾는다."""
    today = datetime.now(KST)
    for i in range(days):
        root = _xml_root((today - timedelta(days=i)).strftime("%Y%m%d"))
        if root is None:
            continue
        for it in root:
            if (it.findtext("key") or "").strip() == key:
                return _article(it)
    return None


def article_from_page(key: str) -> dict:
    """XML에 없을 때(오래된 기사 등) 기사 페이지를 직접 읽는다 — 제목·부제·본문·대표 사진·사진 설명."""
    try:
        page = http_bytes(f"https://www.sedaily.com/article/{key}").decode("utf-8", "ignore")
    except Exception as e:  # noqa: BLE001
        raise UserError("기사 페이지를 열 수 없어요. 링크가 맞는지 확인해 주세요.") from e
    meta = lambda p: (re.search(r'<meta[^>]+property="%s"[^>]+content="([^"]*)"' % p, page) or [None, ""])[1]  # noqa: E731
    title = html.unescape(meta("og:title")).strip()
    if not title:
        raise UserError("기사를 찾지 못했어요. 링크가 맞는지 확인해 주세요.")
    sub = re.search(r'class="article-subtitle[^"]*"[^>]*>(.*?)</div>', page, re.S)
    body = page[page.find('class="article-content"'):page.find('class="reporter-article"')]
    body = re.sub(r"<figcaption.*?</figcaption>", "", body, flags=re.S)
    cap = re.search(r"<figcaption[^>]*>(.*?)</figcaption>", page, re.S)
    section = meta("article:section")
    return {
        "id": f"web-{key}", "key": key, "title": title,
        "sub_title": strip_html(sub.group(1)) if sub else "",
        "content": strip_html(body)[:8000],
        "categories": [f"연예,{section}" if re.search("연예|영화|방송|스타", section) else section],
        "url": f"https://www.sedaily.com/article/{key}",
        "photo_url": meta("og:image") or None, "photo_w": 0,
        "photo_caption": strip_html(cap.group(1)) if cap else "",
        "photos": ([{"url": meta("og:image"), "w": 0, "caption": strip_html(cap.group(1)) if cap else ""}]
                   if meta("og:image") else []),                  # 페이지 경로는 대표 사진 1장만
        "at": "",
        "authors": _authors([html.unescape(a) for a in
                             re.findall(r'<meta[^>]+property="article:author"[^>]+content="([^"]*)"', page)]),
        "pub_date": meta("article:published_time")[:10],
    }


# ── 다른 매체 기사 직접 입력(12/4) ──────────────────────────────────
# 크롤링 없이 사람이 제목·본문을 붙여 넣고 사진을 직접 올린다(다른 매체 사진을 그대로 쓰지 않도록 — 운영 담당 확인).
# 사진은 화면에서 긴 변 2048px 이하 JPEG로 줄여 base64로 보낸다(Function URL 요청 6MB 한도 안). 서버는 다시 검사해
# 비공개 미리보기 폴더에 JPEG로 보관하고(s3://…), 비동기 작업(이벤트 256KB 한도)엔 경로만 넘긴다.
# 캡션 끝: "사진=○○"(입력한 사진 출처) + "📰 출처: 언론사 「제목」 링크" — 네 계정 모두(경제용 포함).
EXT_BODY_MAX = 20000          # 붙여 넣은 본문 최대 글자
EXT_BODY_MIN = 50
# 12/4 2차: 휴대폰에선 칸 7개가 번거로워 "기사 페이지 전체 붙여넣기" 1칸 + 사진만 받는다. 제목·본문·언론사·기자·사진 출처·링크는
# 비동기 작업 안에서 AI가 조각 번호로 고르고(요청 안에서 하면 시간 초과), 제목·본문은 원래 글을 잘라 쓰며(글자 그대로),
# 답이 이상하면 AI가 옮겨 쓴 글 중 붙여 넣은 글에 있는 것만 쓴다(느린 길). 짧은 값도 글에 있을 때만 남긴다.
# 붙여 넣은 글은 접수 때 비공개 폴더에 보관하고 비동기 이벤트엔 pid만 넘긴다(256KB 한도와 무관). 요청 크기: 3만 자 ≈ 90KB.
EXT_PASTE_MAX = 30000         # 붙여 넣은 기사 페이지 최대 글자(광고·메뉴 포함)
EXT_PASTE_MIN = 80
EXT_PHOTO_MAX_B64 = 5_500_000  # base64 글자 수(디코딩 약 4MB) — 6MB 요청 한도 안
EXT_SRC_SUFFIX = ".src.json"


def _ext_text(v, name: str, limit: int, required: bool = True) -> str:
    s = re.sub(r"[ \t]+", " ", str(v or "").replace("\r\n", "\n").replace("\r", "\n")).strip()
    if required and not s:
        raise UserError(f"{name}을(를) 입력해 주세요.")
    if len(s) > limit:
        raise UserError(f"{name}은(는) {limit:,}자까지예요.")
    return s


def ext_id(title: str, outlet: str) -> str:
    """직접 입력 기사 번호 — 같은 언론사·같은 제목이면 같은 번호(띄어쓰기·문장부호 무시) → 세 계정 중복 막기에 쓴다."""
    norm = lambda s: re.sub(r"[\s\"'“”‘’.,…·!?~\[\]()<>「」『』]", "", s or "").lower()  # noqa: E731
    return "ext_" + hashlib.sha1(f"{norm(title)}|{norm(outlet)}".encode()).hexdigest()[:16]


def ext_fields(m: dict) -> dict:
    """화면 입력값 검사·정리 → 보관용 dict(사진 제외)."""
    if not isinstance(m, dict):
        raise UserError("입력값을 다시 확인해 주세요.")
    f = {"title": _ext_text(m.get("title"), "기사 제목", 200),
         "sub_title": _ext_text(m.get("sub_title"), "부제", 300, False),
         "content": _ext_text(m.get("content"), "기사 본문", EXT_BODY_MAX),
         "outlet": _ext_text(m.get("outlet"), "언론사 이름", 40),
         "photo_credit": _ext_text(m.get("photo_credit"), "사진 출처", 60),
         "reporter": _ext_text(m.get("reporter"), "기자 이름", 60, False),
         "link": _ext_text(m.get("link"), "원문 링크", 500, False)}
    f["content"] = re.sub(r"\n{3,}", "\n\n", f["content"])
    if len(f["content"]) < EXT_BODY_MIN:
        raise UserError(f"기사 본문이 너무 짧아요({EXT_BODY_MIN}자 이상 붙여 넣어 주세요).")
    if f["link"] and not re.fullmatch(r"https?://\S+", f["link"]):
        raise UserError("원문 링크는 http:// 또는 https://로 시작하는 주소로 넣어 주세요.")
    return f


def ext_paste(m: dict) -> str:
    """화면의 "기사 페이지 전체 붙여넣기" 값 검사 → 정리한 글(줄바꿈 유지)."""
    s = _ext_text(m.get("paste"), "기사 페이지 내용", EXT_PASTE_MAX)
    s = re.sub(r"\n[ \n]*\n", "\n\n", s)
    if len(s) < EXT_PASTE_MIN:
        raise UserError("붙여 넣은 글이 너무 짧아요. 기사 페이지를 제목부터 본문 끝까지 통째로 복사해 주세요.")
    return s


_FIELD_RULES = """- outlet: 언론사 이름(예: "ⓒ 테스트일보" 저작권 줄, 제호·로고 글자에서) — 글에 적힌 글자 그대로. 없으면 "".
- reporter: 기사를 쓴 기자(예: "홍길동 기자") — 글자 그대로. 없으면 "".
- photo_credit: 사진 설명(캡션)에 적힌 사진 출처 — 글자 그대로. 예: 캡션이 "… 홍길동 기자"로 끝나면 "홍길동 기자", "사진=연합뉴스"면 "연합뉴스". 없으면 "".
- link: 글에 기사 주소(http로 시작)가 그대로 있으면 그 주소, 없으면 "".
모르는 값은 반드시 ""로 둔다. 추측하지 마라.
"""
_JUNK_RULE = ("광고 문구, 구독·좋아요·공유 버튼, 관련 기사·많이 본 뉴스 목록, 배너, 저작권 줄(ⓒ…무단 전재…), 사진 설명(캡션),\n"
              "  기자 이름·이메일 줄, 입력·수정 시각, 메뉴·로그인 안내")
# 빠른 길: 조각 번호로만 답한다(본문을 다시 쓰지 않아 빠르고, 서버가 원래 글을 잘라 쓰므로 지어낼 수 없다).
EXTRACT_PROMPT = """아래는 사람이 다른 매체의 기사 웹페이지를 통째로 복사해 붙여 넣은 글이다. 글을 조각으로 나눠 앞에 번호(S1, S2, …)를 붙였다.
광고·메뉴·버튼·관련 기사 목록이 섞여 있다. 기사 정보를 골라 JSON으로 답하라. 본문은 다시 쓰지 말고 조각 번호로만 답한다.
- title_seg: 기사 제목 조각 번호(정수). 실제로 붙여 넣은 글은 보통 첫 조각(S1)이 기사 제목이다 — S1이 메뉴·사이트 이름 같은 게 분명하지 않으면 1로 답한다.
- title: 기사 제목 글자 그대로(조각에 제목과 다른 문장이 붙어 있으면 제목 부분만).
- body_start: 기사 본문 첫 문장의 앞 20자 정도, 글자 그대로(본문 첫 조각 앞에 광고·캡션이 붙어 있을 때 잘라 내는 데 쓴다).
- body_end: 기사 본문 마지막 문장의 끝 20자 정도, 글자 그대로.
- sub_title_segs: 부제(제목 아래 요약 문장) 조각 번호 목록. 없으면 [].
- body_segs: 기사 본문 조각 번호 — 원문 순서대로, 정수 또는 [시작, 끝] 구간(끝 포함)의 목록. 예: [[20, 35], 38, [40, 52]].
  %s 조각은 넣지 마라(구간을 나눠서라도 뺀다).
""" + _FIELD_RULES + """
반드시 JSON 한 개만 출력: {"title_seg": 0, "title": "...", "sub_title_segs": [], "body_segs": [[0, 0]], "body_start": "", "body_end": "", "outlet": "", "reporter": "", "photo_credit": "", "link": ""}

[붙여 넣은 글]
%s
"""
EXTRACT_PROMPT = EXTRACT_PROMPT.replace("%s 조각은", _JUNK_RULE.replace("%", "%%") + " 조각은", 1)
# 느린 길(빠른 길 답이 이상할 때만): 제목·본문을 글자 그대로 옮겨 쓰게 하고, 붙여 넣은 글에 있는 것만 남긴다.
EXTRACT_TEXT_PROMPT = """아래는 사람이 다른 매체의 기사 웹페이지를 통째로 복사해 붙여 넣은 글이다. 광고·메뉴·버튼·관련 기사 목록이 섞여 있다.
여기서 기사 정보만 골라 JSON으로 답하라. 모든 값은 붙여 넣은 글에 있는 글자를 그대로 복사한다(고치기·요약·번역·지어내기 금지).
- title: 기사 제목 한 줄(보통 글의 첫 줄).
- sub_title: 부제(제목 아래 요약 문장). 없으면 "".
- content: 기사 본문 문단 목록(문자열 배열, 원문 순서). %s은 빼라.
""" + _FIELD_RULES + """
반드시 JSON 한 개만 출력: {"title": "...", "sub_title": "...", "content": ["문단1", "문단2"], "outlet": "", "reporter": "", "photo_credit": "", "link": ""}

[붙여 넣은 글]
%s
"""
EXTRACT_TEXT_PROMPT = EXTRACT_TEXT_PROMPT.replace("%s은 빼라", _JUNK_RULE.replace("%", "%%") + "은 빼라", 1)
EXTRACT_MAX_TOKENS = 4000       # 빠른 길 — 번호·짧은 값만
EXTRACT_TEXT_MAX_TOKENS = 16000  # 느린 길 — 본문을 옮겨 쓰므로 넉넉히(수십 초 더 걸림)
SEG_LONG = 300                  # 이보다 긴 줄(휴대폰 복사로 줄바꿈이 사라진 글)은 문장 끝에서 나눈다
FAST_BODY_MIN = 200             # 빠른 길 본문 최소 글자 — 모자라면 느린 길로
FAST_BODY_RATIO = 0.2           # 빠른 길 본문이 기사다운 글(40자 이상 조각) 합계의 이 비율 이상이어야
_COPYRIGHT_LINE = re.compile(r"ⓒ|©|무단\s*(전재|복제)|재배포\s*금지")
_SENT_END = re.compile(r"(?:[다요까]\.|[?!])[\"”’']?")

_QUOTES = str.maketrans({"“": '"', "”": '"', "‘": "'", "’": "'", " ": " "})


def _norm_in(s: str) -> str:
    """대조용 — 공백·줄바꿈을 모두 빼고 따옴표 모양만 맞춘다."""
    return re.sub(r"\s+", "", (s or "").translate(_QUOTES))


def paste_segments(paste: str) -> list[tuple[int, str]]:
    """붙여 넣은 글 → 조각 [(원래 줄 번호, 글)] — 빈 줄은 빼고, SEG_LONG자보다 긴 줄은 문장 끝(…다. …요. …?" 등)에서 나눈다.
    프롬프트 번호 S1…은 이 목록 순서(1부터)."""
    segs = []
    for li, line in enumerate(x.strip() for x in paste.split("\n")):
        if not line:
            continue
        if len(line) <= SEG_LONG:
            segs.append((li, line))
            continue
        start = 0
        for m in _SENT_END.finditer(line):
            piece = line[start:m.end()].strip()
            if piece:
                segs.append((li, piece))
            start = m.end()
        if line[start:].strip():
            segs.append((li, line[start:].strip()))
    return segs


def _ask_json(prompt: str, max_tokens: int) -> dict:
    resp = bedrock.converse(modelId=MODEL_ID, messages=[{"role": "user", "content": [{"text": prompt}]}],
                            inferenceConfig={"maxTokens": max_tokens})
    text = "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
    if "{" not in text:
        raise RuntimeError(f"AI 응답에 JSON 없음 (stop={resp.get('stopReason')})")
    g = json.loads(text[text.find("{"): text.rfind("}") + 1])
    if not isinstance(g, dict):
        raise ValueError("AI 응답이 JSON 객체가 아님")
    return g


def _find_orig(text: str, typed: str) -> tuple[int, int] | None:
    """AI가 적은 글(typed)이 원래 글(text)의 어디인지 — 공백·따옴표 모양은 무시하고 찾아 원래 글의 (시작, 끝) 위치를 준다.
    12/4: 휴대폰 한 줄 붙여넣기에서 제목에 둥근 따옴표가 곧은 따옴표로 바뀌던 것 — 원래 글을 잘라 쓰려고."""
    want = _norm_in(typed)
    if not want:
        return None
    idx = [i for i, ch in enumerate(text) if not ch.isspace()]
    flat = "".join(text[i] for i in idx).translate(_QUOTES)
    k = flat.find(want)
    if k < 0:
        return None
    return idx[k], idx[k + len(want) - 1] + 1


def _seg_nos(v, n: int) -> list[int]:
    """조각 번호 답(정수·"S12"·[시작, 끝] 구간 섞임) → 1..n 안의 번호(순서 유지, 중복 제거). 범위 밖 번호는 버린다."""
    def num(x):
        try:
            return int(str(x).strip().lstrip("SsLl"))
        except (TypeError, ValueError):
            return None
    out = []
    for item in v if isinstance(v, list) else [v]:
        if isinstance(item, (list, tuple)) and len(item) == 2:
            a, b = num(item[0]), num(item[1])
            rng = range(a, b + 1) if a is not None and b is not None and 0 <= b - a < 2000 else []
        else:
            rng = [num(item)]
        out += [i for i in rng if i is not None and 1 <= i <= n and i not in out]
    return out


def _join_segs(segs: list[tuple[int, str]], nos: list[int]) -> str:
    """고른 조각 → 글. 같은 원래 줄에서 나온 조각은 한 문단(띄어 쓰기), 줄이 바뀌면 문단을 나눈다."""
    out, last = [], None
    for i in nos:
        li, text = segs[i - 1]
        if out and li == last:
            out[-1] += " " + text
        else:
            out.append(text)
        last = li
    return "\n\n".join(out)


def _extract_fast(segs: list[tuple[int, str]]) -> dict | None:
    """빠른 길 — 조각 번호로 제목·부제·본문을 원래 글에서 잘라 온다. 답이 이상하면 None(→ 느린 길)."""
    g = _ask_json(EXTRACT_PROMPT % "\n".join(f"S{i}: {t}" for i, (_li, t) in enumerate(segs, 1)), EXTRACT_MAX_TOKENS)
    n = len(segs)
    t = _seg_nos(g.get("title_seg"), n)[:1] or [1]           # 번호가 없거나 틀리면 첫 조각(보통 제목 — 사용자 확인)
    title = segs[t[0] - 1][1]
    if sum(1 for li, _x in segs if li == segs[t[0] - 1][0]) > 1:   # 긴 줄을 나눈 조각 — 제목에 본문이 붙어 있을 수 있음
        typed = re.sub(r"\s+", " ", str(g.get("title") or "")).strip()
        pos = _find_orig(title, typed)                        # AI가 적은 제목이 그 조각 안에 있을 때만 — 원래 글자로 잘라 쓴다
        title = title[pos[0]:pos[1]].strip() if pos else ""
    if not title or len(title) > 200:
        print(f"기사 뽑기 빠른 길 실패: 제목을 못 정함({len(title)}자)")
        return None
    subs = [i for i in _seg_nos(g.get("sub_title_segs"), n) if i != t[0]]
    sub_title = " ".join(segs[i - 1][1] for i in subs)
    body = [i for i in _seg_nos(g.get("body_segs"), n)
            if i != t[0] and i not in subs and not _COPYRIGHT_LINE.search(segs[i - 1][1])]   # 저작권 줄이 섞여 와도 뺀다
    content = _join_segs(segs, body)
    # 12/4: 휴대폰 한 줄 붙여넣기는 마침표 없는 광고 문장("…투자 비법")이 본문 첫 조각에 붙어 온다 → AI가 적은 본문 첫·끝 문장으로 다듬는다.
    # 첫·마지막 조각 안에서만 자르므로 본문 중간이 잘려 나갈 일은 없다.
    if body:                                                   # 첫·마지막 두 조각 안에서만 찾는다
        head = sum(len(segs[i - 1][1]) + 2 for i in body[:2])
        st = _find_orig(content[:head], str(g.get("body_start") or ""))
        if st and st[0] > 0:
            print(f"기사 뽑기: 본문 앞 {st[0]}자 잘라 냄({content[:st[0]][:40]!r})")
            content = content[st[0]:]
        tail = max(len(content) - sum(len(segs[i - 1][1]) + 2 for i in body[-2:]), 0)
        en = _find_orig(content[tail:], str(g.get("body_end") or ""))
        if en and tail + en[1] < len(content):
            cut = tail + en[1]
            print(f"기사 뽑기: 본문 뒤 {len(content) - cut}자 잘라 냄({content[cut:][:40]!r})")
            content = content[:cut].rstrip()
    texty = len(re.sub(r"\s+", "", "".join(x for _li, x in segs if len(x) >= 40)))   # 기사다운 글(메뉴·버튼보다 긴 조각)
    size = len(re.sub(r"\s+", "", content))
    if size < FAST_BODY_MIN or size < FAST_BODY_RATIO * texty:
        print(f"기사 뽑기 빠른 길 실패: 본문이 너무 짧음({size}자, 기사다운 글 {texty}자, 고른 조각 {len(body)}개)")
        return None
    return {**g, "title": title, "sub_title": sub_title if len(sub_title) <= 300 else "", "content": content}


def _extract_text(paste: str) -> dict:
    """느린 길 — AI가 제목·본문을 옮겨 쓰고, 붙여 넣은 글에 실제로 있는 것만 남긴다."""
    try:
        g = _ask_json(EXTRACT_TEXT_PROMPT % paste, EXTRACT_TEXT_MAX_TOKENS)
    except (RuntimeError, ValueError) as e:
        raise UserError("붙여 넣은 글에서 기사를 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.") from e
    hay = _norm_in(paste)
    found = lambda v: bool(v) and _norm_in(v) in hay          # noqa: E731
    title = re.sub(r"\s+", " ", str(g.get("title") or "")).strip()
    if not found(title) or len(title) > 200:
        raise UserError("붙여 넣은 글에서 기사 제목을 찾지 못했어요. 복사할 때 기사 제목부터 포함해 주세요.")
    paras = g.get("content")
    paras = paras.split("\n") if isinstance(paras, str) else paras if isinstance(paras, list) else []
    paras = [str(x).strip() for x in paras if str(x).strip()]
    kept = [x for x in paras if found(x) and not _COPYRIGHT_LINE.search(x)]
    if len(kept) < len(paras):
        print(f"기사 뽑기 느린 길: 글에 없는 문단 등 {len(paras) - len(kept)}개 버림")
    sub = re.sub(r"\s+", " ", str(g.get("sub_title") or "")).strip()
    return {**g, "title": title, "sub_title": sub if found(sub) and len(sub) <= 300 else "", "content": "\n\n".join(kept)}


def ext_extract(paste: str) -> dict:
    """붙여 넣은 기사 페이지 → 보관용 dict(ext_fields와 같은 모양).
    ① 빠른 길: 조각 번호만 받아 원래 글을 잘라 씀(글자 그대로). 답이 이상하거나(본문이 너무 짧음 등) 호출이 실패하면
    ② 느린 길: AI가 옮겨 쓴 제목·본문 중 붙여 넣은 글에 있는 것만. 제목을 못 찾거나 본문이 없으면 실패(UserError).
    짧은 값(언론사·기자·사진 출처·링크)은 어느 길이든 붙여 넣은 글에 실제로 있을 때만 남긴다."""
    t0 = time.time()
    segs = paste_segments(paste)
    try:
        g, path = _extract_fast(segs), "조각 번호"
    except Exception as e:  # noqa: BLE001
        print(f"기사 뽑기 빠른 길 오류: {type(e).__name__}: {e}")
        g, path = None, "조각 번호"
    if g is None:
        g, path = _extract_text(paste), "옮겨 쓰기(느린 길)"
    content = g["content"][:EXT_BODY_MAX]
    if len(content) < EXT_BODY_MIN:
        raise UserError("붙여 넣은 글에서 기사 본문을 찾지 못했어요. 기사 본문이 모두 들어가게 다시 복사해 주세요.")
    hay = _norm_in(paste)

    def opt(k: str, limit: int) -> str:                       # 짧은 값 — 붙여 넣은 글에 실제로 있을 때만
        v = re.sub(r"\s+", " ", str(g.get(k) or "")).strip()
        return v if v and _norm_in(v) in hay and len(v) <= limit else ""

    link = opt("link", 500)
    if link and not re.fullmatch(r"https?://\S+", link):
        link = ""
    outlet = re.sub(r"^[ⓒ©]\s*|\s*[,·].*$", "", opt("outlet", 60)).strip()[:40]   # "ⓒ 서울경제신문, 무단…" → "서울경제신문"
    f = {"title": g["title"], "sub_title": g["sub_title"], "content": content, "outlet": outlet,
         "photo_credit": opt("photo_credit", 60), "reporter": opt("reporter", 60), "link": link}
    print(f"기사 뽑기 {time.time() - t0:.1f}초({path}): 조각 {len(segs)}개, 본문 {len(content)}자, 제목 {f['title']!r}, "
          f"언론사 {f['outlet']!r}, 사진 출처 {f['photo_credit']!r}, 링크 {'있음' if link else '없음'}")
    return f


def ext_photo(data_url) -> tuple[bytes, int]:
    """올린 사진(data:image/...;base64,…) 검사 → (JPEG 바이트, 가로 px). 그림 파일이 아니거나 열 수 없을 때만 거절.
    작은 사진도 받는다(12/4 요청 — 카드 크기에 맞게 키워 자른다). 가로 MIN_PHOTO_W 미만이면 화면에 경고만(ext_photo_warning)."""
    m = re.fullmatch(r"data:image/[\w.+-]+;base64,([A-Za-z0-9+/=\s]+)", str(data_url or ""), re.S)
    if not m:
        raise UserError("사진을 올려 주세요.")
    if len(m.group(1)) > EXT_PHOTO_MAX_B64:
        raise UserError("사진 파일이 너무 커요. 더 작은 사진을 올려 주세요.")
    try:
        im = Image.open(io.BytesIO(base64.b64decode(m.group(1))))
        im.load()
        from PIL import ImageOps
        im = ImageOps.exif_transpose(im).convert("RGB")      # 휴대폰 사진 회전 정보 반영
    except Exception as e:  # noqa: BLE001
        raise UserError("사진 파일을 열 수 없어요. 사진(JPG·PNG 등)을 올려 주세요.") from e
    return _jpeg(im, 92), im.width


def ext_photo_warning(w: int) -> str:
    """작은 사진 경고(거절하지 않음) — 카드(가로 1080px)에 맞게 키우면 흐릴 수 있다."""
    return (f"올린 사진이 작아요(가로 {w}px). 카드에 맞게 키워서 흐릿할 수 있으니 확인해 주세요."
            if w < MIN_PHOTO_W else "")


def ext_citation(art: dict) -> str:
    """다른 매체 출처 줄 — "📰 출처: 한국경제 「기사 제목」 https://…"(링크 없으면 링크 빼고)."""
    outlet = f"{art['outlet']} " if art.get("outlet") else ""   # 언론사를 못 찾으면 "📰 출처: 「제목」"(12/4 2차)
    return f"📰 출처: {outlet}「{art['title']}」" + (f" {art['link']}" if art.get("link") else "")


def external_article(f: dict, photo_url: str, photo_w: int) -> dict:
    """직접 입력값 → 기사 dict(XML 기사와 같은 모양). 사진 설명은 없고, 사진 출처는 입력값으로 캡션에 붙인다."""
    pc = f.get("photo_credit") or ""                         # 붙여넣기에서 못 찾으면 "" → 캡션에 "사진=" 줄 없음
    credit = "" if not pc else pc if re.match(r"사진\s*[=:]", pc) else "사진=" + pc
    return {"id": ext_id(f["title"], f["outlet"]), "key": "", "title": f["title"], "sub_title": f.get("sub_title", ""),
            "content": f["content"], "categories": [], "url": f.get("link", ""),
            "photo_url": photo_url, "photo_w": photo_w, "photo_caption": "",
            "photos": [{"url": photo_url, "w": photo_w, "caption": ""}],
            "at": "", "date": datetime.now(KST).strftime("%Y-%m-%d"),   # 날짜 숫자 대조: 넣은 날·그 전날
            "authors": [f["reporter"]] if f.get("reporter") else [], "pub_date": "",
            "external": True, "outlet": f["outlet"], "link": f.get("link", ""), "credit_line": credit,
            "photo_warning": ext_photo_warning(photo_w),
            "prompt_label": f"{f['outlet'] or '다른 매체'} 기사(사람이 본문을 붙여 넣음)"}


def _ext_photo_key(pid: str) -> str:
    return f"{PREVIEW_PREFIX}/{pid}/upload.jpg"


def ext_store(pid: str, manual: dict, photo) -> dict | None:
    """[카드 만들기] 접수 때: 입력 검사 → 사진·입력값을 비공개 미리보기 폴더에 보관 → 기사 dict.
    붙여넣기 1칸(paste, 12/4 2차)이면 글·사진만 보관하고 None — 기사 뽑기는 비동기 작업(ext_load)에서."""
    if isinstance(manual, dict) and "paste" in manual:
        text = ext_paste(manual)
        jpeg, w = ext_photo(photo)
        s3.put_object(Bucket=S3_BUCKET, Key=_ext_photo_key(pid), Body=jpeg, ContentType="image/jpeg")
        s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{pid}{EXT_SRC_SUFFIX}", ContentType="application/json",
                      Body=json.dumps({"paste": text, "photo_w": w}, ensure_ascii=False).encode("utf-8"))
        return None
    f = ext_fields(manual)
    jpeg, w = ext_photo(photo)
    s3.put_object(Bucket=S3_BUCKET, Key=_ext_photo_key(pid), Body=jpeg, ContentType="image/jpeg")
    s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{pid}{EXT_SRC_SUFFIX}", ContentType="application/json",
                  Body=json.dumps({**f, "photo_w": w}, ensure_ascii=False).encode("utf-8"))
    return external_article(f, f"s3://{S3_BUCKET}/{_ext_photo_key(pid)}", w)


def ext_load(pid: str) -> dict:
    """비동기 작업이 접수 때 보관한 입력값으로 기사 dict를 다시 만든다."""
    try:
        f = json.loads(s3.get_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{pid}{EXT_SRC_SUFFIX}")["Body"].read())
    except ClientError as e:
        raise UserError("입력한 기사를 찾지 못했어요. 다시 만들어 주세요.") from e
    if "paste" in f:                                         # 붙여넣기 1칸 — 여기(비동기 작업)서 AI로 기사 뽑기
        f = {**ext_extract(f["paste"]), "photo_w": f.get("photo_w")}
    return external_article(f, f"s3://{S3_BUCKET}/{_ext_photo_key(pid)}", int(f.get("photo_w") or 0))


def is_ent(art: dict) -> bool:
    return any(c.startswith("연예,") or c == "문화·라이프,문화,영화" for c in art.get("categories", []))


# @awsomemoney_official(어썸머니) — 11/30 연결. 사이트 직접 올리기 + 평일 자동 게시(kind "awm"), 같은 시스템 사용자 토큰.
AWESOME_IG_ID = os.environ.get("AWESOME_IG_ID", "17841457699213582")
# @seoul_economic_daily(서울경제_경제용) — 12/4 연결. 사이트 직접 올리기만(자동 게시·EventBridge 없음), 같은 시스템 사용자 토큰.
DAILY_IG_ID = os.environ.get("DAILY_IG_ID", "17841465105603989")

# 직접 올리기 채널 — 화면 드롭다운 값 → (게시 계정, 기록 키 접미사, 이미지 하위 폴더)
CHANNELS = {
    "seoul_economic": {"ig": IG_USER_ID, "manual": "_manual", "sub": ""},
    "co.ju.boo": {"ig": COJUBOO_IG_ID, "manual": "_cojuboo_manual", "sub": "cojuboo"},
    "awsomemoney_official": {"ig": AWESOME_IG_ID, "manual": "_awm_manual", "sub": "awm"},
    "seoul_economic_daily": {"ig": DAILY_IG_ID, "manual": "_daily_manual", "sub": "daily"},
}
# 기록 키 접미사 → (채널, 화면 표시 종류)
STATE_KINDS = {"": ("seoul_economic", "1면"), "_ent": ("seoul_economic", "연예"),
               "_manual": ("seoul_economic", "직접"),
               "_cojuboo": ("co.ju.boo", "자동"), "_cojuboo_manual": ("co.ju.boo", "직접"),
               "_awm": ("awsomemoney_official", "자동"), "_awm_manual": ("awsomemoney_official", "직접"),
               "_daily_manual": ("seoul_economic_daily", "직접")}


def account_of_key(k: str) -> str:
    """게시 기록 키 → 계정. (_cojuboo = 코주부, _awm = 어썸머니, 나머지 = 서울경제)."""
    if "_cojuboo" in k:
        return "co.ju.boo"
    if "_awm" in k:
        return "awsomemoney_official"
    if "_daily" in k:
        return "seoul_economic_daily"
    return "seoul_economic"


def post_url(url: str, dry_run: bool = False, force: bool = False, channel: str = "seoul_economic") -> dict:
    """기자가 고른 기사 링크 1건 → 카드·캡션 만들어 고른 채널에 바로 게시(dry_run이면 만들기만).
    숫자 대조·한자·따옴표 검사는 build_post 그대로. 코주부는 프롬프트 라벨 cojuboo(증권·부동산·코인) +
    투자 권유 금지·면책 문구가 적용된다."""
    ch, art, state, _is_coj, kind = _manual_article(url, channel, force)
    now = datetime.now(KST)
    date = now.strftime("%Y-%m-%d")
    try:
        jpeg, caption, g = build_post(art, date, kind)
    except CopyCheckError as e:
        raise UserError(f"AI가 쓴 글에 기사와 다른 숫자·표현이 있어 올리지 않았어요: {e}") from e
    except RuntimeError as e:
        raise UserError(f"카드를 만들지 못했어요: {e}") from e
    result = {"title": art["title"], "card_title": [g["title1"], g["title2"]], "kind": kind, "channel": channel,
              "caption": caption, "source_url": art.get("url") or url}
    if dry_run:
        global LAST_JPEG
        LAST_JPEG = jpeg
        return {**result, "dry_run": True, "image_url": None, "permalink": None}
    s3_key, link = _publish_manual(jpeg, caption, ch, art, state, now, url, "manual_url")
    return {**result, "image_url": f"https://{S3_BUCKET}.s3.us-east-1.amazonaws.com/{urllib.parse.quote(s3_key)}",
            "permalink": link}


def _manual_article(url: str, channel: str, force: bool, ext: dict | None = None) -> tuple[dict, dict, dict, bool, str]:
    """직접 올리기 공통: 채널 확인 → 기사 찾기 → 같은 계정 중복 확인. (채널 설정, 기사, 기록, 코주부 여부, 종류).
    ext = 다른 매체 직접 입력 기사(12/4) — 링크로 찾지 않고 그대로 쓴다."""
    if channel not in CHANNELS:
        raise UserError("아직 연결되지 않은 채널이에요.")
    if ext is not None:
        art = ext
    else:
        key = article_key(url)
        art = find_in_xml(key) or article_from_page(key)
    if not art.get("photo_url"):
        raise UserError("사진이 없는 기사라 카드를 만들 수 없어요.")
    state = load_state()
    is_coj = channel == "co.ju.boo"
    _check_dup(state, art["id"], channel, force)
    kind = ("cojuboo" if is_coj else "daily" if channel == "seoul_economic_daily"    # 경제용은 자기 말투·카드(12/4)
            else ("ent" if is_ent(art) else "front"))       # 어썸머니는 서울경제와 같은 규칙
    return CHANNELS[channel], art, state, is_coj, kind


def _check_dup(state: dict, art_id: str, channel: str, force: bool) -> None:
    """세 계정 어디든 이미 올린 기사면 막는다(12/1 — 자동 게시와 같은 규칙). force면 통과(API 호출만, 화면엔 없음)."""
    if force:
        return
    for k, v in state.items():
        if k.endswith("_failed"):
            continue
        for d in v:
            if d.get("id") == art_id:
                where = "이 채널" if account_of_key(k) == channel else f"다른 채널(@{account_of_key(k)})"
                raise UserError(f"{where}에 이미 올린 기사예요 ({d.get('link', '')}).")


def _publish_manual(jpeg: bytes, caption: str, ch: dict, art: dict, state: dict,
                    now: datetime, url: str, via: str, extra: dict | None = None) -> tuple[str, str]:
    date = now.strftime("%Y-%m-%d")
    sub = f"{ch['sub']}/{date}" if ch["sub"] else date
    s3_key = f"{S3_PREFIX}/{sub}/manual-{art['id']}.jpg"
    link = publish_single(jpeg, s3_key, caption, get_token(), ch["ig"])
    skey = f"{date}{ch['manual']}"                            # 자동 게시 하루 한도와 섞이지 않게 별도 키
    update_state(add_row(skey, {"id": art["id"], "title": art["title"], "link": link, "at": now.strftime("%H:%M"),
                                "via": via, "url": url, **(extra or {})}))   # 최신 기록에 내 줄만 더함(12/1)
    return s3_key, link


# [카드 만들기]는 비동기(11/30): POST /prepare는 링크·채널만 확인하고 상태 파일(working)을 쓴 뒤 같은 Lambda를
# 비동기로 다시 불러(InvocationType=Event) 바로 돌려준다 → CloudFront 원본 응답 60초 한도와 무관.
# 실제 후보 생성은 action "prepare_job"이 하고 끝나면 상태 파일을 ready(후보·캡션) 또는 error로 덮어쓴다.
# 화면은 GET /prepare?id=로 3초마다 상태를 본다. 함수 비동기 재시도는 0회(같은 카드를 두 번 만들지 않게).
PREPARE_STALE_S = 300       # working으로 이보다 오래 남아 있으면 실패로 본다(Lambda 시간 한도 300초)
_lambda_client = None


def _status_key(pid: str) -> str:
    return f"{PREVIEW_PREFIX}/{pid}.resp.json"


def _write_status(pid: str, body: dict) -> None:
    s3.put_object(Bucket=S3_BUCKET, Key=_status_key(pid), ContentType="application/json",
                  Body=json.dumps(body, ensure_ascii=False).encode("utf-8"))


def prepare_start(url: str, channel: str, force: bool, pid: str | None = None,
                  manual: dict | None = None, photo=None) -> dict:
    """POST /prepare — 링크·채널·중복만 확인하고 작업을 넘긴 뒤 바로 {prepare_id, status: working}.
    manual(다른 매체 직접 입력, 12/4)이면 입력값·사진을 검사해 비공개로 보관하고, 작업엔 pid만 넘긴다."""
    global _lambda_client
    pid = pid if re.fullmatch(r"[0-9a-f]{32}", pid or "") else uuid.uuid4().hex
    if manual is not None:
        if channel not in CHANNELS:
            raise UserError("아직 연결되지 않은 채널이에요.")
        ext = ext_store(pid, manual, photo)
        if ext is not None:                                    # 칸별 입력(예전 화면) — 붙여넣기는 제목을 뽑은 뒤 작업에서 확인
            _manual_article("", channel, force, ext)          # 이미 올린 기사면 여기서 UserError
    else:
        _manual_article(url, channel, force)                   # 잘못된 링크·채널·이미 올린 기사면 여기서 UserError
    _write_status(pid, {"status": "working", "started": time.time()})
    _lambda_client = _lambda_client or boto3.client("lambda")
    job = {"action": "prepare_job", "pid": pid, "url": url, "channel": channel, "force": force}
    if manual is not None:
        job["manual"] = True
    try:
        _lambda_client.invoke(FunctionName=os.environ.get("AWS_LAMBDA_FUNCTION_NAME", "sedaily-instagram-seoul-economic"),
                              InvocationType="Event", Payload=json.dumps(job).encode())
    except Exception as e:  # noqa: BLE001
        print(f"카드 만들기 접수 실패: {type(e).__name__}: {e}")
        _write_status(pid, {"status": "error", "error": "카드 만들기를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요."})
        raise UserError("카드 만들기를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.") from e
    return {"prepare_id": pid, "status": "working"}


def prepare_job(pid: str, url: str, channel: str, force: bool, manual: bool = False) -> dict:
    """비동기로 불린 [카드 만들기] 본작업 — 결과(또는 오류)를 상태 파일에 쓴다."""
    try:
        ext = ext_load(pid) if manual else None
        body = {**prepare(url, channel=channel, force=force, pid=pid, ext=ext), "status": "ready"}
    except UserError as e:
        body = {"status": "error", "error": str(e)}
    except Exception as e:  # noqa: BLE001
        print(f"카드 만들기 실패: {type(e).__name__}: {e}")
        body = {"status": "error", "error": "카드를 만드는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요."}
    _write_status(pid, body)
    return body


def prepare_result(pid: str) -> dict | None:
    """GET /prepare?id= — 상태 파일(working / ready / error). 없으면 None. 너무 오래 working이면 error로 본다."""
    try:
        r = json.loads(s3.get_object(Bucket=S3_BUCKET, Key=_status_key(pid))["Body"].read())
    except ClientError as e:
        if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404", "AccessDenied"):
            return None
        raise
    if "status" not in r:                                      # 예전 형식(결과만 저장) 호환
        r["status"] = "error" if "error" in r else "ready"
    if r["status"] == "working":
        r["elapsed"] = round(time.time() - float(r.get("started") or time.time()))
        if r["elapsed"] > PREPARE_STALE_S:
            return {"status": "error", "error": "시간이 너무 오래 걸려요. 다시 시도해 주세요."}
    return r


def prepare(url: str, channel: str = "seoul_economic", force: bool = False, save: bool = True,
            pid: str | None = None, ext: dict | None = None) -> dict:
    """[카드 만들기] — 후보 카드(최대 3)·캡션을 만들어 비공개로 보관하고 미리보기를 돌려준다. 게시는 하지 않는다.
    ext = 다른 매체 직접 입력 기사(12/4)."""
    _ch, art, _state, _is_coj, kind = _manual_article(url, channel, force, ext)
    if ext is not None:
        url = art.get("link") or f"manual:{art['id']}"       # 기록·결과 화면의 원문 주소(링크 없으면 표시용 번호)
    date = datetime.now(KST).strftime("%Y-%m-%d")
    try:
        cards = prepare_cards(art, kind, date)
    except CopyCheckError as e:
        raise UserError(f"AI가 쓴 글에 기사와 다른 숫자·표현이 있어 카드를 만들지 않았어요: {e}") from e
    except RuntimeError as e:
        raise UserError(f"카드를 만들지 못했어요: {e}") from e
    pid = pid or uuid.uuid4().hex
    cands = cards["candidates"]
    if save:
        for c in cands:
            s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{pid}/{c['n']}.jpg", Body=c["jpeg"],
                          ContentType="image/jpeg")
        meta = {"created": datetime.now(KST).isoformat(timespec="seconds"), "channel": channel, "kind": kind,
                "url": url, "force": force, "date": date,
                "article": {"id": art["id"], "title": art["title"], "url": art.get("url") or url},
                **({"external": {"outlet": art["outlet"]}} if art.get("external") else {}),
                # focus_x·photo_url은 제목 직접 수정 때 카드를 다시 그리려고 남긴다(12/1)
                "candidates": [{k: c.get(k) for k in ("n", "title1", "title2", "photo", "caption", "focus_x", "photo_url")}
                               for c in cands]}
        s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{pid}.json", ContentType="application/json",
                      Body=json.dumps(meta, ensure_ascii=False).encode("utf-8"))
    warnings = ([art["photo_warning"]] if art.get("photo_warning") else []) + cards.get("warnings", [])
    return {"prepare_id": pid, "kind": kind, "channel": channel, "seconds": cards["seconds"],
            "n_photos": cards["n_photos"],
            "article": {"title": art["title"], "url": art.get("url") or url,
                        **({"outlet": art["outlet"]} if art.get("external") else {})},
            "caption": cands[0]["caption"],
            "warnings": warnings,                             # 캡션 경고(12/1)·작은 사진 경고(12/4) — 화면이 캡션 위에 띄움
            "candidates": [{"n": c["n"], "title1": c["title1"], "title2": c["title2"], "photo": c["photo"],
                            "caption": c["caption"], "warnings": c.get("warnings", []),
                            "image": "data:image/jpeg;base64," + base64.b64encode(c["preview"]).decode()}
                           for c in cands]}


PREVIEW_TTL_H = 24          # 만든 지 이보다 오래된 후보는 다시 만들게 한다
EDIT_TITLE_MAX = 30         # 직접 고친 제목 한 줄 최대 글자(화면은 14자 넘으면 경고만)
CAPTION_MAX = 2200          # 인스타 캡션 한도


def _load_meta(prepare_id: str) -> dict:
    if not re.fullmatch(r"[0-9a-f]{32}", prepare_id or ""):
        raise UserError("카드를 다시 만들어 주세요.")
    try:
        return json.loads(s3.get_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{prepare_id}.json")["Body"].read())
    except ClientError as e:
        if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404", "AccessDenied"):
            raise UserError("만든 카드를 찾지 못했어요. 카드를 다시 만들어 주세요.") from e
        raise


def _save_meta(prepare_id: str, meta: dict) -> None:
    s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{prepare_id}.json", ContentType="application/json",
                  Body=json.dumps(meta, ensure_ascii=False).encode("utf-8"))


def _pick_cand(meta: dict, choice: int) -> dict:
    if datetime.now(KST) - datetime.fromisoformat(meta["created"]) > timedelta(hours=PREVIEW_TTL_H):
        raise UserError("만든 지 하루가 지난 카드예요. 카드를 다시 만들어 주세요.")
    cand = next((c for c in meta["candidates"] if c["n"] == choice), None)
    if not cand:
        raise UserError("고른 카드가 없어요. 다시 골라 주세요.")
    return cand


def clean_edit_title(t) -> str:
    """사람이 고친 제목 한 줄 — 공백 정리. 한자는 자동 게시와 같은 표로 한글로 풀고(12/1 — 中→중국 등), 표에 없는 한자는
    대체 글꼴로 그린다. 대체 글꼴에도 없는 한자만 거절."""
    t = re.sub(r"\s+", " ", str(t or "")).strip()
    if not t:
        raise UserError("제목 두 줄을 모두 채워 주세요.")
    if len(t) > EDIT_TITLE_MAX:
        raise UserError(f"제목 한 줄은 {EDIT_TITLE_MAX}자까지예요.")
    left = hanja_left(t)
    if left:
        chars = "".join(sorted(set(left)))
        raise UserError(f"제목에 카드에 그릴 수 없는 한자({chars})가 있어요. 그 글자는 한글로 바꿔 주세요.")
    t = _map_undrawable(fix_symbols(t))
    bad = missing_glyphs(t)
    if bad:                                               # 12/3: 네모로 깨질 글자
        raise UserError(f"제목에 카드 글꼴에 없는 글자({''.join(bad)})가 있어요. 다른 글자로 바꿔 주세요.")
    return t


def clean_edit_caption(c) -> str:
    """사람이 고친 캡션 — 줄 끝 공백·연속 빈 줄 정리, 인스타 한도(2200자)로 자르기. AI 검사(숫자 대조 등)는 하지 않는다."""
    c = str(c or "").replace("\r\n", "\n").replace("\r", "\n")
    c = "\n".join(line.rstrip() for line in c.split("\n"))
    c = re.sub(r"\n{3,}", "\n\n", c).strip()
    if not c:
        raise UserError("캡션이 비어 있어요.")
    return c[:CAPTION_MAX]


def _draw_edit(meta: dict, cand: dict, t1: str, t2: str) -> bytes:
    """고친 제목으로 카드를 다시 그린다 — 후보와 같은 사진·가로 위치(focus_x)."""
    url = cand.get("photo_url")
    if not url:
        raise UserError("제목 수정 기능이 생기기 전에 만든 카드예요. 카드를 다시 만들어 주세요.")
    try:
        photo = Image.open(io.BytesIO(photo_bytes(url))).convert("RGB")
    except Exception as e:  # noqa: BLE001
        raise UserError("기사 사진을 내려받지 못했어요. 잠시 뒤 다시 시도해 주세요.") from e
    fx = cand.get("focus_x")
    fx = min(1.0, max(0.0, float(0.5 if fx is None else fx)))
    return _jpeg(make_image(photo, t1, t2, fx, meta.get("date") or datetime.now(KST).strftime("%Y-%m-%d"),
                            card_style(meta.get("kind", ""))), 92)


def render(prepare_id: str, choice: int, title1, title2) -> dict:
    """[미리보기] — 고른 후보를 사람이 고친 제목으로 다시 그려 보여 준다(게시 안 함). 그린 카드는 비공개로 보관해
    [인스타에 업로드] 때 같은 제목이면 그대로 쓴다(12/1)."""
    meta = _load_meta(prepare_id)
    if meta.get("published"):
        raise UserError("이미 올린 카드예요.")
    cand = _pick_cand(meta, choice)
    t1, t2 = clean_edit_title(title1), clean_edit_title(title2)
    jpeg = _draw_edit(meta, cand, t1, t2)
    s3.put_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{prepare_id}/{choice}.edit.jpg", Body=jpeg,
                  ContentType="image/jpeg")
    meta.setdefault("edits", {})[str(choice)] = {"title1": t1, "title2": t2}
    _save_meta(prepare_id, meta)
    small = _jpeg(Image.open(io.BytesIO(jpeg)), 80, (540, 675))
    return {"title1": t1, "title2": t2, "image": "data:image/jpeg;base64," + base64.b64encode(small).decode()}


def publish(prepare_id: str, choice: int, force: bool = False,
            title1=None, title2=None, caption=None) -> dict:
    """[인스타에 업로드] — prepare로 만든 후보 중 choice번 카드로 게시. title1·title2·caption을 주면 사람이 고친 것으로
    올린다(12/1): 제목이 AI 것과 다르면 카드를 다시 그리고(미리보기로 그린 게 있으면 그것), 캡션은 정리만 해서 그대로."""
    meta = _load_meta(prepare_id)
    if meta.get("published"):                                   # 두 번 눌러도 한 번만 올라가게
        return meta["published"]
    cand = _pick_cand(meta, choice)
    channel = meta["channel"]
    if channel not in CHANNELS:
        raise UserError("아직 연결되지 않은 채널이에요.")
    art = meta["article"]
    t1, t2 = cand["title1"], cand["title2"]
    if title1 is not None or title2 is not None:
        t1 = clean_edit_title(cand["title1"] if title1 is None else title1)
        t2 = clean_edit_title(cand["title2"] if title2 is None else title2)
    edited_title = (t1, t2) != (cand["title1"], cand["title2"])
    cap = cand["caption"] if caption is None else clean_edit_caption(caption)
    edited_cap = cap != cand["caption"]
    state = load_state()
    _check_dup(state, art["id"], channel, force or meta.get("force", False))
    if edited_title:
        jpeg = None
        if (meta.get("edits") or {}).get(str(choice)) == {"title1": t1, "title2": t2}:
            try:
                jpeg = s3.get_object(Bucket=S3_BUCKET,
                                     Key=f"{PREVIEW_PREFIX}/{prepare_id}/{choice}.edit.jpg")["Body"].read()
            except ClientError:
                jpeg = None
        jpeg = jpeg or _draw_edit(meta, cand, t1, t2)
    else:
        jpeg = s3.get_object(Bucket=S3_BUCKET, Key=f"{PREVIEW_PREFIX}/{prepare_id}/{choice}.jpg")["Body"].read()
    edited = edited_title or edited_cap
    extra = {**({"edited": True} if edited else {}),
             **({"outlet": meta["external"]["outlet"]} if meta.get("external") else {})}   # 다른 매체 직접 입력(12/4)
    s3_key, link = _publish_manual(jpeg, cap, CHANNELS[channel], art, state, datetime.now(KST), meta["url"],
                                   "manual_pick", extra or None)
    src_url = art.get("url") or meta["url"]
    result = {"title": art["title"], "card_title": [t1, t2], "kind": meta["kind"],
              "channel": channel, "caption": cap, "source_url": "" if src_url.startswith("manual:") else src_url,
              "image_url": f"https://{S3_BUCKET}.s3.us-east-1.amazonaws.com/{urllib.parse.quote(s3_key)}",
              "permalink": link, "edited": edited}
    meta["published"] = result
    _save_meta(prepare_id, meta)
    return result


def history(limit: int = 30, channel: str | None = None) -> list[dict]:
    """게시 기록 최신순. channel을 주면 그 채널 것만(서울경제 = 1면·연예·직접, 코주부 = 자동·직접, 어썸머니 = 직접)."""
    rows = []
    for k, v in load_state().items():
        if k.endswith("_failed") or k[10:] not in STATE_KINDS:
            continue
        ch, kind = STATE_KINDS[k[10:]]
        if channel and ch != channel:
            continue
        for d in v:
            title = d.get("title", "")
            if d.get("outlet"):                                  # 다른 매체 직접 입력(12/4) — "[한국경제] 제목"
                title = f"[{d['outlet']}] {title}"
            rows.append({"date": k[:10], "at": d.get("at", ""), "kind": kind, "channel": ch,
                         "title": title, "link": d.get("link", "")})
    rows.sort(key=lambda r: (r["date"], r["at"]), reverse=True)
    return rows[:limit]


# ── 진입점 ───────────────────────────────────────────────────────────

PAGE = HERE / "page.html"


def _http(status: int, body, ctype: str = "application/json; charset=utf-8") -> dict:
    if not isinstance(body, str):
        body = json.dumps(body, ensure_ascii=False)
    return {"statusCode": status, "headers": {"Content-Type": ctype, "Cache-Control": "no-store"}, "body": body}


UPLOAD_KEY_PARAM = os.environ.get("UPLOAD_KEY_PARAM", "/sedaily-lens/instagram/upload-password")  # 공용 비밀번호(SSM SecureString)
_upload_key_cache: dict = {}


def _upload_key() -> str:
    """공용 비밀번호. 바꾸면 5분 안에 반영(캐시)."""
    if time.time() - _upload_key_cache.get("at", 0) > 300:
        _upload_key_cache["v"] = boto3.client("ssm").get_parameter(
            Name=UPLOAD_KEY_PARAM, WithDecryption=True)["Parameter"]["Value"].strip()
        _upload_key_cache["at"] = time.time()
    return _upload_key_cache["v"]


def _authorized(event: dict) -> bool:
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    given = (headers.get("x-upload-key") or "").strip()
    return bool(given) and hmac.compare_digest(given.encode(), _upload_key().encode())


def http_router(event: dict) -> dict:
    """Lambda Function URL(HTTP) — GET / 화면(누구나), POST /post 직접 올리기·GET /history 기록(공용 비밀번호 필요)."""
    method = event["requestContext"]["http"]["method"]
    path = event.get("rawPath") or "/"
    if method == "GET" and path in ("/", "/index.html"):
        return _http(200, PAGE.read_text(encoding="utf-8"), "text/html; charset=utf-8")
    if path in ("/history", "/post", "/auth", "/prepare", "/publish", "/render") and not _authorized(event):
        time.sleep(1)                                      # 비밀번호 마구 넣어 보기 늦추기
        return _http(401, {"error": "비밀번호가 맞지 않아요."})
    if method == "GET" and path == "/auth":
        return _http(200, {"ok": True})
    if method == "GET" and path == "/prepare":                 # [카드 만들기] 진행 상태 보기(3초마다)
        pid = (event.get("queryStringParameters") or {}).get("id") or ""
        if not re.fullmatch(r"[0-9a-f]{32}", pid):
            return _http(400, {"error": "카드를 다시 만들어 주세요."})
        r = prepare_result(pid)
        if r is None:
            return _http(404, {"status": "error", "error": "만들던 카드를 찾지 못했어요. 다시 만들어 주세요."})
        if r["status"] == "working":
            return _http(202, r)
        return _http(400 if r["status"] == "error" else 200, r)
    if method == "GET" and path == "/history":
        ch = (event.get("queryStringParameters") or {}).get("channel") or None
        if ch and ch not in CHANNELS:
            return _http(400, {"error": "아직 연결되지 않은 채널이에요."})
        return _http(200, {"items": history(channel=ch)})
    if method == "POST" and path in ("/post", "/prepare", "/publish", "/render"):
        raw = event.get("body") or "{}"
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw).decode("utf-8")
        try:
            body = json.loads(raw)
            force = bool(body.get("force"))
            if path == "/prepare":                         # 카드 후보 3개 만들기 접수(게시 안 함) — 바로 202
                manual = body.get("manual")                # 다른 매체 직접 입력(12/4): {"paste": 기사 페이지 전체} + 사진(data URL)
                #                                            (예전 칸별 입력 {"title", "content", …}도 받음)
                r = prepare_start("" if manual is not None else body.get("url", ""),
                                  body.get("channel", "seoul_economic"), force, str(body.get("prepare_id") or ""),
                                  manual=manual, photo=body.get("photo"))
                return _http(202, r)
            if path == "/render":                          # 고친 제목으로 카드 다시 그리기(게시 안 함)
                return _http(200, render(body.get("prepare_id", ""), int(body.get("choice") or 0),
                                         body.get("title1"), body.get("title2")))
            if path == "/publish":                         # 고른 후보로 게시(제목·캡션을 고쳤으면 그것으로)
                return _http(200, publish(body.get("prepare_id", ""), int(body.get("choice") or 0), force=force,
                                          title1=body.get("title1"), title2=body.get("title2"),
                                          caption=body.get("caption")))
            return _http(200, post_url(body.get("url", ""), force=force,       # 예전 방식(바로 게시) — 호환용
                                       channel=body.get("channel", "seoul_economic")))
        except UserError as e:
            return _http(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"직접 올리기 실패({path}): {type(e).__name__}: {e}")
            return _http(500, {"error": "처리 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요."})
    return _http(404, {"error": "없는 주소예요."})


def lambda_handler(event, context):
    event = event or {}
    if "requestContext" in event and "http" in event.get("requestContext", {}):
        return http_router(event)
    if event.get("action") == "post_url":                      # 수동 호출용(콘솔·CLI)
        return post_url(event.get("url", ""), dry_run=bool(event.get("dry_run")), force=bool(event.get("force")),
                        channel=event.get("channel", "seoul_economic"))
    if event.get("action") == "prepare":                       # 수동 시험: 후보 만들기만(save=false면 S3에도 안 남김)
        r = prepare(event.get("url", ""), channel=event.get("channel", "seoul_economic"),
                    force=bool(event.get("force")), save=bool(event.get("save", False)))
        return {**r, "candidates": [{k: v for k, v in c.items() if k != "image"} for c in r["candidates"]]}
    if event.get("action") == "prepare_job":                   # POST /prepare가 비동기로 넘긴 본작업
        if not re.fullmatch(r"[0-9a-f]{32}", event.get("pid") or ""):
            return {"status": "error", "error": "bad pid"}
        r = prepare_job(event.get("pid", ""), event.get("url", ""), event.get("channel", "seoul_economic"),
                        bool(event.get("force")), manual=bool(event.get("manual")))
        return {"status": r.get("status"), "error": r.get("error")}
    if event.get("action") == "history":
        return {"items": history(int(event.get("limit", 30)), event.get("channel"))}
    return auto_post(event)                                   # EventBridge 자동 게시(기존 동작 그대로)
