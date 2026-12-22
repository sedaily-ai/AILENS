"""대화·보고서 API 로그인 확인 테스트 (AWS·DB 미접속). 서명 키는 테스트용 RSA 키로 바꿔 끼운다.

실행: cd service/lens-cms-api && python3 -m pytest tests/test_lens_chat_auth.py -v
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

_DIR = Path(__file__).resolve().parents[1]
if str(_DIR) not in sys.path:
    sys.path.insert(0, str(_DIR))

import jwt  # noqa: E402
import pytest  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import rsa  # noqa: E402
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import cognito_auth  # noqa: E402
import routes_lens_chat  # noqa: E402
from rate_limit import SlidingWindowLimiter  # noqa: E402

_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def make_token(key=_KEY, **over) -> str:
    claims = {
        "sub": "user-1",
        "iss": cognito_auth.ISSUER,
        "aud": cognito_auth.APP_CLIENT_ID,
        "token_use": "id",
        "exp": int(time.time()) + 600,
        **over,
    }
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, key, algorithm="RS256", headers={"kid": "k1"})


@pytest.fixture(autouse=True)
def _public_key(monkeypatch):
    monkeypatch.setattr(cognito_auth, "_signing_key", lambda token: _KEY.public_key())
    monkeypatch.setattr(routes_lens_chat, "_CHAT_LIMIT", SlidingWindowLimiter(per_key=2, total=10))
    monkeypatch.setattr(routes_lens_chat, "_REPORT_LIMIT", SlidingWindowLimiter(per_key=1, total=10))
    monkeypatch.setattr(routes_lens_chat.lens_chat, "generate_lens_reply", lambda m, h=None, p=None, persona="default", gate=None, pinned=None: {"text": f"답:{m}", "chips": []})
    monkeypatch.setattr(routes_lens_chat.lens_report, "generate_report", lambda e, t=None: {"sections": [], "sources": []})


@pytest.fixture()
def client():
    app = FastAPI()
    app.include_router(routes_lens_chat.router)
    return TestClient(app)


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---- 토큰 검증 ---------------------------------------------------------------

def test_valid_id_token_returns_claims():
    assert cognito_auth.verify_bearer(f"Bearer {make_token()}")["sub"] == "user-1"


@pytest.mark.parametrize("header", [None, "", "Bearer", "Basic abc", "Bearer "])
def test_missing_or_malformed_header_is_rejected(header):
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(header)


def test_expired_token_is_rejected():
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token(exp=int(time.time()) - 5)}")


def test_wrong_signature_is_rejected():
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token(key=_OTHER_KEY)}")


def test_wrong_audience_and_issuer_are_rejected():
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token(aud='other-client')}")
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token(iss='https://evil.example/pool')}")


def test_access_token_is_rejected():
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token(token_use='access')}")


def test_signing_key_lookup_failure_is_rejected(monkeypatch):
    def boom(token):
        raise RuntimeError("jwks down")

    monkeypatch.setattr(cognito_auth, "_signing_key", boom)
    with pytest.raises(cognito_auth.AuthError):
        cognito_auth.verify_bearer(f"Bearer {make_token()}")


# ---- 라우트 ------------------------------------------------------------------

def test_chat_requires_login(client):
    r = client.post("/api/v2/lens-chat", json={"message": "환율 왜 올랐어?"})
    assert r.status_code == 401
    assert client.post("/api/v2/lens-chat", json={"message": "x"}, headers=bearer("garbage")).status_code == 401


def test_chat_with_login_answers(client):
    r = client.post("/api/v2/lens-chat", json={"message": "환율 왜 올랐어?"}, headers=bearer(make_token()))
    assert r.status_code == 200
    assert r.json()["text"] == "답:환율 왜 올랐어?"


def test_report_requires_login(client):
    assert client.post("/api/v2/lens-report", json={"evidence": []}).status_code == 401


def test_rate_limit_is_per_user(client):
    a, b = bearer(make_token(sub="user-a")), bearer(make_token(sub="user-b"))
    body = {"message": "질문"}
    assert [client.post("/api/v2/lens-chat", json=body, headers=a).status_code for _ in range(3)] == [200, 200, 429]
    # 다른 사용자는 영향 없음
    assert client.post("/api/v2/lens-chat", json=body, headers=b).status_code == 200


def test_unauthenticated_requests_do_not_use_the_rate_budget(client):
    for _ in range(5):
        assert client.post("/api/v2/lens-chat", json={"message": "x"}).status_code == 401
    assert client.post("/api/v2/lens-chat", json={"message": "x"}, headers=bearer(make_token())).status_code == 200


def test_agent_gate_only_for_rollout_users_and_limited_per_user(client, monkeypatch):
    seen = {}

    def spy(m, h=None, p=None, persona="default", gate=None, pinned=None):
        seen[m] = gate
        return {"text": "x", "chips": []}

    monkeypatch.setattr(routes_lens_chat.lens_chat, "generate_lens_reply", spy)
    monkeypatch.setattr(routes_lens_chat.lens_agent, "in_rollout", lambda uid, percent=None: uid == "on-user")
    monkeypatch.setattr(routes_lens_chat, "_AGENT_LIMIT", SlidingWindowLimiter(per_key=1, total=10))
    on, off = bearer(make_token(sub="on-user")), bearer(make_token(sub="off-user"))
    assert client.post("/api/v2/lens-chat", json={"message": "켠 사용자"}, headers=on).status_code == 200
    assert client.post("/api/v2/lens-chat", json={"message": "끈 사용자"}, headers=off).status_code == 200
    assert callable(seen["켠 사용자"]) and seen["끈 사용자"] is None
    assert [seen["켠 사용자"](), seen["켠 사용자"]()] == [True, False]  # 사용자별 분당 한도(여기서는 1회)가 지켜진다


def test_editor_chat_passes_the_raw_question_without_enabling_agent(client, monkeypatch):
    seen = {}

    def reply(message, history, prev_evidence, persona, gate, pinned, *, editor_question):
        seen.update(message=message, question=editor_question, gate=gate)
        return {"text": "답변"}

    monkeypatch.setattr(routes_lens_chat.lens_chat, "generate_lens_reply", reply)
    monkeypatch.setattr(routes_lens_chat.lens_agent, "in_rollout", lambda _: True)
    question = "이사비 신청은 언제예요?"
    message = question + " (준서 말투로 답해 주세요)"
    response = client.post("/api/v2/lens-chat", json={"message": message, "editor_question": question}, headers=bearer(make_token()))
    assert response.status_code == 200
    assert seen == {"message": message, "question": question, "gate": None}


def test_editor_chat_rejects_a_question_that_differs_from_the_message(client):
    response = client.post(
        "/api/v2/lens-chat",
        json={"message": "이사비 지원", "editor_question": "환율"},
        headers=bearer(make_token()),
    )
    assert response.status_code == 400
