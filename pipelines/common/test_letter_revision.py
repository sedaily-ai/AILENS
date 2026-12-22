import importlib.util
import json
from pathlib import Path

import pytest

from letter_revision import GUIDE, apply_revision, prepare_revision
from letter_style import REPEATED_LEAD, style_problems

SOURCE = ("[원문 제목] 개정안 발표\n정부가 회의를 제안했다.\n"
          "개정안은 기간을 제한한다. 업계는 서비스 축소를 우려했다.")
LEAD = "정부가 제도 도입을 앞두고 관계 부처에 개정안을 논의하기 위한 회의를 제안했습니다."
NEW = "업계는 개정안이 시행될 경우 서비스가 축소될 수 있다고 우려했습니다."
RAW = f"[제목] 정부, 개정안 논의 회의 제안\n[리드] {LEAD}\n◾ 투표: 질문\n① 가 ② 나 ③ 다\n[핵심 요약]\n- {LEAD}"


@pytest.mark.parametrize("bad", ["{}", "[]", "broken", "[null]", '["단가 추월", "추가"]',
                                 '["HBM4 단가 상승 전망"]', '["HBM 단가가 상승한다"]',
                                 '["[제목] 가격 상승 전망"]', '["가격 상승\\n전망입니다"]'])
def test_invalid_heading(bad):
    raw = "◾ HBM 단가가 범용 D램을 앞지른다"
    rev = prepare_revision(raw, SOURCE, style_problems(raw))
    assert rev and apply_revision(raw, rev, bad) is None


def test_only_target_headings_change():
    raw = "◾ 판매량이 늘어난다\n본문\n◾ 가격이 떨어진다\nFACT_IDS: [1]"
    rev = prepare_revision(raw, SOURCE, style_problems(raw))
    assert apply_revision(raw, rev, '["판매량 증가 전망","판매가격 하락 예상"]') == (
        "◾ 판매량 증가 전망\n본문\n◾ 판매가격 하락 예상\nFACT_IDS: [1]")


def test_skip_uncertain_targets():
    for source in ("짧은 기사", SOURCE + " 정부는 보도를 반박했다."):
        assert not prepare_revision(RAW, source, [REPEATED_LEAD])
    assert not prepare_revision(RAW, SOURCE, [REPEATED_LEAD, "기타"])
    assert not prepare_revision(RAW + "\n" + RAW, SOURCE, [REPEATED_LEAD])
    assert not prepare_revision(RAW, SOURCE, ["기타"])


@pytest.fixture
def pipe(monkeypatch):
    path = Path(__file__).resolve().parents[1] / "letters" / "pipeline.py"
    spec = importlib.util.spec_from_file_location("revision_pipeline", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.setattr(module.ddb_prompt, "load_prompt", lambda _: "편집")
    monkeypatch.setattr(module, "build_content_rules", lambda: "")
    return module


@pytest.mark.parametrize("reply", [NEW, LEAD, "7일로 제한됩니다.", "잘못된 형식"])
def test_recheck_and_keep_original_on_failure(pipe, tmp_path, reply):
    calls = []
    source = tmp_path / "source.txt"
    source.write_text(SOURCE)

    def generate(guide, message, **kwargs):
        calls.append(guide)
        if len(calls) == 1:
            return RAW + '\nLENS_VISUALS: [{"type":"compare"}]'
        return json.dumps([reply])

    pipe.call_text = generate
    visuals = []
    result = pipe.run_article("draft", str(source), tmp_path, local_edit=True, visual_out=visuals)
    assert len(calls) == 2 and calls[-1] == GUIDE
    assert result.read_text().strip() == (RAW.replace(LEAD, NEW, 1) if reply == NEW else RAW)
    assert visuals == [{"type": "compare"}]


def test_hard_error_still_rewrites(pipe, tmp_path):
    source = tmp_path / "source.txt"
    source.write_text(SOURCE)
    calls = []

    def generate(guide, message, **kwargs):
        calls.append(guide)
        return RAW.replace(LEAD, "매출이 999조 원입니다.")

    pipe.call_text = generate
    with pytest.raises(ValueError):
        pipe.run_article("draft", str(source), tmp_path, local_edit=True)
    assert len(calls) == 2 and GUIDE not in calls


def test_lead_overlap_with_later_section_only_in_experiment(pipe):
    from letter_revision import BODY_REPEAT, overlap_locations

    lead = "개정안이 시행될 경우 서비스가 축소될 것이라며 비대면 진료 스타트업들이 우려하고 있습니다."
    later = "비대면 진료 스타트업들은 개정안이 시행될 경우 서비스가 축소될 것이라고 주장하고 있습니다."
    raw = f"[리드] {lead}\n◾ 적용 조건\n기간을 제한합니다.\n◾ 업계 반응\n{later}\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert overlap_locations(raw, SOURCE) == [(0, 2)]
    assert not any(pipe.check_draft(raw, SOURCE))
    assert pipe.check_draft(raw, SOURCE, local_edit=True) == ([], [BODY_REPEAT])
    rev = prepare_revision(raw, SOURCE, [BODY_REPEAT])
    assert later in rev.message and "투표" not in rev.message
    pipe.call_text = lambda *a, **kw: json.dumps([lead])
    assert pipe.revise_once(raw, SOURCE, rev) is None


def test_distinct_numbers_and_non_prose_are_not_repetition():
    from letter_revision import overlap_locations

    raw = f"[리드] {LEAD}\n◾ 비교\n올해 10%로 {LEAD}\n내년 20%로 {LEAD}\n◾ 투표: {LEAD}\n[용어]\n{LEAD}"
    assert not overlap_locations(raw, SOURCE)
    raw = raw.replace("내년 20%", "올해 10%")
    assert overlap_locations(raw, SOURCE) == [(1, 2)]
    assert not overlap_locations(raw, "정부는 보도를 반박했다.")
    assert not overlap_locations(raw, "서울경제가 타이거리서치에 의뢰했다.")


def test_price_scope_and_repair(pipe):
    from letter_revision import PRICE_SCOPE, vague_headings

    title = "장기공급계약 확대로 가격 안정화"
    detail = "현물가격이 떨어져도 계약 가격은 변화가 없습니다."
    raw = f"◾ {title}\n{detail}\n◾ 투표: 질문\n① 가 ② 나 ③ 다"
    assert not vague_headings(raw.replace("현물가격", "수요"))
    assert not vague_headings(raw.replace("계약 가격", "판매량"))
    assert pipe.check_draft(raw, SOURCE, local_edit=True) == ([], [PRICE_SCOPE])
    rev = prepare_revision(raw, SOURCE, [PRICE_SCOPE])
    for bad in ("공급 계약 확대의 영향", "장기 계약으로 가격 안정화", "현물가 하락에도 가격 안정"):
        pipe.call_text = lambda *a, **kw: json.dumps([bad])
        assert pipe.revise_once(raw, SOURCE, rev) is None
    good = "현물가 하락에도 계약가격은 안정세"
    pipe.call_text = lambda *a, **kw: json.dumps([good])
    assert pipe.revise_once(raw, SOURCE, rev) == raw.replace(title, good)
