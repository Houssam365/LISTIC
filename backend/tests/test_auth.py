import asyncio

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import auth
import main

SECRET = "test-token-not-a-real-secret"


def check(authorization):
    return asyncio.run(auth.require_admin(authorization=authorization))


def test_open_while_no_token_configured(monkeypatch):
    monkeypatch.delenv(auth.ADMIN_TOKEN_ENV, raising=False)
    assert check(None) is None
    assert not auth.admin_token_configured()


@pytest.mark.parametrize("header", [None, "", "Bearer wrong", f"Basic {SECRET}", SECRET, "Bearer"])
def test_rejects_missing_or_wrong_credentials(monkeypatch, header):
    monkeypatch.setenv(auth.ADMIN_TOKEN_ENV, SECRET)
    with pytest.raises(HTTPException) as err:
        check(header)
    assert err.value.status_code == 401 and err.value.headers["WWW-Authenticate"] == "Bearer"


def test_accepts_valid_bearer_case_insensitive_scheme(monkeypatch):
    monkeypatch.setenv(auth.ADMIN_TOKEN_ENV, SECRET)
    assert check(f"Bearer {SECRET}") is None
    assert check(f"bearer {SECRET}") is None


def test_sync_triggers_are_gated_when_token_is_set(monkeypatch):
    monkeypatch.setenv(auth.ADMIN_TOKEN_ENV, SECRET)
    client = TestClient(main.app)  # no context manager: startup (DB, sync loops) is not run
    for path in ("/api/sync/hal", "/api/sync/adum"):
        assert client.post(path).status_code == 401
        assert client.post(path, headers={"Authorization": "Bearer wrong"}).status_code == 401
