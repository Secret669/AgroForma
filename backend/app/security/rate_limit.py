from fastapi import HTTPException, Request, status
import redis.asyncio as aioredis

from app.config import settings

_redis: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


async def check_rate_limit(request: Request, limit: int, window: int) -> None:
    client_ip = request.client.host if request.client else "unknown"
    key = f"rl:{request.url.path}:{client_ip}"
    r = get_redis()
    count = await r.incr(key)
    if count == 1:
        await r.expire(key, window)
    if count > limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={"Retry-After": str(window)},
        )


async def check_auth_rate_limit(request: Request) -> None:
    await check_rate_limit(request, limit=5, window=300)
