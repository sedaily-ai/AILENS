"""sedaily-lens-instagram-single — 서울경제 1면 기사를 인스타 lens.sedaily에 '사진 1장 + 본문형 캡션'으로 게시.

EventBridge 규칙 sedaily-lens-instagram-single-4x(매일 09·12·15·18시 KST)가 부른다. 한 번 부를 때 1건.
흐름: 공개 API에서 오늘 1면(paper_section="전체", display_order 순) 중 아직 안 올린 첫 기사
→ 원문 기사에서 대표 사진 설명(figcaption) 확보
→ Claude(Bedrock, LENS 비용 태그 프로필)가 사진+사진설명+레터를 보고 제목 2줄·자를 위치·캡션 작성
→ 1080x1350 JPEG(사진 + 아래 어둡게 + 제목 흰/파랑 + 오른쪽 위 LENS 로고)
→ S3 media/instagram/single/ 업로드(공개 읽기) → 그래프 API 단일 이미지 게시
→ SNS(ailens-ops-alerts) → Slack #03_lens-alarm.

수동 실행 이벤트:
  {"dry_run": true}                     만들기만(업로드·게시 안 함), 결과는 로그
  {"date": "2026-11-24"}                특정 날짜
하루 최대 MAX_PER_DAY건. 게시 기록은 S3 비공개 키(STATE_KEY)로 중복을 막는다.
"""
from __future__ import annotations

import html
import io
import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from PIL import Image, ImageDraw, ImageFont

KST = timezone(timedelta(hours=9))
HERE = Path(__file__).parent

LENS_API = "https://ailens.sedaily.ai/api/v2/posts"
GRAPH = "https://graph.facebook.com/v27.0"
IG_USER_ID = os.environ.get("IG_USER_ID", "17841439200858381")       # @lens.sedaily
S3_BUCKET = os.environ.get("S3_BUCKET", "sedaily-mbti-cms-media-dev")
S3_PREFIX = "media/instagram/single"                                   # 공개 읽기(버킷 정책 media/*)
STATE_KEY = os.environ.get("STATE_KEY", "instagram/single_posted.json")  # 비공개 — media/ 밖
TOKEN_PARAM = os.environ.get("TOKEN_PARAM", "/sedaily-lens/instagram/token")
NOTIFY_TOPIC_ARN = os.environ.get("NOTIFY_TOPIC_ARN", "")
MODEL_ID = os.environ["MODEL_ID"]                                      # LENS 비용 태그 application inference profile
MAX_PER_DAY = int(os.environ.get("MAX_PER_DAY", "4"))

FONT = HERE / "fonts" / "Pretendard-ExtraBold.otf"
FONT_SEMI = HERE / "fonts" / "Pretendard-SemiBold.otf"
LOGO = HERE / "lens-logo.png"
W, H = 1080, 1350
BLUE = (91, 141, 239)                      # 둘째 줄 강조색 — 11/24 형광 연두에서 원래 파란색으로 되돌림(11/26)
SAFE_W = 900                               # 프로필 격자(3:4)는 4:5 사진 양옆을 34px씩 자름 → 글자는 가운데 900px 안에
WEEKDAY = "월화수목금토일"
UA = {"User-Agent": "Mozilla/5.0 (sedaily-lens-instagram)"}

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
    s3.put_object(Bucket=S3_BUCKET, Key=STATE_KEY, ContentType="application/json",
                  Body=json.dumps(state, ensure_ascii=False, indent=1).encode("utf-8"))


# ── 1. 기사·사진 ────────────────────────────────────────────────────

def front_page(date: str) -> list[dict]:
    listing = http_json(f"{LENS_API}?channel=lens&limit=300")
    items = listing.get("items") or listing.get("posts") or []
    front = [p for p in items if p.get("paper_section") == "전체" and str(p.get("date", "")).startswith(date)]
    front.sort(key=lambda p: p.get("display_order") or 0)
    return front


def photo_caption(source_url: str, photo_url: str) -> str:
    """원문 기사에서 대표 사진 설명(figcaption). 못 찾으면 ''."""
    try:
        page = http_bytes(source_url).decode("utf-8", "ignore")
    except Exception:  # noqa: BLE001
        return ""
    key = re.sub(r"_[A-Z0-9]+\.\w+$", "", photo_url.split("/")[-1])   # 크기 접미사(_P1 등) 앞까지
    i = page.find(key, max(0, page.find("<figure")))
    if i < 0:
        return ""
    m = re.search(r"<figcaption[^>]*>(.*?)</figcaption>", page[i:i + 6000], re.S)
    return html.unescape(re.sub(r"<[^>]+>|\s+", " ", m.group(1))).strip() if m else ""


def photo_credit(caption: str) -> str:
    m = re.search(r"(사진(?:제공)?\s*=\s*[^\s,.]+|(?:연합뉴스|뉴스1|AP|AFP|로이터|EPA|게티이미지(?:뱅크)?)\s*$)", caption)
    if not m:
        return ""
    return "사진=" + re.sub(r"^사진(제공)?=", "", m.group(1).replace(" ", ""))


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


def no_hanja(t: str) -> str:
    """제목 글꼴(Pretendard)에 한자가 없어 네모로 깨진다 → 신문에 자주 쓰는 한자는 한글로, 나머지가 남으면 실패."""
    t = "".join(HANJA.get(c, c) for c in _hanja_words(t))
    if re.search(r"[一-鿿㐀-䶿豈-﫿]", t):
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
    그것도 없거나 제목 글꼴에 없는 글자가 남으면 실패(네모로 깨진 카드를 올리지 않는다 — 실패 기사는 다음 시간대에 건너뜀)."""
    t = _map_undrawable(fix_symbols(t))
    if hanja_undrawable(t):
        raise RuntimeError(f"제목에 그릴 수 없는 한자가 남음: {t}")
    bad = missing_glyphs(t)
    if bad:
        raise RuntimeError(f"제목에 카드 글꼴에 없는 글자({''.join(bad)})가 남음: {t}")
    return t


# ── 글꼴에 없는 글자(12/3) ──────────────────────────────────────────
# 12/3 서울경제 어썸머니 카드 "4㎿급 CDU" — ㎿(U+33BF, MW를 한 칸에 담은 기호)가 Pretendard에 없어 네모로 깨졌다(같은 카드 코드).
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
            _GLYPH_CACHE["notdef"] = shape("􏿽")                    # 사용자 정의 영역 끝 — 어느 글꼴에도 없음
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


# ── 2. 글(AI) ───────────────────────────────────────────────────────

PROMPT = """아래는 서울경제 1면 기사를 AI LENS가 정리한 내용과, 게시물에 쓸 기사 사진(첨부)·사진 설명이다.
인스타그램 '사진 1장 + 본문형 캡션' 게시물을 만들어라.

[이미지 제목] 사진 아래 크게 들어가는 2줄. 각 줄 공백 포함 14자 이내. 피드에서 손가락이 멈추게 하는 SNS 뉴스 썸네일 말투.
- 1줄은 상황·인물, 2줄은 핵심 숫자·반전·궁금증.
- 예시 톤: "5000피 붕괴에도 / 청와대 \\"증시 충격 일시적\\"", "미워도 삼전닉스! / 배당 잔치 열렸다 ㄷㄷ", "전기세 내다가 / 개인정보 다 털렸다?", "토스 북미까지 진출 / 이번엔 캐나다 뚫는다"
- 짧은 인용("..."), 물음표, ㄷㄷ 허용. 이모지 금지.
- 한자 쓰지 말 것. 기사 제목의 한자 약칭은 소리가 아니라 뜻대로 풀어 한글로: 中→중국, 美→미국, 日→일본, 北→북한, 習→시진핑, 李 대통령→이 대통령, 訪中→방중, 韓美→한미, 美中→미중 (예: "현대차 中서 고백"이 아니라 "현대차 중국서 고백").
- 사실을 과장·왜곡하지 말 것. 줄이다가 뜻이 바뀌면 안 된다(예: '첫 여성'을 '65년 만의 여성'으로 줄이면 예전에도 있었던 것처럼 읽힌다 → 금지).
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
해시태그는 쓰지 말고 hashtags 배열로 따로 5~7개 (#없이).

반드시 JSON 한 개만 출력: {"title1": "...", "title2": "...", "focus_x": 0.5, "caption": "...", "hashtags": ["..."]}

[사진 설명] %s
[기사 제목] %s
[부제] %s
[요점]
%s
[본문]
%s
"""


def write_copy(post: dict, photo: Image.Image, caption_src: str) -> dict:
    letter = next((l for l in post.get("lenses", []) if l.get("format") == "letter"), {})
    prompt = PROMPT % (caption_src or "(없음)", post["headline"], post.get("context", ""),
                       "\n".join(letter.get("bullets") or []), "\n".join(letter.get("paragraphs") or [])[:6000])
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

def make_image(photo: Image.Image, t1: str, t2: str, focus_x: float, date: str) -> Image.Image:
    bad = missing_glyphs(t1 + t2) + hanja_undrawable(t1 + t2)
    if bad:                                    # 12/3 마지막 확인: 네모로 깨질 글자가 있으면 카드를 만들지 않는다(게시 안 됨)
        raise RuntimeError(f"카드 제목에 그릴 수 없는 글자({''.join(bad)}): {t1} / {t2}")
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
    logo = Image.open(LOGO).convert("RGBA").resize((92, 92), Image.LANCZOS)
    im.paste(logo, (W - 92 - 44, 44), logo)
    size = 104
    while size > 60 and max(title_width(d, t, ImageFont.truetype(str(FONT), size), ImageFont.truetype(str(HANJA_FONT), size))
                             for t in (t1, t2)) > SAFE_W:
        size -= 2
    f = ImageFont.truetype(str(FONT), size)
    fh = ImageFont.truetype(str(HANJA_FONT), size)               # 한자 글자만(12/1)
    y2 = H - 100 - size
    y1 = y2 - size - int(size * 0.24)
    for txt, yy, col in ((t1, y1, "white"), (t2, y2, BLUE)):
        draw_title(d, W // 2, yy, txt, f, fh, col)
    # 날짜(매일 올라가므로 제목 위에 작게)
    ymd = datetime.strptime(date, "%Y-%m-%d")
    fd = ImageFont.truetype(str(FONT_SEMI), 32)
    d.text((W // 2, y1 - 26), f"{ymd.year}.{ymd.month:02d}.{ymd.day:02d} ({WEEKDAY[ymd.weekday()]})",
           font=fd, fill=(205, 210, 218), anchor="mb")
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


def publish_single(jpeg: bytes, key: str, caption: str, token: str) -> str:
    s3.put_object(Bucket=S3_BUCKET, Key=key, Body=jpeg, ContentType="image/jpeg")
    url = f"https://{S3_BUCKET}.s3.us-east-1.amazonaws.com/{urllib.parse.quote(key)}"
    c = http_json(f"{GRAPH}/{IG_USER_ID}/media", {"image_url": url, "caption": caption, "access_token": token})
    wait_ready(c["id"], token)
    media = http_json(f"{GRAPH}/{IG_USER_ID}/media_publish", {"creation_id": c["id"], "access_token": token})
    return http_json(f"{GRAPH}/{media['id']}?fields=permalink&access_token={token}").get("permalink", media["id"])


def notify(title: str, body: str) -> None:
    print(f"[알림] {title}\n{body}")
    if not NOTIFY_TOPIC_ARN:
        return
    msg = {"version": "1.0", "source": "custom",
           "content": {"textType": "client-markdown", "title": title, "description": body}}
    try:
        boto3.client("sns", region_name=NOTIFY_TOPIC_ARN.split(":")[3]).publish(
            TopicArn=NOTIFY_TOPIC_ARN, Message=json.dumps(msg, ensure_ascii=False))
    except Exception as e:  # noqa: BLE001 — 알림 실패가 게시 결과를 바꾸지 않게
        print(f"[slack] 알림 실패: {e}")


# ── 진입점 ───────────────────────────────────────────────────────────

def lambda_handler(event, context):
    event = event or {}
    date = event.get("date") or datetime.now(KST).strftime("%Y-%m-%d")
    dry_run = bool(event.get("dry_run"))

    state = load_state()
    done = state.get(date, [])
    if len(done) >= MAX_PER_DAY and not dry_run:
        print(f"{date} 이미 {len(done)}건 게시 — 오늘 몫 끝")
        return {"date": date, "skipped": "daily limit"}

    failed = state.get(f"{date}_failed", [])
    skip_ids = {d["id"] for d in done} | set(failed)          # 실패한 기사는 다음 시간대에 건너뜀(같은 기사로 계속 막히지 않게)
    todo = [p for p in front_page(date) if p["id"] not in skip_ids]
    if not todo:
        print(f"{date} 올릴 1면 기사 없음 (게시 {len(done)}건)")   # 주말 등 — 슬랙 안 보냄
        return {"date": date, "skipped": "no article"}

    p = todo[0]
    headline = p["headline"]
    try:
        post = http_json(f"{LENS_API}/{urllib.parse.quote(p['id'])}?channel=lens")["post"]
        url = post.get("photo_image_url") or post.get("cover_image_url")
        if not url:
            raise RuntimeError("기사 사진 없음")
        photo = Image.open(io.BytesIO(http_bytes(url))).convert("RGB")
        cap_src = photo_caption(post.get("source_url", ""), url) if post.get("photo_image_url") else ""
        g = write_copy(post, photo, cap_src)
        g["title1"], g["title2"] = fit_hanja(g["title1"].strip()), fit_hanja(g["title2"].strip())
        fx =min(1.0, max(0.0, float(g.get("focus_x", 0.5))))
        buf = io.BytesIO()
        make_image(photo, g["title1"].strip(), g["title2"].strip(), fx, date).save(buf, "JPEG", quality=92)
        credit = photo_credit(cap_src)
        caption = (g["caption"].strip() + "\n\n" + (credit + "\n" if credit else "") + "원문: 서울경제신문\n\n"
                   + " ".join("#" + h.lstrip("#").replace(" ", "") for h in g.get("hashtags", [])))[:2200]
        print(f"[{headline}] 제목: {g['title1']} / {g['title2']} focus_x={fx} credit={credit!r}\n{caption}")
        if dry_run:
            return {"date": date, "dry_run": True, "title": [g["title1"], g["title2"]], "caption": caption}
        slug = re.sub(r"[^0-9A-Za-z]+", "-", post.get("source_url", "").rsplit("/", 1)[-1]) or str(int(time.time()))
        link = publish_single(buf.getvalue(), f"{S3_PREFIX}/{date}/{slug}.jpg", caption, get_token())
        done.append({"id": p["id"], "link": link, "at": datetime.now(KST).strftime("%H:%M")})
        state[date] = done
        save_state(state)
        notify(f"🖼️ 인스타 1면 카드 {date} ({len(done)}/{MAX_PER_DAY})",
               f"✅ <{link}|{g['title1']} {g['title2']}>\n{headline}")
        return {"date": date, "link": link}
    except Exception as e:  # noqa: BLE001
        if not dry_run:
            state[f"{date}_failed"] = failed + [p["id"]]
            save_state(state)
        notify(f"⚠️ 인스타 1면 카드 {date} — 게시 실패", f"❌ {headline}\n{type(e).__name__}: {str(e)[:300]}")
        raise
