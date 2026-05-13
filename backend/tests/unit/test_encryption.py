import os

import pytest

from app.security.encryption import decrypt, encrypt


@pytest.fixture
def key() -> bytes:
    return os.urandom(32)


def test_roundtrip(key: bytes) -> None:
    plaintext = "secret data 123"
    ciphertext = encrypt(plaintext, key)
    assert decrypt(ciphertext, key) == plaintext


def test_different_ciphertext_for_same_plaintext(key: bytes) -> None:
    ct1 = encrypt("same text", key)
    ct2 = encrypt("same text", key)
    assert ct1 != ct2


def test_wrong_key_raises(key: bytes) -> None:
    ct = encrypt("data", key)
    wrong_key = os.urandom(32)
    with pytest.raises(Exception):
        decrypt(ct, wrong_key)
