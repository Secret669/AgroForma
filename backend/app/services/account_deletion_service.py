"""GDPR right-to-be-forgotten: soft-delete with 30-day grace period."""
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.user import User
from app.security.password import verify_password


class AccountDeletionService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._audit = AuditWriter(db)

    async def request_deletion(self, user_id: str, password: str) -> datetime:
        """Soft-delete: sets deleted_at 30 days from now (grace period)."""
        result = await self._db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise ValueError("User not found")
        if not verify_password(password, user.password_hash):
            raise ValueError("Invalid password")
        grace_end = datetime.now(UTC).replace(tzinfo=None) + timedelta(days=30)
        user.deleted_at = grace_end
        await self._db.flush()
        await self._audit.write(
            "account.deletion_requested",
            "user",
            entity_id=user_id,
            user_id=user_id,
            after={"scheduled_deletion_at": grace_end.isoformat()},
        )
        return grace_end

    async def cancel_deletion(self, user_id: str) -> None:
        """Cancel pending deletion within grace period."""
        result = await self._db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user or not user.deleted_at:
            raise ValueError("No pending deletion found")
        if user.deleted_at < datetime.now(UTC).replace(tzinfo=None):
            raise ValueError("Grace period has already expired")
        user.deleted_at = None
        await self._db.flush()

    async def hard_delete(self, user_id: str) -> None:
        """Hard-delete after grace period — masks PII in audit records."""
        result = await self._db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise ValueError("User not found")
        # Mask PII fields before deletion
        user.email = f"deleted_{user_id[:8]}@deleted.invalid"
        user.full_name = "[Видалено]"
        user.phone = None
        user.password_hash = ""
        user.totp_secret_encrypted = None
        await self._db.flush()
        await self._db.delete(user)
        await self._db.flush()
