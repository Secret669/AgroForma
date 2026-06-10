from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.session import get_db

ROLE_HIERARCHY = ["viewer", "student", "teacher", "editor", "admin", "owner"]


async def check_role(
    user_id: str,
    org_id: str,
    required_roles: list[str],
    db: AsyncSession,
) -> bool:
    result = await db.execute(
        select(Membership).where(
            Membership.user_id == user_id,
            Membership.org_id == org_id,
        )
    )
    membership = result.scalar_one_or_none()
    if not membership:
        return False
    return membership.role in required_roles


def require_roles(*roles: str):  # type: ignore[return]
    async def dependency(
        org_id: str,
        user_id: str = Depends(get_current_user_id),
        db: AsyncSession = Depends(get_db),
    ) -> None:
        if not await check_role(user_id, org_id, list(roles), db):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return dependency
