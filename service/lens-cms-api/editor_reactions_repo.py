"""캐릭터 챗 에디터 반응 — 좋아요(like)와 대화해 본 사람(chat) 수(DDL v1.58 editor_reactions).
사람은 Cognito sub 의 솔트 해시로만 저장하고, 에디터·종류별로 한 번만 센다. 에디터 id 는 알려진 8명만 받는다."""
from typing import Dict

from db import get_cursor
from issue_letters_rules import voter_hash
from letter_errors import LetterError

EDITOR_IDS = frozenset({"mincheol", "haeun", "junseo", "soyul", "jihoon", "seoyeon", "yerin", "siu"})
KINDS = frozenset({"like", "chat"})


def _check(editor_id: str, kind: str) -> None:
    if editor_id not in EDITOR_IDS:
        raise LetterError("알 수 없는 에디터입니다", 404)
    if kind not in KINDS:
        raise LetterError("올바르지 않은 반응입니다")


def counts() -> Dict[str, Dict[str, int]]:
    """에디터별 {likes, chats}. 반응이 없는 에디터도 0으로 채워 돌려준다."""
    out = {e: {"likes": 0, "chats": 0} for e in EDITOR_IDS}
    with get_cursor() as cur:
        cur.execute("SELECT editor_id, kind, COUNT(*) AS n FROM editor_reactions GROUP BY editor_id, kind")
        for r in cur.fetchall():
            if r["editor_id"] in out:
                out[r["editor_id"]]["likes" if r["kind"] == "like" else "chats"] = int(r["n"])
    return out


def mine(user_sub: str) -> Dict[str, bool]:
    """내가 좋아요한 에디터 id → True."""
    h = voter_hash(user_sub)
    with get_cursor() as cur:
        cur.execute("SELECT editor_id FROM editor_reactions WHERE user_hash = %s AND kind = 'like'", (h,))
        return {r["editor_id"]: True for r in cur.fetchall()}


def set_like(editor_id: str, user_sub: str, liked: bool) -> bool:
    """좋아요를 켜거나 끈다. 이미 그 상태면 그대로 둔다. 결과 상태를 돌려준다."""
    _check(editor_id, "like")
    h = voter_hash(user_sub)
    with get_cursor() as cur:
        if liked:
            cur.execute("INSERT INTO editor_reactions (editor_id, user_hash, kind) VALUES (%s,%s,'like') ON CONFLICT DO NOTHING", (editor_id, h))
        else:
            cur.execute("DELETE FROM editor_reactions WHERE editor_id = %s AND user_hash = %s AND kind = 'like'", (editor_id, h))
    return liked


def mark_chat(editor_id: str, user_sub: str) -> None:
    """이 에디터와 대화해 본 사람으로 한 번만 센다."""
    _check(editor_id, "chat")
    h = voter_hash(user_sub)
    with get_cursor() as cur:
        cur.execute("INSERT INTO editor_reactions (editor_id, user_hash, kind) VALUES (%s,%s,'chat') ON CONFLICT DO NOTHING", (editor_id, h))
