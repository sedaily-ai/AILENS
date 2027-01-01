"""Cognito ID 토큰 검증 — 로그인한 사용자만 쓰는 공개 경로(대화·보고서)가 "누구인지"를 서버에서 확인한다.

프런트(Amplify)가 `Authorization: Bearer <idToken>`을 붙여 보내면, 서명(Cognito JWKS)·발급자·대상(앱 클라이언트)·만료와
token_use=id 를 모두 확인하고 `sub`(사용자 고유 id)를 돌려준다. 확인할 수 없으면 AuthError — 호출한 쪽이 401로 답한다.
(services/user-api/core/auth.py 와 같은 검증 규칙이다. 이 서비스는 람다가 아니라 FastAPI 라서 이벤트 대신 헤더 값을 받는다.)

PyJWT 가 설치돼 있지 않으면 모든 요청을 거절한다(검증 못 하는 상태로 열어 두지 않는다).
"""
from __future__ import annotations

import logging
import os
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

REGION = os.environ.get("COGNITO_REGION", "us-east-1")
USER_POOL_ID = os.environ.get("COGNITO_USER_POOL_ID", "us-east-1_ZS8PgF3iX")
APP_CLIENT_ID = os.environ.get("COGNITO_APP_CLIENT_ID", "66c9bq3ovmk007d0eepkle92k3")
ISSUER = f"https://cognito-idp.{REGION}.amazonaws.com/{USER_POOL_ID}"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"


class AuthError(Exception):
    """토큰이 없거나 믿을 수 없다."""


_jwks_client: Any = None


def _signing_key(token: str):
    """토큰 헤더의 kid 로 Cognito 공개키를 찾는다. 키는 프로세스 안에 캐시된다."""
    global _jwks_client
    from jwt import PyJWKClient  # 지연 import — 설치돼 있지 않아도 서비스 기동은 막지 않는다

    if _jwks_client is None:
        _jwks_client = PyJWKClient(JWKS_URL, cache_keys=True)
    return _jwks_client.get_signing_key_from_jwt(token).key


def bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip() or None


def verify_bearer(authorization: Optional[str]) -> Dict[str, Any]:
    """Authorization 헤더 값을 검증해 토큰의 claims 를 돌려준다. 실패하면 AuthError."""
    token = bearer_token(authorization)
    if not token:
        raise AuthError("missing bearer token")
    try:
        import jwt
    except ImportError as e:  # pragma: no cover — 배포 환경 설정 문제
        logger.error("[cognito-auth] PyJWT 가 설치돼 있지 않아 모든 요청을 거절한다")
        raise AuthError("jwt library unavailable") from e
    try:
        key = _signing_key(token)
    except Exception as e:  # 형식이 깨진 토큰, 알 수 없는 kid, JWKS 조회 실패
        logger.warning("[cognito-auth] 서명 키를 찾지 못함: %s", e)
        raise AuthError("signing key not found") from e
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            audience=APP_CLIENT_ID,
            issuer=ISSUER,
            options={"require": ["exp", "sub", "iss", "aud"], "verify_signature": True, "verify_aud": True, "verify_iss": True, "verify_exp": True},
        )
    except jwt.InvalidTokenError as e:
        raise AuthError(f"invalid token: {type(e).__name__}") from e
    if claims.get("token_use") != "id":
        raise AuthError("not an id token")
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub.strip() or len(sub) > 64:
        raise AuthError("bad sub")
    return claims
