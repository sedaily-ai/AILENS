"""에디터 반응 입력 검증 — DB 없이 알려진 에디터·종류만 받는지 확인한다."""
import contextlib
import sys
import types
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture(autouse=True)
def stub_db(monkeypatch):
    module = types.ModuleType("db")
    module.get_cursor = contextlib.nullcontext
    monkeypatch.setitem(sys.modules, "db", module)
    monkeypatch.setenv("VOTE_HASH_SALT", "test-salt")
    monkeypatch.delitem(sys.modules, "editor_reactions_repo", raising=False)


def _m():
    import editor_reactions_repo
    return editor_reactions_repo


def test_unknown_editor_rejected():
    from letter_errors import LetterError
    with pytest.raises(LetterError) as e:
        _m().set_like("nobody", "sub-1", True)
    assert e.value.status == 404


def test_unknown_kind_rejected():
    from letter_errors import LetterError
    with pytest.raises(LetterError):
        _m()._check("mincheol", "share")


def test_known_editors_cover_domain_list():
    assert {"mincheol", "haeun", "junseo", "soyul", "jihoon", "seoyeon", "yerin", "siu"} == _m().EDITOR_IDS
