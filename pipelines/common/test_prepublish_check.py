from prepublish_check import check_post, overstated_pairs, passages, plain_text, raw_marks, report

ARTICLE = ("양사는 이의신청이나 행정소송 등 불복 절차를 검토할 수 있다. 공정위는 지난달 결합을 승인했다.\n"
           "내년 선박 발주량은 올해보다 27.8% 감소할 것으로 전망된다.")


def test_paired_marks_are_emphasis_and_only_broken_ones_are_reported():
    assert raw_marks("노조법 ==28조== 개정과 **핵심**") == []
    assert raw_marks("==**겹친**== 표시") == []
    assert raw_marks("노조법 ==28조 개정") == ["노조법 ==28조 개정"]
    assert raw_marks("==두 줄에\n걸친== 표시")
    assert plain_text("노조법 ==28조== **개정**") == "노조법 28조 개정"


def test_marks_baked_into_pictures_are_reported_even_when_paired():
    assert raw_marks("==28조==") == []
    assert raw_marks("==28조==", baked=True)


def test_possibility_must_not_become_fact():
    found = overstated_pairs("양사는 행정소송 등 불복 절차를 준비하고 있습니다. 공정위는 지난달 결합을 승인했습니다.", ARTICLE)
    assert [(p.output, p.source) for p in found] == [
        ("양사는 행정소송 등 불복 절차를 준비하고 있습니다.", "양사는 이의신청이나 행정소송 등 불복 절차를 검토할 수 있다.")]
    assert overstated_pairs("양사는 행정소송 등 불복 절차를 검토할 수 있습니다.", ARTICLE) == []


def _post():
    return {
        "headline": "불복 절차", "subtitle": None,
        "body_inline": {"body": [], "lenses": [
            {"label": "레터", "question": "불복 절차", "bullets": [], "paragraphs": ["양사는 행정소송 등 불복 절차를 준비하고 있습니다.", "노조법 ==28조== 개정"]},
            {"label": "웹툰", "images": [{"caption": "펭귄　==내년== 선박 발주량은 27.8% 감소합니다", "penguin": {"quiz": {"question": "==퀴즈", "choices": ["가", "나"], "answer": "답"}}}]},
            {"label": "팟캐스트", "transcript": "노조법 ==28조== 이야기"},
            {"label": "영상", "transcript": "양사는 행정소송 등 불복 절차를 준비하고 있습니다."},
        ]},
    }


def test_every_format_is_checked_and_nothing_is_changed():
    post = _post()
    before = repr(post)
    found = check_post(post, ARTICLE)
    assert repr(post) == before
    assert [p["format"] for p in found["overstated"]] == ["레터", "웹툰", "영상"]
    assert [m["format"] for m in found["marks"]] == ["웹툰"]
    text = report(found)
    assert "원문: 양사는 이의신청이나 행정소송 등 불복 절차를 검토할 수 있다." in text
    assert report({"marks": [], "overstated": []}) == ""
    assert report(check_post(post, "")).startswith("강조 기호")


def test_incomplete_post_does_not_crash():
    assert passages({}) == []
    assert check_post({"headline": "제목", "body_inline": None}, "") == {"marks": [], "overstated": []}
