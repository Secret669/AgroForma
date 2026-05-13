from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.session import get_db
from app.infrastructure.repos.user_repo import UserRepo
from app.schemas.auth import UserOut

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
async def get_me(
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> UserOut:
    repo = UserRepo(db)
    user = await repo.get_by_id(user_id)
    return UserOut(
        id=user.id,  # type: ignore[union-attr]
        email=user.email,  # type: ignore[union-attr]
        full_name=user.full_name,  # type: ignore[union-attr]
        phone=user.phone,  # type: ignore[union-attr]
        email_verified_at=str(user.email_verified_at) if user.email_verified_at else None,  # type: ignore[union-attr]
        totp_enabled=user.totp_enabled,  # type: ignore[union-attr]
    )
