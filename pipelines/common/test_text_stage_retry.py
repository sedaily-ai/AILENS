"""1단계(레터·팟캐스트) 탈락 줄이기 — 2026-12-07.

- 금지 화자 표현은 낱말로만 본다("규제가·세제가"는 통과, "제가"는 반려).
- 오프닝 의문형은 "~가요./~나요."도 질문으로 본다.
- 레터·팟캐스트는 검사에서 떨어지면 반려 이유를 붙여 한 번 더 쓴다. 두 번째도 떨어지면 예전과 같은 문구로 보류한다.

letters/·podcast/ 폴더에는 CI 테스트 단계가 없어 여기(common)에서 두 모듈을 파일 경로로 불러 시험한다.
"""
import importlib.util
from pathlib import Path

import pytest

from claim_guard import podcast_script_issues

ROOT = Path(__file__).resolve().parent.parent


def _load(rel: str, name: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _podcast(body: str, opening: str = "금리는 내렸는데 왜 이자는 그대로일까요?") -> str:
    return (f"{opening}\n\n같은 뉴스, 네 가지 시선. AILENS입니다.\n\n" + body + "가" * 700
            + "\n\n같은 뉴스, 네 가지 시선. AILENS였습니다.")


# ── 검사 오탐 ──

@pytest.mark.parametrize("word", ["규제가", "세제가", "문제가", "경제가", "최저는"])
def test_words_ending_in_speaker_syllables_are_not_first_person(word):
    assert not [i for i in podcast_script_issues(_podcast(f"이번 {word} 핵심입니다. ")) if "금지 화자" in i]


@pytest.mark.parametrize("text", ["제가 보기엔 중요합니다. ", "이 대목은 제가 주목한 부분입니다. ", "여러분께 전합니다. ", "(저는 이렇게 봅니다.) "])
def test_real_first_person_is_still_rejected(text):
    assert any("금지 화자" in i for i in podcast_script_issues(_podcast(text)))


@pytest.mark.parametrize("opening", ["공항에서 화장품을 버려 본 적 있으신가요.", "왜 그대로일까요.", "정말 그런가요?", "이게 맞나요."])
def test_polite_question_endings_count_as_question(opening):
    assert not [i for i in podcast_script_issues(_podcast("본문입니다. ", opening=opening)) if "의문형" in i]


def test_statement_opening_is_still_rejected():
    assert any("의문형" in i for i in podcast_script_issues(_podcast("본문입니다. ", opening="오늘은 금리 이야기입니다.")))


# ── 재작성 ──

ARTICLE = "회사는 11조 6854억 원을 투자한다. 주가는 3.22% 내렸다."
GOOD_LETTER = "투자 규모는 11조 6854억 원입니다. 주가는 3.22% 내렸습니다.\n◾ 투표: 어떤 정보를 먼저 보십니까\n① 투자 규모 ② 주가 ③ 둘 다"
BAD_LETTER = "투자 규모는 11.6854조 원입니다."


class _Calls:
    def __init__(self, replies):
        self.replies, self.messages = list(replies), []

    def __call__(self, system, user, **kw):
        self.messages.append(user)
        return self.replies.pop(0)


def _letters(monkeypatch, replies):
    mod = _load("letters/pipeline.py", "letters_pipeline_retry_test")
    calls = _Calls(replies)
    monkeypatch.setattr(mod, "call_text", calls)
    monkeypatch.setattr(mod.ddb_prompt, "load_prompt", lambda category: "지침")
    return mod, calls


def _article(tmp_path):
    p = tmp_path / "a.txt"
    p.write_text(ARTICLE, encoding="utf-8")
    return str(p)


def test_letter_rewrites_once_with_reason_then_passes(tmp_path, monkeypatch):
    mod, calls = _letters(monkeypatch, [BAD_LETTER, GOOD_LETTER])
    out = mod.run_article("n", _article(tmp_path), tmp_path)
    assert out.read_text(encoding="utf-8") == GOOD_LETTER
    assert len(calls.messages) == 2
    assert "반려된 이유" in calls.messages[1] and "11.6854:krw_jo" in calls.messages[1]
    assert "반려된 이유" not in calls.messages[0]


def test_letter_gives_up_after_two_attempts_with_old_message(tmp_path, monkeypatch):
    mod, calls = _letters(monkeypatch, [BAD_LETTER, BAD_LETTER])
    with pytest.raises(ValueError, match="레터에 취재 원문에 없는 고위험 수치가 있습니다: 11.6854:krw_jo"):
        mod.run_article("n", _article(tmp_path), tmp_path)
    assert len(calls.messages) == 2


def test_letter_retries_missing_vote(tmp_path, monkeypatch):
    mod, calls = _letters(monkeypatch, [GOOD_LETTER.split("◾")[0], GOOD_LETTER])
    mod.run_article("n", _article(tmp_path), tmp_path)
    assert len(calls.messages) == 2 and "투표 누락" in calls.messages[-1]


def test_letter_passing_first_time_makes_one_call(tmp_path, monkeypatch):
    mod, calls = _letters(monkeypatch, [GOOD_LETTER])
    mod.run_article("n", _article(tmp_path), tmp_path)
    assert len(calls.messages) == 1


def _podcast_mod(monkeypatch, replies):
    mod = _load("podcast/pipeline.py", "podcast_pipeline_retry_test")
    calls = _Calls(replies)
    monkeypatch.setattr(mod, "call_text", calls)
    monkeypatch.setattr(mod.ddb_prompt, "load_prompt", lambda category: "지침")
    monkeypatch.setattr(mod.podcast_voice, "published_voice", lambda: "Charon")
    monkeypatch.setattr(mod.podcast_voice, "synthesize", lambda text, **kw: b"mp3")
    return mod, calls


def test_podcast_rewrites_once_after_first_person_then_passes(tmp_path, monkeypatch):
    bad = _podcast("제가 보기엔 투자 규모는 11조 6854억 원입니다. ")
    good = _podcast("투자 규모는 11조 6854억 원입니다. ")
    mod, calls = _podcast_mod(monkeypatch, [bad, good])
    mod.run_article("n", _article(tmp_path), tmp_path, resume=False)
    assert (tmp_path / "n" / "대본.md").read_text(encoding="utf-8") == good
    assert len(calls.messages) == 2 and "금지 화자 표현: 제가" in calls.messages[1]


def test_podcast_gives_up_after_two_attempts_with_old_message(tmp_path, monkeypatch):
    bad = _podcast("투자 규모는 11.6854조 원입니다. ")
    mod, calls = _podcast_mod(monkeypatch, [bad, bad])
    with pytest.raises(ValueError, match="팟캐스트 대본에 취재 원문에 없는 고위험 수치가 있습니다: 11.6854:krw_jo"):
        mod.run_article("n", _article(tmp_path), tmp_path, resume=False)
    assert not (tmp_path / "n" / "팟캐스트.mp3").exists()  # 떨어진 대본은 음성 합성 비용을 쓰지 않는다


def test_visual_trailer_is_optional_and_never_enters_text(tmp_path, monkeypatch):
    mod, calls = _letters(monkeypatch, [GOOD_LETTER + '\nLENS_VISUALS: [{"kind":"metric","items":["투자 규모는 11조 6854억 원"]}]'])
    visuals = []
    out = mod.run_article("n", _article(tmp_path), tmp_path, visual_out=visuals)
    assert len(calls.messages) == 1
    assert out.read_text() == GOOD_LETTER
    assert visuals[0]["kind"] == "metric"


def test_editorial_error_blocks_publication_after_retry(tmp_path, monkeypatch):
    wrong = GOOD_LETTER + "\n[핵심 요약]\n- 2.52GW는 정부 목표 25GW에 해당합니다."
    mod, calls = _letters(monkeypatch, [wrong, wrong])
    path = tmp_path / "source.txt"
    path.write_text(ARTICLE + " 설비용량은 2.52GW, 정부 목표는 25GW다.")
    with pytest.raises(ValueError, match="같은 값"):
        mod.run_article("n", str(path), tmp_path)
    assert len(calls.messages) == 2 and "같은 값" in calls.messages[1]
    assert not (tmp_path / "n" / "레터.md").exists()


def test_only_accepted_attempt_supplies_visuals(tmp_path, monkeypatch):
    draft = BAD_LETTER + '\nLENS_VISUALS: [{"kind":"metric","items":["틀린 후보"]}]'
    mod, _ = _letters(monkeypatch, [draft, GOOD_LETTER + "\nLENS_VISUALS: ["])
    candidates = [{"kind": "old"}]
    path = mod.run_article("n", _article(tmp_path), tmp_path, visual_out=candidates)
    assert path.read_text() == GOOD_LETTER
    assert candidates == []
