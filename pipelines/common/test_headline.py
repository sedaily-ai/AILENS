import headline as h


def test_problems_flags_known_failure_patterns():
    body = "신청 대상이 75개사로 늘었습니다"
    assert h.problems("신청 대상이 75개사로 늘면서 집중위험도 함께 커졌습니다", body) == []
    # 2026-12-20 — 어미는 습니다체 평서문 하나, 이모지 없음
    assert "어미(습니다체 평서문)" in h.problems("신청 대상 75개사로 늘고, 집중위험도 함께 커지다", body)
    assert "어미(습니다체 평서문)" in h.problems("신청 대상이 75개사로 늘었는데 이유가 있거든요", body)
    assert "이모지 금지" in h.problems("신청 대상이 75개사로 늘면서 집중위험도 함께 커졌습니다 🕸️", body)
    assert any("마침표" in x for x in h.problems("신청 대상이 75개사로 늘면서 위험도 함께 커졌습니다.", body))
    assert any("본문에 없는 숫자" in x for x in h.problems("신청 대상이 90개사로 늘면서 집중위험도 함께 커졌습니다", body))
    assert "물음표" in h.problems("신청 대상이 75개사로 늘었다는데 무엇이 달라집니까?", body)


def test_pick_skips_candidates_that_break_rules():
    body = "토스 페이스페이 최대 2만 원 할인"
    c = [{"type": "사실형", "title": "토스 페이스페이로 결제하면 3만 원을 깎아 주는 매장이 생겼습니다"},  # 본문에 없는 숫자
         {"type": "조건형", "title": "토스 페이스페이 최대 2만 원 할인에는 신촌 현대백화점 조건이 붙었습니다"}]
    assert h.pick(c, body, "현대百서 얼굴로 결제하면 반값…토스 페이스페이 첫선")["type"] == "조건형"
    assert h.pick([c[0]], body, "") is None


def test_generate_keeps_article_title_for_politics_without_calling_model(monkeypatch):
    import sys
    import types
    called = []
    fake = types.SimpleNamespace(call_text=lambda *a, **k: called.append(1) or "")
    monkeypatch.setitem(sys.modules, "bedrock_client", fake)
    assert h.generate("기사 제목", "부제", "본문", "정치") is None and not called


def test_prompt_copy_matches_docs():
    from pathlib import Path
    here = Path(__file__).parent
    docs = here.parent.parent / "docs/prompt/letters/title-prompt-v3-2026-12-20.md"
    assert (here / "headline_prompt.md").read_text(encoding="utf-8") == docs.read_text(encoding="utf-8")
    assert "습니다체 평서문 하나" in h._load_prompt()
