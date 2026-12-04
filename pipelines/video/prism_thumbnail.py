"""PRISM·지면 영상 유튜브 썸네일 자동 생성 (2026-11-25).

기사 사진 위에 큰 문구(예: kicker "KOSPI" / headline "10,000?")를 얹은 가로(1280x720)·세로(1080x1920) 썸네일을 만든다.

흐름
1. 후보 사진: 입력 txt의 기사 번호(sedaily.com/article/<key>) → daily-xml(녹화일~3일 전)에서 기사에 붙은 사진 전부.
   같은 날 다른 편이 이미 쓴 사진(모양 지문)은 뺀다(media/prism-thumb/<YYYYMMDD>/<job_id>.json).
2. AI(prism_scene 프로파일, Haiku 5.5)가 후보 사진을 직접 보고 사진 1장 + 문구를 고른다.
   코드 검사: 문구의 숫자는 대본에 그대로 있어야, 숫자를 영어 단어로 쓰면 안 됨, 태그·사진 속 인물 이름은 대본에 있어야.
   어긋나면 이유를 붙여 2번까지 다시 요청, 그래도 어긋나면 만들지 않는다.
3. Rekognition으로 얼굴·사람·물체 위치를 찾고, 글자 덩어리를 가장 덜 가리는 자리·크기·사진 배치를 고른다.
   어두운 바탕은 글자 주변에만 깔고 얼굴 자리는 뺀다. 쇼츠 탭은 세로 썸네일 위아래를 약 8%씩 잘라 보여 주므로
   세로는 위아래 11% 띠 밖에만 글자를 둔다.
   얼굴 찾기가 실패하면 얼굴을 가릴 수 있어 만들지 않는다(유튜브 기본 썸네일 유지).

어디서 실패해도 예외를 밖으로 내지 않고 None을 돌려준다 — 영상 업로드·편 완료에 영향이 없어야 한다.
PRISM_THUMBNAIL=0이면 끈다.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import io
import itertools
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

import boto3
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
from config import CMS_MEDIA_BUCKET  # noqa: E402
from bedrock_client import _get_client  # noqa: E402
from bedrock_models import profile_arn  # noqa: E402

_FONTS = Path(__file__).parent / "public" / "fonts"
ANTON = str(_FONTS / "Anton-Regular.ttf")
_SANS = _FONTS / "NotoSansKR-700.ttf"
SANS = str(_SANS) if _SANS.exists() else ANTON
INK = (244, 240, 232)
MAX_CANDIDATES = 14  # AI에 보내는 사진 수 상한(비용)
LOOKBACK_DAYS = 3
_MODEL = profile_arn("prism_scene")


def enabled() -> bool:
    return os.environ.get("PRISM_THUMBNAIL", "1") != "0"


# ── 1. 후보 사진 ─────────────────────────────────────────────────────────────

def _load_discovery():
    path = Path(__file__).resolve().parent.parent / "discovery" / "pipeline.py"
    spec = importlib.util.spec_from_file_location("prism_thumb_discovery", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def candidates(article: str, day: dt.date) -> list[dict]:
    """입력 txt에 나온 기사 순서대로, 기사에 붙은 사진 전부 → [{url, title, caption}]."""
    keys = list(dict.fromkeys(re.findall(r"sedaily\.com/article/(\w+)", article)))
    if not keys:
        return []
    disc = _load_discovery()
    s3 = disc._s3_client(None)
    by_key: dict[str, list[dict]] = {}
    for back in range(LOOKBACK_DAYS, -1, -1):  # 오래된 날부터 — 같은 기사면 최근 파일이 남는다
        root = disc._download_root(s3, f"{day - dt.timedelta(days=back):%Y%m%d}")
        if root is None:
            continue
        for it in root.iter("item"):
            key = (it.findtext("key") or "").strip()
            if key not in keys:
                continue
            title = (it.findtext("title") or "").strip()
            by_key[key] = [
                {"url": im.attrib["href"], "title": title,
                 "caption": (im.attrib.get("caption_title", "") + " " + im.attrib.get("caption_content", "")).strip()}
                for im in it.findall("image") if im.attrib.get("href")
            ]
    return [c for k in keys for c in by_key.get(k, [])]


def _download(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def _small_jpeg(raw: bytes, size: int = 640) -> bytes:
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.thumbnail((size, size))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=85)
    return b.getvalue()


def fingerprint(raw: bytes) -> int:
    """사진 모양 지문(16x16 흑백 평균 해시). 다른 주소로 실린 같은 사진을 같은 사진으로 본다."""
    px = list(Image.open(io.BytesIO(raw)).convert("L").resize((16, 16)).tobytes())
    avg = sum(px) / len(px)
    return int("".join("1" if v > avg else "0" for v in px), 2)


def _scan_text(raw: bytes) -> list | None:
    """Rekognition DetectText 결과. 확인 못 하면 None(거르지도 자르지도 않는다)."""
    try:
        rk = boto3.client("rekognition", region_name=os.environ.get("AWS_REGION", "us-east-1"))
        return rk.detect_text(Image={"Bytes": _small_jpeg(raw, 1000)})["TextDetections"]
    except Exception as e:  # noqa: BLE001
        print(f"[prism-thumb] 글자 찾기 실패(거르지 않음): {type(e).__name__}")
        return None


def _heavy(found: list, caption: str) -> bool:
    lines = [d for d in found if d["Type"] == "LINE" and d["Confidence"] >= 80]
    area = sum(d["Geometry"]["BoundingBox"]["Width"] * d["Geometry"]["BoundingBox"]["Height"] for d in lines)
    # 한글은 낮은 확신도로 잡혀 위 기준을 빠져나간다(골프 앱 화면 0.089, 삼성 그래픽 0.088) — 확신도 20 이상 면적도 본다
    return area >= 0.09 or len(lines) >= 10 or (not caption.strip() and len(lines) >= 5) or _area20(found) >= 0.08


def _area20(found: list) -> float:
    return sum(d["Geometry"]["BoundingBox"]["Width"] * d["Geometry"]["BoundingBox"]["Height"]
               for d in found if d["Type"] == "LINE" and d["Confidence"] >= 20)


def _text_heavy(raw: bytes, caption: str = "") -> bool:
    """글자가 많은 사진(인포그래픽·시세판·앱 화면)인가. 그 위에 큰 글자를 얹으면 읽히지 않는다(2026-11-30 PG2·PG4).
    11/30 후보 100여 장으로 맞춘 기준: 글자 상자가 화면의 9% 이상, 글자 줄 10개 이상,
    또는 사진 설명이 없고 글자 줄 5개 이상(신문 그래픽은 설명이 비어 있다). 확인 못 하면 False."""
    found = _scan_text(raw)
    return found is not None and _heavy(found, caption)


def _text_free_band(found: list, w: int, h: int) -> tuple[int, int, int, int] | None:
    """사진 가장자리 쪽에서 글자가 하나도 없는 가장 큰 띠(왼·오른·위·아래) → 자를 상자(px) 또는 None.
    신문 그래픽은 한쪽에 글자 표, 다른 쪽에 사진을 둔다(11/30 SG1 삼성 휴머노이드: 왼쪽 표, 오른쪽 로봇 손).
    한글은 Rekognition이 낮은 확신도로 엉뚱한 글자로 읽어 확신도 20 이상이면 모두 글자로 본다.
    사진의 45% 이상이고 짧은 변이 360px 이상일 때만 쓴다."""
    pad = 0.02
    boxes = [d["Geometry"]["BoundingBox"] for d in found if d["Confidence"] >= 20]
    if not boxes:
        return None
    left = max(0.0, min(b.get("Left", 0.0) for b in boxes) - pad)
    right = min(1.0, max(b.get("Left", 0.0) + b["Width"] for b in boxes) + pad)
    top = max(0.0, min(b.get("Top", 0.0) for b in boxes) - pad)
    bottom = min(1.0, max(b.get("Top", 0.0) + b["Height"] for b in boxes) + pad)
    bands = [(0.0, 0.0, left, 1.0), (right, 0.0, 1.0, 1.0), (0.0, 0.0, 1.0, top), (0.0, bottom, 1.0, 1.0)]
    l, t, r, b = max(bands, key=lambda x: (x[2] - x[0]) * (x[3] - x[1]))
    box = (int(l * w), int(t * h), int(r * w), int(b * h))
    if (r - l) * (b - t) < 0.45 or min(box[2] - box[0], box[3] - box[1]) < 360:
        return None
    return box


def _prepare(c: dict) -> dict:
    """후보 사진의 글자를 확인한다. 글자 많은 그래픽은 글자 없는 쪽만 잘라 쓰고, 못 자르면 heavy로 표시한다."""
    found = _scan_text(c["raw"])
    if found is None:
        return {**c, "heavy": False, "text": []}
    heavy = _heavy(found, c["caption"])
    if heavy:  # 보통 사진(현수막·명패 정도)은 자르지 않는다
        im = Image.open(io.BytesIO(c["raw"])).convert("RGB")
        box = _text_free_band(found, *im.size)
        if box:
            buf = io.BytesIO()
            im.crop(box).save(buf, "JPEG", quality=92)
            print(f"[prism-thumb] 글자 쪽을 잘라 냄: {c['caption'][:30]} {box}")
            return {**c, "raw": buf.getvalue(), "heavy": False, "text": [],
                    "caption": (c["caption"] + " (graphic text cropped out)").strip()}
    return {**c, "heavy": heavy, "text": found}


def _soften_text(im: Image.Image, found: list) -> Image.Image:
    """글자 없는 사진이 없을 때 사진 속 글자 자리만 흐린다 — 큰 글자와 다투지 않고 사람·동전 같은 장면은 남는다
    (11/30 PG2 시세판 숫자·PG4 표). 사진 전체를 흐리면 무슨 장면인지 알 수 없었다."""
    W, H = im.size
    # 한글 표는 칸마다 일부만 잡혀 옆으로 넓게 덮는다. 동전 무늬 같은 낱자(WORD)는 빼고 줄(LINE)만 본다.
    px, py = 0.04, 0.015
    mask = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(mask)
    for f in found:
        if f["Confidence"] < 20 or f["Type"] != "LINE":
            continue
        b = f["Geometry"]["BoundingBox"]
        d.rectangle([(b.get("Left", 0) - px) * W, (b.get("Top", 0) - py) * H,
                     (b.get("Left", 0) + b["Width"] + px) * W, (b.get("Top", 0) + b["Height"] + py) * H], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(max(W, H) * 0.01))
    return Image.composite(im.filter(ImageFilter.GaussianBlur(max(W, H) * 0.012)), im, mask)


def _same_photo(a: int, b: int) -> bool:
    return bin(a ^ b).count("1") <= 20


def _used_today(s3, day: dt.date, job_id: str) -> list[dict]:
    """같은 날 다른 편이 쓴 사진 지문·문구. 영상 서버 역할엔 s3:ListBucket이 없어(2026-11-26 확인) 폴더를 훑지 않고,
    그날 자동 제작 목록(media/prism-auto/<YYYYMMDD>.json)의 작업 번호로 기록 파일을 하나씩 읽는다.
    목록·기록을 못 읽으면 겹침 확인만 건너뛴다(썸네일은 만든다). CMS에서 손으로 올린 묶음은 목록에 없어 확인 대상이 아니다."""
    try:
        manifest = json.loads(s3.get_object(Bucket=CMS_MEDIA_BUCKET, Key=f"media/prism-auto/{day:%Y%m%d}.json")["Body"].read())
        jobs = [i.get("job_id") for i in manifest.get("items", []) if i.get("job_id") and i.get("job_id") != job_id]
    except Exception as e:  # noqa: BLE001
        print(f"[prism-thumb] 그날 목록 없음 — 겹침 확인 건너뜀: {type(e).__name__}")
        return []
    out = []
    for j in jobs:
        try:
            out.append(json.loads(s3.get_object(Bucket=CMS_MEDIA_BUCKET, Key=f"media/prism-thumb/{day:%Y%m%d}/{j}.json")["Body"].read()))
        except Exception:  # noqa: BLE001 — 아직 안 만든 편(권한상 없는 파일은 403으로 온다)
            pass
    return out


# ── 2. AI가 사진·문구 고르기 ─────────────────────────────────────────────────

PROMPT = """You design YouTube thumbnails for AI PRISM, a Korean business-news video series in English.
Write the big text that goes on the thumbnail, and pick the photo.

STYLE (follow these real examples from our channel):
- kicker "KOREA'S NEWEST TREND?" / headline "K-HIKING"
- kicker "KOSPI" / headline "10,000?"
- kicker "" / headline "THE ONLY KOREAN" / tag "Jennie · GTA 6"

RULES
- topic: the headline must be about the episode's main topic as named in the VIDEO TITLE, not a side story from one of the source articles.
- headline: 1-3 words, max 18 characters. The single most striking number, name or claim of that topic. ALL CAPS.
  Prefer a change or comparison the viewer can feel ("UP 98.8%", "2.4X MORE", "HALVED") over a bare figure.
- kicker: optional, 0-5 words, max 28 characters, ALL CAPS. Says what the headline measures and who it hits, so a viewer understands it without the video. Use "" only if the headline is clear alone.
- "?": only when the script presents the number as a forecast, plan, proposal or open question. Never add "?" to a number the script states as a fact.
- money: put the currency symbol in front of an amount: ₩ for won, $ for dollars (e.g. "₩11.2 TRILLION", "$540 BILLION"). Never convert between currencies.
- one company per day: do not feature a company that another thumbnail today already featured (see the list below).
- tag: optional, 2-3 proper nouns joined by " · ", max 28 characters, normal case. Use "" if not needed. Never use our brand (Seoul Economic Daily, AI PRISM) or just a country name.
- Facts must come from the script. Never invent numbers. Do not repeat the video title word for word.
- Numbers: write them as digits exactly as the script states them (you may drop units, e.g. "223 TRILLION" for "223 trillion won"). Never convert (no "1 IN 4" for 26.8 percent, no "ELEVEN" for 11, no rounding).
- tag: every name in the tag must appear in the script and be central to this episode.
- photo: you can SEE each candidate photo (images below, in order). Pick the one that makes the strongest thumbnail AND matches the headline.
  Prefer: a clear photo of the main person/company/product/place in the story, faces looking alert, strong subject.
  SUBJECT: the photo must show the subject of the VIDEO TITLE (the same company, product, place or event). A look-alike from another company's article is wrong (e.g. a pharma firm's warehouse robot on a Samsung robot story). A photo marked "graphic text cropped out" is a clean photo part of a news graphic and is fine.
  Never pick: charts, graphs, tables, infographics or any image that is mostly drawn text/numbers.
  PEOPLE: only pick a photo showing an identifiable person if that exact person is named in the script and the headline is about them or their company. Never put a real person's face next to a claim that is not about them (e.g. a startup founder's face on a "workers quitting jobs" headline). Crowds or people seen from behind are fine.
  Avoid: closed eyes or awkward expressions, AI-generated illustrations, slides/screens full of text, blurry or very dark photos, generic stock scenes when a specific one exists.

Return JSON only: {"kicker": "...", "headline": "...", "tag": "...", "photo": <candidate number>, "person": "<English full name of the identifiable person in the chosen photo, or empty>", "why": "<10 words>"}

OTHER THUMBNAILS ALREADY MADE TODAY (do not reuse their headline, main number, companies or photo scene, e.g. the same trading-room board; pick a different angle):
{prev}

VIDEO TITLE: {title}

CANDIDATE PHOTOS (numbered; the images follow in the same order):
{cands}

SCRIPT:
{script}
"""


def _norm(t: str) -> str:
    return re.sub(r"(?<=\d),(?=\d)", "", t).lower()


# 숫자를 영어 단어로 쓴 것(2026-11-30 "THIRTY PERCENT"·"TWENTY PERCENT?"가 ONE~TWELVE 목록을 빠져나감).
# 단위로 쓰는 MILLION·BILLION·TRILLION과 FIVEFOLD·HALVED 같은 표현은 허용한다.
_NUMBER_WORDS = re.compile(
    r"\b(ZERO|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE|THIRTEEN|FOURTEEN|FIFTEEN|"
    r"SIXTEEN|SEVENTEEN|EIGHTEEN|NINETEEN|TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY|"
    r"HUNDRED|THOUSAND)\b")


_MONEY_UNIT = re.compile(r"\b(MILLION|BILLION|TRILLION)\b")

_UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
          "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
_TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
# "one"은 "one of the"처럼 숫자가 아닌 뜻으로 많이 쓰여 단위·퍼센트 앞에서만 숫자로 본다. "zero"는 바꾸지 않는다.
_SPELLED = re.compile(rf"\b(?:({'|'.join(_TENS)})(?:[- ]({'|'.join(_UNITS[1:10])}))?|({'|'.join(_UNITS[2:])})|"
                      r"(one)(?=\s+(?:hundred|thousand|million|billion|trillion|percent)\b))\b", re.I)


def _words_to_digits(script: str) -> str:
    """대본이 숫자를 영어 단어로 쓴 경우("twenty percent")를 숫자로 바꿔 검사한다.
    낭독용 대본은 숫자를 단어로 쓰는데 썸네일은 숫자로 써야 해, 11/30 PG4가 "20%"를 3번 모두 거절당했다."""
    def sub(m):
        if m.group(4):
            return "1"
        if m.group(3):
            return str(_UNITS.index(m.group(3).lower()))
        return str(20 + 10 * _TENS.index(m.group(1).lower()) + (_UNITS.index(m.group(2).lower()) if m.group(2) else 0))
    return _SPELLED.sub(sub, script)


def check(hook: dict, script: str, used_names: tuple[str, ...] = ()) -> list[str]:
    """AI 답 검사 — 숫자는 대본에 그대로, 숫자를 단어로 쓰지 않기, 태그·사진 속 인물 이름은 대본에 있어야.
    2026-11-30: 금액엔 통화 기호(₩/$, 대본의 통화와 일치), 같은 날 다른 썸네일의 회사(used_names)는 다시 쓰지 않기."""
    sc = _norm(script)
    sc_num = _norm(_words_to_digits(script))
    text = f"{hook.get('kicker', '')} {hook.get('headline', '')}"
    out = []
    if not (hook.get("headline") or "").strip():
        out.append("headline is empty")
    for num in re.findall(r"\d[\d,.]*\d|\d", text):
        # 다른 숫자의 일부("11" 속 "1", "223.3" 속 "223")는 안 된다 — 숫자 하나 전체로 있어야 한다
        if not re.search(rf"(?<![\d.]){re.escape(_norm(num))}(?!\.?\d)", sc_num):
            out.append(f'number "{num}" does not appear in the script')
    if _NUMBER_WORDS.search(text.upper()):
        out.append("write numbers as digits, as in the script")
    for name in [t.strip() for t in (hook.get("tag") or "").split("·") if t.strip()]:
        if name.lower() not in sc:
            out.append(f'tag name "{name}" does not appear in the script')
    person = (hook.get("person") or "").strip()
    if person and not any(len(w) > 2 and w.lower() in sc for w in person.split()):
        out.append(f"the chosen photo shows {person}, who is not in this episode — pick another photo")
    up = text.upper()
    if _MONEY_UNIT.search(up) and not re.search(r"[₩$]", up) and not re.search(r"\b(PERCENT|SERVERS?|UNITS?|PEOPLE|HOMES?|SHARES?|TONS?)\b", up):
        out.append('put the currency symbol before the amount: ₩ for won, $ for dollars (e.g. "₩11.2 TRILLION")')
    if "₩" in up and "won" not in sc:
        out.append("the script does not say won — do not use ₩")
    if "$" in up and not re.search(r"dollar|\$|usd", sc):
        out.append("the script does not say dollars — do not use $")
    tag_names = [t.strip() for t in (hook.get("tag") or "").split("·") if t.strip()]
    for name in {n for n in used_names if n.strip()}:
        # 태그뿐 아니라 큰 글자(키커·헤드라인)에 같은 회사가 나와도 안 된다 — "HANWHA'S ..."처럼 소유격도 잡는다
        in_tag = name.lower() in {t.lower() for t in tag_names}
        # 그룹 이름만 써도 같은 회사다("Hanwha Solutions" 다음 "HANWHA UNIT") — 첫 단어가 4자 이상이면 그것도 본다
        head = name.split()[0]
        keys = [name] + ([head] if len(head) >= 4 and head != name else [])
        in_text = any(re.search(rf"\b{re.escape(k.upper())}\b", up) for k in keys)
        if in_tag or in_text:
            out.append(f'"{name}" is already on another thumbnail today — pick a different angle')
    return out


def choose(script_text: str, title: str, cands: list[dict], thumbs: list[bytes], prev: list[str],
           used_names: tuple[str, ...] = (), rejected: set[int] | None = None) -> dict | None:
    """AI가 사진 번호·문구를 고른다. 검사를 3번 안에 통과하지 못하면 None.
    rejected를 주면 '영상에 없는 인물'로 걸린 사진 번호를 담아 준다(make가 그 사진을 빼고 다시 고른다)."""
    body = (PROMPT.replace("{prev}", "\n".join(prev) or "(none)").replace("{title}", title or "")
            .replace("{cands}", "\n".join(f"{n}. article: {c['title']} | caption: {c['caption'][:120]}"
                                          for n, c in enumerate(cands, 1)))
            .replace("{script}", script_text[:9000]))
    content = [{"text": body}]
    for n, t in enumerate(thumbs, 1):
        content += [{"text": f"Photo {n}:"}, {"image": {"format": "jpeg", "source": {"bytes": t}}}]
    msgs = [{"role": "user", "content": content}]
    for attempt in range(3):
        r = _get_client().converse(modelId=_MODEL, messages=msgs, inferenceConfig={"maxTokens": 4000})
        text = "".join(c.get("text", "") for c in r["output"]["message"]["content"])
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            problems = ["answer was not JSON"]
            hook_json = text[:2000]
        else:
            hook = json.loads(m.group(0))
            hook_json = m.group(0)
            try:
                idx = int(hook.get("photo") or 0)
            except (TypeError, ValueError):
                idx = 0
            problems = check(hook, script_text, used_names)
            if not 1 <= idx <= len(cands):
                problems.append(f"photo must be a number from 1 to {len(cands)}")
            elif rejected is not None and any("who is not in this episode" in p for p in problems):
                rejected.add(idx)
            if not problems:
                hook["photo"] = idx
                return hook
        print(f"[prism-thumb] 문구 검사 실패({attempt + 1}/3): {problems}")
        msgs += [{"role": "assistant", "content": [{"text": hook_json}]},
                 {"role": "user", "content": [{"text": "Fix these problems and return the JSON again:\n- " + "\n- ".join(problems)}]}]
    return None


# ── 3. 그리기 ────────────────────────────────────────────────────────────────

def detect(im: Image.Image) -> list[tuple]:
    """지킬 상자들(0~1 비율 l,t,r,b, 무게). 얼굴·사람 머리 3, 사람 상체 1, 물체 0.6. 실패하면 예외."""
    small = im.copy()
    small.thumbnail((1000, 1000))
    buf = io.BytesIO()
    small.save(buf, "JPEG", quality=90)
    data = buf.getvalue()
    rk = boto3.client("rekognition", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    boxes = []
    for f in rk.detect_faces(Image={"Bytes": data})["FaceDetails"]:
        b = f["BoundingBox"]
        if f["Confidence"] < 80 or b["Width"] * b["Height"] < 0.002:
            continue
        pad = 0.35
        boxes.append((b["Left"] - b["Width"] * pad, b["Top"] - b["Height"] * pad,
                      b["Left"] + b["Width"] * (1 + pad), b["Top"] + b["Height"] * (1 + pad), 3.0))
    for lab in rk.detect_labels(Image={"Bytes": data}, MaxLabels=30, MinConfidence=75)["Labels"]:
        for ins in lab.get("Instances", []):
            b = ins["BoundingBox"]
            area = b["Width"] * b["Height"]
            if area > 0.6 or area < 0.01:
                continue
            if lab["Name"] == "Person":
                # 눈을 감은 얼굴은 얼굴 찾기가 놓치므로 사람 상자의 머리 쪽도 강하게 지킨다
                boxes.append((b["Left"], b["Top"], b["Left"] + b["Width"], b["Top"] + b["Height"] * 0.35, 3.0))
                boxes.append((b["Left"], b["Top"], b["Left"] + b["Width"], b["Top"] + b["Height"] * 0.7, 1.0))
            else:
                boxes.append((b["Left"], b["Top"], b["Left"] + b["Width"], b["Top"] + b["Height"], 0.6))
    return boxes


def _center(boxes, nw, nh):
    if not boxes:
        return nw / 2, nh / 2
    wsum = sum(b[4] for b in boxes)
    return (sum((b[0] + b[2]) / 2 * b[4] for b in boxes) / wsum * nw,
            sum((b[1] + b[3]) / 2 * b[4] for b in boxes) / wsum * nh)


def _cover(im, W, H, boxes):
    iw, ih = im.size
    s = max(W / iw, H / ih)
    nw, nh = round(iw * s), round(ih * s)
    cx, cy = _center(boxes, nw, nh)
    x0 = int(min(max(cx - W / 2, 0), nw - W))
    y0 = int(min(max(cy - H / 2, 0), nh - H))
    out = im.resize((nw, nh), Image.LANCZOS).crop((x0, y0, x0 + W, y0 + H))
    return out, [(b[0] * nw - x0, b[1] * nh - y0, b[2] * nw - x0, b[3] * nh - y0, b[4]) for b in boxes]


# (배율, 붙이는 쪽, 벌점) — 1.0은 꽉 채워 자르기, 그보다 작으면 사진을 멀리 놓고 빈 곳은 흐린 같은 사진
ZOOMS = [(1.0, "mid", 0.0), (0.8, "start", 0.15), (0.8, "end", 0.15), (0.65, "start", 0.3), (0.65, "end", 0.3)]


def _place(im, W, H, boxes, z, anchor):
    if z >= 1.0:
        return _cover(im, W, H, boxes)
    bg, _ = _cover(im, W, H, [])
    # 빈 곳은 흐리고 어둡게 — 밝은 사진이면 붙인 사진 옆이 흰 상자처럼 보였다(2026-11-30 SG8)
    bg = Image.blend(bg.filter(ImageFilter.GaussianBlur(28)), Image.new("RGB", (W, H), (8, 10, 16)), 0.7)
    iw, ih = im.size
    s = max(W / iw, H / ih) * z
    nw, nh = round(iw * s), round(ih * s)
    cx, cy = _center(boxes, nw, nh)
    big = im.resize((nw, nh), Image.LANCZOS)

    def axis(n, C, c):
        if n >= C:
            return int(min(max(c - C / 2, 0), n - C)), 0, C
        return 0, (0 if anchor == "start" else (C - n if anchor == "end" else (C - n) // 2)), n

    ox, px, cw = axis(nw, W, cx)
    oy, py, ch = axis(nh, H, cy)
    # 붙인 사진 가장자리를 부드럽게 — 화면 안쪽으로 난 경계만 흐린다
    feather = int(min(W, H) * 0.06)
    mx, my = Image.new("L", (cw, ch), 255), Image.new("L", (cw, ch), 255)
    dx, dy = ImageDraw.Draw(mx), ImageDraw.Draw(my)
    for i in range(feather):
        a = int(255 * i / feather)
        if px > 0:
            dx.line((i, 0, i, ch), fill=a)
        if px + cw < W:
            dx.line((cw - 1 - i, 0, cw - 1 - i, ch), fill=a)
        if py > 0:
            dy.line((0, i, cw, i), fill=a)
        if py + ch < H:
            dy.line((0, ch - 1 - i, cw, ch - 1 - i), fill=a)
    mask = ImageChops.multiply(mx, my)
    bg.paste(big.crop((ox, oy, ox + cw, oy + ch)), (px, py), mask)
    return bg, [(b[0] * nw - ox + px, b[1] * nh - oy + py, b[2] * nw - ox + px, b[3] * nh - oy + py, b[4]) for b in boxes]


def _fit(text, max_w, max_size, min_size=40):
    size = max_size
    while size > min_size:
        f = ImageFont.truetype(ANTON, size)
        if f.getbbox(text)[2] <= max_w:
            return f
        size -= 4
    return ImageFont.truetype(ANTON, min_size)


# 줄바꿈(2026-11-30): 뜻 덩어리를 깨지 않는다. 앞말에 붙는 말(숫자 뒤 단위)과 뒷말에 붙는 말(전치사·관사·통화 기호)
# 사이에서는 끊지 않고, 줄 수는 가장 적게, 줄 길이는 고르게 — "SOUTH AFRICA / MISSES OUT ON F1"처럼.
_GLUE_NEXT = {"A", "AN", "THE", "OF", "TO", "IN", "ON", "AT", "BY", "FOR", "WITH", "FROM", "AND", "OR", "VS", "VS.",
              "INTO", "OVER", "UNDER", "PER", "NO", "NOT", "UP", "DOWN", "MORE", "LESS", "ITS", "THEIR"}
_GLUE_PREV = re.compile(r"^(MILLION|BILLION|TRILLION|THOUSAND|PERCENT|%|X|TIMES|PCT|WON|DOLLARS?|YEN|YUAN)[,.!?]?$")
_BREAK_BEFORE = {"TO", "FOR", "IN", "ON", "AT", "BY", "WITH", "FROM", "AS", "AFTER", "BEFORE", "WHILE", "OVER", "VS", "VS."}


def _can_break(words, i):
    """words[i-1]와 words[i] 사이에서 끊어도 되는가."""
    a, b = words[i - 1].upper(), words[i].upper()
    if a in _GLUE_NEXT or re.fullmatch(r"[₩$€£]", a):
        return False
    if _GLUE_PREV.match(b) and re.search(r"\d", a):
        return False
    # 숫자 뒤 단어는 그 숫자의 단위("2.4 GIGAWATTS", "11 DAYS"). 숫자가 쉼표·물음표로 끝나면 끊어도 된다("1973, / NOT 1977").
    if re.search(r"\d[%xX]?$", a) and re.match(r"[A-Z]", b):
        return False
    return True


def _break_lines(text, font, max_w, max_lines=3):
    """가장 적은 줄 수로 max_w에 맞추고, 같은 줄 수면 길이가 고르고 앞이 짧지 않으며 전치사 앞에서 끊긴 것을 고른다.
    맞는 나눔이 없으면 None."""
    words = text.split()
    if not words:
        return []
    n = len(words)
    width = lambda ws: font.getbbox(" ".join(ws))[2]
    for count in range(1, min(max_lines, n) + 1):
        best = None
        for cuts in itertools.combinations(range(1, n), count - 1):
            if not all(_can_break(words, c) for c in cuts):
                continue
            bounds = (0,) + cuts + (n,)
            parts = [words[bounds[j]:bounds[j + 1]] for j in range(count)]
            ws = [width(p) for p in parts]
            if max(ws) > max_w:
                continue
            score = (max(ws) - min(ws)) / max_w
            score += sum(0.15 for j in range(1, count) if ws[j - 1] < ws[j] * 0.45)  # 윗줄만 짧게 남지 않게
            score += sum(0.4 for p in parts if len(p) == 1 and len(p[0]) <= 3 and count > 1)  # 짧은 한 단어 줄
            score -= sum(0.1 for c in cuts if words[c].upper() in _BREAK_BEFORE)
            if best is None or score < best[0]:
                best = (score, [" ".join(p) for p in parts])
        if best:
            return best[1]
    return None


def _layout(hook, W, H, vertical, k):
    """글자 덩어리 → (줄 목록[(글, 글꼴, 태그 여부)], 줄 높이들, 폭, 높이, 줄 간격, 여백)."""
    m = int(W * 0.06)
    max_w = int((W - 2 * m if vertical else W * 0.56) * k)
    lines = []
    kicker = (hook.get("kicker") or "").strip().upper()
    head = (hook.get("headline") or "").strip().upper()
    tag = (hook.get("tag") or "").strip()
    if kicker:
        # 세로판 키커는 85% 밑으로 줄이지 않는다 — 휴대폰에서 57px 키커는 읽히지 않았다(11/30 SG5)
        kf = ImageFont.truetype(ANTON, int(H * (0.05 * max(k, 0.85) if vertical else 0.105 * k)))
        parts = _break_lines(kicker, kf, max_w) or _break_lines(kicker, kf, max_w, max_lines=6) or [kicker]
        lines += [(p, kf, False) for p in parts]
    hmax = int(H * (0.14 if vertical else 0.30) * k)
    hf = _fit(head, max_w, hmax)
    # 세로판은 폭이 좁아 한 줄 헤드라인이 작아진다 — 조금이라도 덜 크면 두 줄을 먼저 시도한다(2026-11-30)
    if hf.size < hmax * (0.9 if vertical else 0.62) and " " in head:
        # 두 줄로 나눠 크게 — 글꼴을 키워 가며 뜻 덩어리대로 두 줄에 맞는 가장 큰 크기를 찾는다
        two = None
        # 헤드라인이 금액 하나뿐이면 숫자와 단위를 두 줄로 쌓는다("₩16.1 / TRILLION") — 숫자가 가장 크게 보인다
        amount = re.fullmatch(r"([₩$]?\d[\d.,]*)\s+(MILLION|BILLION|TRILLION)(\??)", head)
        for size in range(hmax, hf.size, -4):
            f = ImageFont.truetype(ANTON, size)
            parts = ([amount.group(1), amount.group(2) + amount.group(3)] if amount
                     and max(f.getbbox(amount.group(1))[2], f.getbbox(amount.group(2) + amount.group(3))[2]) <= max_w
                     else None) or _break_lines(head, f, max_w, max_lines=2)
            if parts and len(parts) == 2:
                two = (f, parts)
                break
        if two and two[0].size >= hf.size * 1.2:  # 두 줄로 나눠도 20% 이상 커지지 않으면 한 줄이 낫다
            lines += [(p, two[0], False) for p in two[1]]
        else:
            lines.append((head, hf, False))
    else:
        lines.append((head, hf, False))
    if tag:
        lines.append((tag, ImageFont.truetype(SANS, int(H * (0.022 if vertical else 0.048) * max(k, 0.85))), True))
    gap = int(H * 0.008)
    heights = [f.getbbox(t)[3] - f.getbbox(t)[1] for t, f, _ in lines]
    total_h = sum(heights) + gap * (len(lines) - 1) + (int(H * 0.012) if tag else 0)
    return lines, heights, max(f.getbbox(t)[2] for t, f, _ in lines), total_h, gap, m


def _overlap(box, prot):
    l, t, r, b = box
    return sum(max(0, min(r, pr) - max(l, pl)) * max(0, min(b, pb) - max(t, pt)) * w for pl, pt, pr, pb, w in prot)


def render(im: Image.Image, prot01: list[tuple], hook: dict, W: int, H: int, vertical: bool) -> bytes:
    best = None
    for z, anchor, zp in ZOOMS:
        img_z, prot = _place(im, W, H, prot01, z, anchor)
        for k in (1.0, 0.9, 0.8, 0.7, 0.6):
            lines, heights, bw, bh, gap, m = _layout(hook, W, H, vertical, k)
            mt = int(H * 0.11) if vertical else m  # 쇼츠 탭이 위아래를 잘라 보여 준다(2026-11-25 실측 약 8%)
            # 세로판은 쇼츠 첫 장면 표지로도 쓴다(2026-11-30). 피드 재생 화면은 아래 약 20%를 제목·버튼이 가린다.
            mb = int(H * 0.22) if vertical else m
            xs = [m] if vertical else [m + (W - 2 * m - bw) * f / 8 for f in range(9)]
            ys = [mt + max(0, H - mt - mb - bh) * f / 12 for f in range(13)]
            for x in xs:
                for y in ys:
                    ov = _overlap((x, y, x + bw, y + bh), prot) / (W * H)
                    edge = min(x - m, W - m - bw - x) / W + min(y - mt, H - mb - bh - y) / H
                    # 세로판은 위아래로 옮길 자리가 넉넉하니 글자를 줄이기보다 옮긴다(11/30 SG5 키커가 작아짐)
                    score = ov * 40 + (1 - k) * (3.0 if vertical else 1.2) + edge * 0.6 + zp
                    if best is None or score < best[0]:
                        best = (score, int(x), int(y), lines, heights, bw, bh, gap, img_z, prot)
    _, x, y, lines, heights, bw, bh, gap, img, prot = best
    right = (not vertical) and x + bw / 2 > W / 2
    # 글자 주변만 어둡게, 얼굴·사람 머리 자리는 빼고
    pad_x, pad_y = int(W * 0.07), int(H * 0.07)
    shade = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shade).rectangle((x - pad_x, y - pad_y, x + bw + pad_x, y + bh + pad_y), fill=215)  # 글자 많은 사진(시세판 등) 위에서도 읽히게(2026-11-30 175→215)
    shade = shade.filter(ImageFilter.GaussianBlur(int(min(W, H) * 0.09)))
    keep = Image.new("L", (W, H), 0)
    kd = ImageDraw.Draw(keep)
    for b in prot:
        if b[4] >= 3.0:
            kd.rectangle(b[:4], fill=255)
    keep = keep.filter(ImageFilter.GaussianBlur(int(min(W, H) * 0.03)))
    shade = ImageChops.multiply(shade, ImageOps.invert(keep))
    img = Image.composite(Image.new("RGB", (W, H), (8, 10, 16)), img, shade)
    txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(txt)
    cy = y
    for (t, f, is_tag), h in zip(lines, heights):
        if is_tag and cy != y:
            cy += int(H * 0.012)
        tw = f.getbbox(t)[2]
        td.text(((x + bw - tw) if right else x, cy - f.getbbox(t)[1]), t, font=f, fill=INK + (255,))
        cy += h + gap
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh.paste((0, 0, 0, 150), mask=txt.split()[3].filter(ImageFilter.GaussianBlur(6)))
    out = Image.alpha_composite(Image.alpha_composite(img.convert("RGBA"), sh), txt).convert("RGB")
    buf = io.BytesIO()
    out.save(buf, "JPEG", quality=92)
    return buf.getvalue()


# ── 묶음 ─────────────────────────────────────────────────────────────────────

def make(s3, work_dir: Path, *, article: str, script_text: str, title: str, day: dt.date, job_id: str) -> dict | None:
    """썸네일 두 장을 만든다 → {"h": Path, "v": Path, "hook": dict} 또는 None(못 만듦). 예외를 내지 않는다."""
    if not enabled():
        return None
    try:
        cands = candidates(article, day)
        used = _used_today(s3, day, job_id)
        used_fp = [u["fp"] for u in used if "fp" in u]
        prev = [f"- {u.get('kicker', '')} / {u.get('headline', '')} / {u.get('tag', '')}"
                + (f" | photo: {u['caption'][:80]}" if u.get("caption") else "") for u in used]
        used_names = tuple(n.strip() for u in used for n in (u.get("tag") or "").split("·") if n.strip())
        pool = []
        for c in cands:
            try:
                raw = _download(c["url"])
                fp = fingerprint(raw)
            except Exception as e:  # noqa: BLE001
                print(f"[prism-thumb] 사진 받기 실패(건너뜀): {c['url']} {e}")
                continue
            pool.append({**c, "raw": raw, "fp": fp})
        fresh = [c for c in pool if not any(_same_photo(c["fp"], u) for u in used_fp)]
        pool = fresh or pool
        pool = [_prepare(c) for c in pool]
        clean = [c for c in pool if not c["heavy"]]
        # 글자 없는 사진이 2장 이상일 때만 거른다 — 1장만 남으면 주제와 안 맞는 사진이라도 골라야 해 실패했다(11/30 PG4)
        pool = (clean if len(clean) >= 2 else pool)[:MAX_CANDIDATES]
        if not pool:
            print("[prism-thumb] 후보 사진 없음 — 썸네일 건너뜀")
            return None
        rejected: set[int] = set()
        hook = choose(script_text, title, pool, [_small_jpeg(c["raw"]) for c in pool], prev, used_names, rejected)
        if hook is None and rejected:
            # 영상에 안 나오는 인물 사진만 계속 골라 실패하면 그 사진을 빼고 한 번 더(2026-12-03 SG2·PG1)
            rest = [c for n, c in enumerate(pool, 1) if n not in rejected]
            print(f"[prism-thumb] 영상에 없는 인물 사진 {len(rejected)}장 빼고 다시 고름 — 남은 사진 {len(rest)}장")
            if rest:
                pool = rest
                hook = choose(script_text, title, pool, [_small_jpeg(c["raw"]) for c in pool], prev, used_names)
        if hook is None:
            print("[prism-thumb] 문구 검사를 통과하지 못함 — 썸네일 건너뜀")
            return None
        pick = pool[hook["photo"] - 1]
        im = Image.open(io.BytesIO(pick["raw"])).convert("RGB")
        try:
            prot = detect(im)
        except Exception as e:  # noqa: BLE001 — 얼굴 위치를 모르면 가릴 수 있으니 만들지 않는다
            print(f"[prism-thumb] 얼굴 찾기 실패 — 썸네일 건너뜀: {e}")
            return None
        if pick["heavy"]:
            im = _soften_text(im, pick.get("text") or [])
        out = {"hook": hook, "photo_url": pick["url"]}
        for sfx, W, H, vertical in (("h", 1280, 720, False), ("v", 1080, 1920, True)):
            path = work_dir / f"thumb_{sfx}.jpg"
            path.write_bytes(render(im, prot, hook, W, H, vertical))
            out[sfx] = path
        s3.put_object(Bucket=CMS_MEDIA_BUCKET, Key=f"media/prism-thumb/{day:%Y%m%d}/{job_id}.json",
                      ContentType="application/json",
                      Body=json.dumps({"fp": pick["fp"], "kicker": hook.get("kicker", ""), "headline": hook.get("headline", ""),
                                       "tag": hook.get("tag", ""), "photo_url": pick["url"], "caption": pick["caption"]},
                                      ensure_ascii=False).encode("utf-8"))
        print(f"[prism-thumb] {hook.get('kicker')} / {hook.get('headline')} / {hook.get('tag')} — 사진 {pick['caption'][:40]}")
        return out
    except Exception as e:  # noqa: BLE001 — 썸네일 실패가 영상 공개를 막으면 안 된다
        print(f"[prism-thumb] 썸네일 만들기 실패(무시): {e!r}")
        return None
