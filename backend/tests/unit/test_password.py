import time

import pytest

from app.security.password import hash_password, verify_password


def test_hash_is_different_for_same_password() -> None:
    h1 = hash_password("TestPass@123")
    h2 = hash_password("TestPass@123")
    assert h1 != h2


def test_verify_correct_password() -> None:
    hashed = hash_password("TestPass@123")
    assert verify_password("TestPass@123", hashed) is True


def test_verify_wrong_password() -> None:
    hashed = hash_password("TestPass@123")
    assert verify_password("WrongPass@456", hashed) is False


def test_hash_time_under_one_second() -> None:
    start = time.time()
    hash_password("TestPass@123")
    elapsed = time.time() - start
    assert elapsed < 1.0
