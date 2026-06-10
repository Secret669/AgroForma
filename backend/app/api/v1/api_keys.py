"""
API key management — create, list, revoke.
Keys use format: agf_<32 random hex bytes>
Only the hash is stored; the full key is shown once on creation.
"""
import hashlib
import secrets
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.models.api_key import ApiKey
from app.infrastructure.db.session import get_db

router = APIRouter(prefix="/api-keys", tags=["api-keys"])


def _generate_key() -> tuple[str, str, str]:
    """Returns (full_key, key_hash, key_prefix)."""
    raw = secrets.token_hex(32)          # 64 hex chars
    full_key = f"agf_{raw}"             # 68 chars total
    key_hash = hashlib.sha256(full_key.encode()).hexdigest()
    key_prefix = full_key[:12]           # "agf_xxxxxxxx"
    return full_key, key_hash, key_prefix


class CreateApiKeyRequest(BaseModel):
    name: str


class ApiKeyOut(BaseModel):
    id: str
    name: str
    key_prefix: str
    created_at: datetime
    last_used_at: datetime | None
    is_active: bool


class CreateApiKeyResponse(ApiKeyOut):
    key: str  # full key — shown only once


@router.post("", status_code=status.HTTP_201_CREATED, response_model=CreateApiKeyResponse)
async def create_api_key(
    body: CreateApiKeyRequest,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
) -> CreateApiKeyResponse:
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="Назва ключа не може бути порожньою")

    existing = await db.execute(
        select(ApiKey).where(ApiKey.user_id == user_id, ApiKey.is_active == True)  # noqa: E712
    )
    if len(existing.scalars().all()) >= 10:
        raise HTTPException(status_code=400, detail="Максимум 10 активних API ключів")

    full_key, key_hash, key_prefix = _generate_key()
    key = ApiKey(
        user_id=user_id,
        name=body.name.strip(),
        key_hash=key_hash,
        key_prefix=key_prefix,
    )
    db.add(key)
    await db.commit()
    await db.refresh(key)

    return CreateApiKeyResponse(
        id=key.id,
        name=key.name,
        key_prefix=key.key_prefix,
        created_at=key.created_at,
        last_used_at=key.last_used_at,
        is_active=key.is_active,
        key=full_key,
    )


@router.get("", response_model=list[ApiKeyOut])
async def list_api_keys(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
) -> list[ApiKeyOut]:
    result = await db.execute(
        select(ApiKey)
        .where(ApiKey.user_id == user_id)
        .order_by(ApiKey.created_at.desc())
    )
    keys = result.scalars().all()
    return [
        ApiKeyOut(
            id=k.id,
            name=k.name,
            key_prefix=k.key_prefix,
            created_at=k.created_at,
            last_used_at=k.last_used_at,
            is_active=k.is_active,
        )
        for k in keys
    ]


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_api_key(
    key_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
) -> None:
    result = await db.execute(
        select(ApiKey).where(ApiKey.id == key_id, ApiKey.user_id == user_id)
    )
    key = result.scalar_one_or_none()
    if not key:
        raise HTTPException(status_code=404, detail="Ключ не знайдено")
    await db.execute(
        update(ApiKey).where(ApiKey.id == key_id).values(is_active=False)
    )
    await db.commit()
