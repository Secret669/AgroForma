import secrets

import pyotp

from app.security.encryption import decrypt, encrypt


def generate_totp_secret() -> str:
    return pyotp.random_base32()


def get_totp_uri(secret: str, user_email: str, issuer: str = "АгроФорма") -> str:
    totp = pyotp.TOTP(secret)
    return totp.provisioning_uri(name=user_email, issuer_name=issuer)


def verify_totp(secret: str, code: str) -> bool:
    totp = pyotp.TOTP(secret)
    return totp.verify(code, valid_window=1)


def generate_recovery_codes(count: int = 8) -> list[str]:
    return [secrets.token_hex(8) for _ in range(count)]


def encrypt_totp_secret(secret: str) -> bytes:
    return encrypt(secret)


def decrypt_totp_secret(encrypted: bytes) -> str:
    return decrypt(encrypted)
