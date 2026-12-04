"""PRISM 썸네일(prism_thumbnail) — 문구 검사·같은 날 기록 읽기·그리기. AWS·AI는 부르지 않는다."""
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
sys.path.insert(0, str(Path(__file__).parent))

from PIL import Image  # noqa: E402

import prism_thumbnail as pt  # noqa: E402

SCRIPT = ("Foreign investors have sold 223 trillion won of Korean shares this year. "
          "Jensen Huang returned as Nvidia CEO after 11 days. Samsung Electronics and SK Hynix took 85 percent. "
          "The KOSPI fell to 4,300 at one point.")


def test_numbers_must_appear_in_script():
    assert pt.check({"kicker": "FOREIGN SELLING", "headline": "₩223 TRILLION", "tag": ""}, SCRIPT) == []
    assert pt.check({"kicker": "KOSPI FLOOR?", "headline": "4,300?", "tag": ""}, SCRIPT) == []  # 쉼표 무시
    # "1"은 "11" 속에, "4"는 "4,300" 속에만 있다 — 숫자 일부로 맞추면 안 된다
    problems = pt.check({"kicker": "", "headline": "1 IN 4?", "tag": ""}, SCRIPT)
    assert any('"1"' in p for p in problems) and any('"4"' in p for p in problems)
    # 소수점 뒤를 떼어 낸 반올림도 안 된다
    assert pt.check({"headline": "223 TRILLION"}, "They sold 223.3 trillion won.") != []
    assert pt.check({"headline": "₩223.3 TRILLION"}, "They sold 223.3 trillion won.") == []
    assert pt.check({"headline": "6.32%"}, "The index rose 6.32 percent.") == []


def test_number_words_are_rejected():
    assert pt.check({"kicker": "BACK AFTER", "headline": "ELEVEN DAYS", "tag": ""}, SCRIPT) == [
        "write numbers as digits, as in the script"]


def test_tens_and_hundreds_words_are_rejected():
    # 11/28·11/30 실제로 빠져나간 표현
    for headline in ("THIRTY PERCENT", "TWENTY PERCENT?", "FORTY-FIVE DAYS", "ONE HUNDRED"):
        assert "write numbers as digits, as in the script" in pt.check({"headline": headline}, SCRIPT), headline


def test_units_and_fold_words_are_allowed():
    s = "Foreign investors sold 223 trillion won and the market halved, a fivefold drop."
    assert pt.check({"kicker": "FOREIGN SELLING", "headline": "₩223 TRILLION"}, s) == []
    assert pt.check({"kicker": "FIVEFOLD DROP", "headline": "HALVED"}, s) == []


def test_money_needs_matching_currency_symbol():
    # 11/30 "16.1 TRILLION"·"11.2 TRILLION" — 영어권 시청자가 원인지 달러인지 알 수 없었다
    assert any("currency symbol" in p for p in pt.check({"headline": "223 TRILLION"}, SCRIPT))
    assert any("do not use $" in p for p in pt.check({"headline": "$223 TRILLION"}, SCRIPT))
    assert any("do not use ₩" in p for p in pt.check({"headline": "₩540 BILLION"}, "Korea pledged $540 billion."))
    assert pt.check({"headline": "$540 BILLION"}, "Korea pledged $540 billion.") == []
    assert pt.check({"kicker": "NEW HOMES", "headline": "1.2 MILLION HOMES"}, "Seoul plans 1.2 million homes.") == []


def test_company_already_used_today_is_rejected():
    # 11/30 한화가 SG3·PG1 두 편에 나왔다
    problems = pt.check({"headline": "11 DAYS", "tag": "Nvidia · Jensen Huang"}, SCRIPT, used_names=("Nvidia",))
    assert problems == ['"Nvidia" is already on another thumbnail today — pick a different angle']
    # 태그가 아니라 키커에 나와도 같다(SG3 "HANWHA'S ..." 다음 PG1 "HANWHA UNIT")
    problems = pt.check({"kicker": "NVIDIA'S RETURN", "headline": "11 DAYS"}, SCRIPT, used_names=("Nvidia",))
    assert problems == ['"Nvidia" is already on another thumbnail today — pick a different angle']
    s = "Hanwha Solutions raised 680 billion won. A Hanwha unit sold a 1 trillion won stake."
    assert pt.check({"kicker": "HANWHA UNIT STAKE", "headline": "₩1 TRILLION"}, s, used_names=("Hanwha Solutions",)) == [
        '"Hanwha Solutions" is already on another thumbnail today — pick a different angle']
    assert pt.check({"kicker": "NVIDIAN RETURN", "headline": "11 DAYS"}, "Nvidian came back after 11 days.",
                    used_names=("Nvidia",)) == []


def test_vertical_text_stays_above_shorts_ui():
    im = Image.new("RGB", (1600, 1000), (90, 90, 90))
    hook = {"kicker": "HANWHA'S NET DEBT", "headline": "₩11.2 TRILLION", "tag": ""}
    out = Image.open(io.BytesIO(pt.render(im, [(0.2, 0.0, 0.8, 0.45, 3.0)], hook, 1080, 1920, True))).convert("L")
    # 아래 20%(쇼츠 피드의 제목·버튼 자리)엔 밝은 글자 픽셀이 없어야 한다(배치는 22% 여백, 글자 그림자 몫 2%)
    bottom = out.crop((0, int(1920 * 0.80), 1080, 1920))
    assert bottom.getextrema()[1] < 200


def test_tag_and_person_must_be_in_script():
    assert pt.check({"headline": "11 DAYS", "tag": "Jensen Huang · Nvidia", "person": "Jensen Huang"}, SCRIPT) == []
    problems = pt.check({"headline": "11 DAYS", "tag": "Nvidia · Seoul Economic Daily", "person": "Andrew Kang"}, SCRIPT)
    assert any("Seoul Economic Daily" in p for p in problems)
    assert any("Andrew Kang" in p for p in problems)


def test_empty_headline_is_rejected():
    assert "headline is empty" in pt.check({"kicker": "KOSPI", "headline": ""}, SCRIPT)


class FakeS3:
    def __init__(self, objects):
        self.objects = objects

    def get_object(self, Bucket, Key):  # noqa: N803
        if Key not in self.objects:
            raise Exception("AccessDenied")  # 영상 서버 역할엔 ListBucket이 없어 없는 파일도 403으로 온다
        return {"Body": io.BytesIO(json.dumps(self.objects[Key]).encode())}


def test_used_today_reads_other_jobs_from_daily_manifest():
    import datetime as dt
    day = dt.date(2026, 11, 26)
    s3 = FakeS3({
        "media/prism-auto/20261126.json": {"items": [{"job_id": "a"}, {"job_id": "b"}, {"job_id": "me"}]},
        "media/prism-thumb/20261126/a.json": {"fp": 1, "headline": "11 DAYS"},
        "media/prism-thumb/20261126/me.json": {"fp": 2, "headline": "MINE"},
        # b는 아직 썸네일을 안 만들었다
    })
    used = pt._used_today(s3, day, "me")
    assert used == [{"fp": 1, "headline": "11 DAYS"}]


def test_used_today_without_manifest_skips_check():
    import datetime as dt
    assert pt._used_today(FakeS3({}), dt.date(2026, 11, 26), "me") == []


def test_same_photo_fingerprint():
    im = Image.new("RGB", (400, 300), (30, 30, 30))
    im.paste((220, 220, 220), (0, 0, 200, 300))
    a = io.BytesIO(); im.save(a, "JPEG", quality=95)
    b = io.BytesIO(); im.resize((800, 600)).save(b, "JPEG", quality=60)  # 크기·화질만 다른 같은 사진
    assert pt._same_photo(pt.fingerprint(a.getvalue()), pt.fingerprint(b.getvalue()))


def test_render_sizes():
    im = Image.new("RGB", (1200, 800), (90, 120, 150))
    face = [(0.55, 0.15, 0.85, 0.6, 3.0)]  # 오른쪽 위 얼굴
    hook = {"kicker": "NVIDIA CEO IS BACK", "headline": "11 DAYS", "tag": "Jensen Huang · Nvidia"}
    for W, H, vertical in ((1280, 720, False), (1080, 1920, True)):
        out = Image.open(io.BytesIO(pt.render(im, face, hook, W, H, vertical)))
        assert out.size == (W, H)
        assert out.format == "JPEG"


def test_line_breaks_keep_meaning_units():
    from PIL import ImageFont
    f = ImageFont.truetype(pt.ANTON, 100)
    w = lambda t: f.getbbox(t)[2]
    # 숫자와 단위는 한 줄에, 통화 기호도 숫자와 함께
    parts = pt._break_lines("₩11.2 TRILLION", f, w("₩11.2 TRILLIO"), max_lines=2)
    assert parts is None or parts == ["₩11.2 TRILLION"]
    # 전치사로 줄이 끝나지 않고, 전치사 앞에서 끊는다
    parts = pt._break_lines("RWANDA'S F1 BET TO CREATE JOBS", f, w("RWANDA'S F1 BET TO"), max_lines=2)
    assert parts == ["RWANDA'S F1 BET", "TO CREATE JOBS"]
    # 한 줄에 들어가면 나누지 않는다
    assert pt._break_lines("NVIDIA IS BACK", f, w("NVIDIA IS BACK") + 5) == ["NVIDIA IS BACK"]
    # "UP"은 숫자에 붙는다
    parts = pt._break_lines("SHARES UP 98.8%", f, w("SHARES UP 98"), max_lines=2)
    assert parts == ["SHARES", "UP 98.8%"]
    # 숫자 뒤 단위는 목록에 없어도 붙고, 쉼표로 끝난 숫자 뒤에서는 끊긴다
    assert pt._break_lines("2.4 GIGAWATTS", f, w("2.4 GIGAWAT"), max_lines=2) is None
    assert pt._break_lines("1973, NOT 1977", f, w("1973, NOT"), max_lines=2) == ["1973,", "NOT 1977"]


def test_amount_headline_stacks_number_over_unit():
    # 11/30 SG8 "₩16.1 TRILLION"이 한 줄로 작아졌다 — 금액 하나뿐인 헤드라인은 숫자/단위 두 줄로 크게
    hook = {"kicker": "FOREIGN SELLING IN NOVEMBER", "headline": "₩16.1 TRILLION", "tag": ""}
    lines = [t for t, _, _ in pt._layout(hook, 1280, 720, False, 1.0)[0]]
    assert lines[-2:] == ["₩16.1", "TRILLION"]
    # 금액이 아닌 숫자+단위는 그대로 붙인다
    hook = {"kicker": "", "headline": "2.4 GIGAWATTS", "tag": ""}
    assert "2.4 GIGAWATTS" in [t for t, _, _ in pt._layout(hook, 1280, 720, False, 1.0)[0]]


def test_text_heavy_photos_are_filtered(monkeypatch):
    def fake(lines, area):
        box = {"Width": area / max(lines, 1), "Height": 1.0}
        dets = [{"Type": "LINE", "Confidence": 99, "Geometry": {"BoundingBox": box}} for _ in range(lines)]

        class R:
            def detect_text(self, Image):
                return {"TextDetections": dets}
        monkeypatch.setattr(pt.boto3, "client", lambda *a, **k: R())

    raw = io.BytesIO()
    Image.new("RGB", (64, 64)).save(raw, "JPEG")
    raw = raw.getvalue()
    fake(14, 0.14)  # 딜링룸 시세판
    assert pt._text_heavy(raw, "하나은행 딜링룸 현황판")
    fake(10, 0.04)  # 경총 그래픽
    assert pt._text_heavy(raw, "법정 정년연장 누적 적용 예시. 경총")
    fake(5, 0.06)  # 설명 없는 신문 그래픽
    assert pt._text_heavy(raw, "")
    fake(8, 0.02)  # 행사장 현수막 — 사진으로 쓸 만하다
    assert not pt._text_heavy(raw, "K-AI 얼라이언스 서울 밋업 행사")

    class Broken:
        def detect_text(self, Image):
            raise RuntimeError("AccessDenied")
    monkeypatch.setattr(pt.boto3, "client", lambda *a, **k: Broken())
    assert not pt._text_heavy(raw, "")  # 권한이 없으면 거르지 않는다


def test_vertical_headline_stacks_and_kicker_stays_readable():
    # 11/30 세로판: 폭이 좁아 "₩680 BILLION"이 한 줄로 작아졌고, 얼굴을 피해 줄이면 키커가 57px까지 작아졌다
    hook = {"kicker": "HANWHA UNIT'S 2022 RAISE", "headline": "₩680 BILLION", "tag": ""}
    lines = [t for t, _, _ in pt._layout(hook, 1080, 1920, True, 1.0)[0]]
    assert lines[-2:] == ["₩680", "BILLION"]
    small = pt._layout({"kicker": "US-BARRED NVIDIA CHIPS", "headline": "FOUND IN CHINA", "tag": ""}, 1080, 1920, True, 0.6)[0]
    assert small[0][1].size >= int(1920 * 0.05 * 0.85)


def test_graphic_text_side_is_cropped_out():
    # 11/30 SG1: 왼쪽 40%는 글자 표, 오른쪽은 로봇 손 사진 — 오른쪽만 잘라 쓴다
    def line(l, t, w, h, conf=30):
        return {"Type": "LINE", "Confidence": conf, "Geometry": {"BoundingBox": {"Left": l, "Top": t, "Width": w, "Height": h}}}
    found = [line(0.02, 0.1 * k, 0.3, 0.05) for k in range(1, 8)] + [line(0.0, 0.88, 0.4, 0.1, 99)]
    l, t, r, b = pt._text_free_band(found, 1200, 616)
    assert (t, b) == (0, 616) and 500 <= l <= 520 and r == 1200
    # 글자가 사진 전체에 퍼져 있으면(시세판) 자르지 않는다
    assert pt._text_free_band([line(0.05, 0.1, 0.9, 0.8)], 1200, 616) is None


def test_spelled_numbers_in_script_count_as_digits():
    # 11/30 PG4: 대본은 "twenty percent", 썸네일은 "20%" — 3번 모두 거절당했다
    script = "Seoul is considering a twenty percent cap. Thirty-five exchanges. SK On said one trillion won."
    assert pt.check({"kicker": "SEOUL'S 20% CAP", "headline": "35 EXCHANGES"}, script) == []
    assert pt.check({"kicker": "", "headline": "40% CAP"}, script) == ['number "40" does not appear in the script']
    assert pt.check({"kicker": "", "headline": "₩1 TRILLION", "tag": "SK On"}, script) == []


class FakeBedrock:
    """정해 둔 답을 차례로 돌려주는 가짜 AI."""
    def __init__(self, answers):
        self.answers = list(answers)

    def converse(self, **_):
        return {"output": {"message": {"content": [{"text": json.dumps(self.answers.pop(0))}]}}}


def test_choose_records_photos_of_people_not_in_script(monkeypatch):
    # 2026-12-03 SG2·PG1: 영상에 없는 인물 사진만 세 번 골라 썸네일이 빠졌다 — 걸린 사진 번호를 알려 줘야 빼고 다시 고른다
    bad = {"kicker": "", "headline": "11 DAYS", "tag": ""}
    fake = FakeBedrock([{**bad, "photo": 9}, {**bad, "photo": 1, "person": "So Byung-hoon"},
                        {**bad, "photo": 2, "person": "Kang Kyung-hoon"}])
    monkeypatch.setattr(pt, "_get_client", lambda: fake)
    cands = [{"title": "t", "caption": "c"}] * 3
    rejected = set()
    assert pt.choose(SCRIPT, "title", cands, [b""] * 3, [], (), rejected) is None
    assert rejected == {1, 2}  # 없는 번호(9)는 담지 않는다


def test_choose_passes_with_photo_of_person_in_script(monkeypatch):
    fake = FakeBedrock([{"kicker": "", "headline": "11 DAYS", "tag": "", "photo": 1, "person": "Jensen Huang"}])
    monkeypatch.setattr(pt, "_get_client", lambda: fake)
    rejected = set()
    assert pt.choose(SCRIPT, "title", [{"title": "t", "caption": "c"}], [b""], [], (), rejected)["photo"] == 1
    assert rejected == set()
