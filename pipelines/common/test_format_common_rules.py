"""4포맷 공통 정보 규칙(2026-12-21) — 블록 주입, 웹툰 수치 가드, 팟캐스트 공통 검수 재작성."""
import importlib.util
from pathlib import Path

import pytest

import content_rules

ROOT = Path(__file__).resolve().parent.parent
ARTICLE = "회사가 투자 규모를 11조 6854억 원으로 늘렸다. 영업이익은 45%에서 82.9%로 증가했다."


def _load(rel: str, name: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


@pytest.fixture(autouse=True)
def _fresh_rules():
    content_rules._cache.clear()
    yield
    content_rules._cache.clear()


def test_modality_rule_survives_cms_failure(monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("404")
    monkeypatch.setattr(content_rules.ddb_prompt, "load_prompt", boom)
    assert "검토할 수 있다" in content_rules.build_content_rules()


def test_rules_block_is_read_once_per_run(monkeypatch):
    calls = []
    monkeypatch.setattr(content_rules.ddb_prompt, "load_prompt", lambda c, n="published": calls.append(c) or "[공통 정보 규칙]\n규칙")
    assert content_rules.build_content_rules() == "\n\n---\n[공통 정보 규칙]\n규칙\n" + content_rules.MODALITY_RULE
    content_rules.build_content_rules()
    assert calls == ["content-rules"]


class _Calls:
    def __init__(self, replies):
        self.replies, self.messages = list(replies), []

    def __call__(self, system, user, **kw):
        self.messages.append(user)
        return self.replies.pop(0)


def _podcast(body: str) -> str:
    return ("금리는 내렸는데 왜 이자는 그대로일까요?\n\n같은 뉴스, 네 가지 시선. AILENS입니다.\n\n" + body + "가" * 700
            + "\n\n같은 뉴스, 네 가지 시선. AILENS였습니다.")


def _podcast_mod(monkeypatch, replies):
    mod = _load("podcast/pipeline.py", "podcast_pipeline_common_test")
    calls = _Calls(replies)
    monkeypatch.setattr(mod, "call_text", calls)
    monkeypatch.setattr(mod.ddb_prompt, "load_prompt", lambda c, n="published": "[공통 정보 규칙]" if c == "content-rules" else "지침")
    monkeypatch.setattr(mod.podcast_voice, "published_voice", lambda: "Charon")
    monkeypatch.setattr(mod.podcast_voice, "synthesize", lambda text, **kw: b"mp3")
    return mod, calls


def _article(tmp_path):
    p = tmp_path / "a.txt"
    p.write_text(ARTICLE, encoding="utf-8")
    return str(p)


def test_podcast_gets_common_rules_and_rewrites_on_common_problem(tmp_path, monkeypatch):
    bad = _podcast("영업이익률이 82.9%로 치솟았어요. ")
    good = _podcast("영업이익률이 82.9%로 늘었어요. ")
    mod, calls = _podcast_mod(monkeypatch, [bad, good])
    mod.run_article("n", _article(tmp_path), tmp_path, resume=False)
    assert "[공통 정보 규칙]" in calls.messages[0]
    assert len(calls.messages) == 2 and "과장어 치솟" in calls.messages[1]
    assert (tmp_path / "n" / "대본.md").read_text(encoding="utf-8") == good


def test_podcast_common_problem_left_after_retry_does_not_block(tmp_path, monkeypatch):
    bad = _podcast("영업이익률이 82.9%로 치솟았어요. ")
    mod, calls = _podcast_mod(monkeypatch, [bad, bad])
    mod.run_article("n", _article(tmp_path), tmp_path, resume=False)  # 예외 없이 진행
    assert (tmp_path / "n" / "팟캐스트.mp3").exists()


def test_webtoon_screen_text_numbers_are_checked(monkeypatch):
    monkeypatch.syspath_prepend(str(ROOT / "webtoon"))  # compose_text·stitch 는 webtoon 폴더 모듈
    mod = _load("webtoon/pipeline.py", "webtoon_pipeline_common_test")
    script = {"page_title": "투자 확대", "cuts": [{"narration": "투자 규모는 12조 원입니다."}, {"narration": "이익률은 82.9%입니다."}]}
    with pytest.raises(ValueError, match="12:krw_jo"):
        mod._reject_unsupported_numbers(script, ARTICLE)
    script["cuts"][0]["narration"] = "투자 규모는 약 11조 원입니다."
    mod._reject_unsupported_numbers(script, ARTICLE)  # 근삿값 표시가 있는 앞자리는 통과
