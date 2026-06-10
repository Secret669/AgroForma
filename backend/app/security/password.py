import hashlib

import bcrypt
import httpx

from app.config import settings


def hash_password(plain: str) -> str:
    rounds = settings.BCRYPT_ROUNDS
    salt = bcrypt.gensalt(rounds=rounds)
    return bcrypt.hashpw(plain.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


async def is_password_pwned(plain: str) -> bool:
    sha1 = hashlib.sha1(plain.encode()).hexdigest().upper()
    prefix, suffix = sha1[:5], sha1[5:]
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(f"https://api.pwnedpasswords.com/range/{prefix}")
        for line in resp.text.splitlines():
            h, count = line.split(":")
            if h == suffix and int(count) > 0:
                return True
    except Exception:
        pass
    return False
