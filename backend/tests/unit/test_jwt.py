import time

import pytest

from app.security.jwt import create_access_token, decode_token


def test_token_roundtrip() -> None:
    token = create_access_token("user-123")
    payload = decode_token(token)
    assert payload["sub"] == "user-123"


def test_expired_token_raises() -> None:
    token = create_access_token("user-123", ttl=-1)
    with pytest.raises(ValueError):
        decode_token(token)


def test_invalid_signature_raises() -> None:
    token = create_access_token("user-123")
    tampered = token[:-4] + "XXXX"
    with pytest.raises(ValueError):
        decode_token(tampered)
