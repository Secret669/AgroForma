import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import settings


def _get_key() -> bytes:
    key_b64 = settings.ENCRYPTION_KEY
    if not key_b64:
        raise ValueError("ENCRYPTION_KEY is not set")
    key = base64.b64decode(key_b64)
    if len(key) != 32:
        raise ValueError("ENCRYPTION_KEY must be 32 bytes when decoded")
    return key


def encrypt(plaintext: str, key: bytes | None = None) -> bytes:
    k = key or _get_key()
    nonce = os.urandom(12)
    aesgcm = AESGCM(k)
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode(), None)
    return nonce + ciphertext


def decrypt(ciphertext: bytes, key: bytes | None = None) -> str:
    k = key or _get_key()
    nonce, data = ciphertext[:12], ciphertext[12:]
    aesgcm = AESGCM(k)
    return aesgcm.decrypt(nonce, data, None).decode()
