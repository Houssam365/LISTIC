import hmac
import os
from typing import Optional

from fastapi import Header, HTTPException

ADMIN_TOKEN_ENV = "LISTIC_ADMIN_TOKEN"


def admin_token_configured() -> bool:
    return bool(os.getenv(ADMIN_TOKEN_ENV))


async def require_admin(authorization: Optional[str] = Header(default=None)) -> None:
    """Bearer-token gate for state-changing routes; open only while no token is configured (local dev).

    Interim control until the university SSO (OIDC) integration; see ADR 0007.
    """
    expected = os.getenv(ADMIN_TOKEN_ENV)
    if not expected:
        return
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(token.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Authentication required", headers={"WWW-Authenticate": "Bearer"})
