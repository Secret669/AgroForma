from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.db.models.audit_log import AuditLog


class AuditWriter:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def write(
        self,
        action: str,
        entity_type: str,
        entity_id: str | None = None,
        user_id: str | None = None,
        org_id: str | None = None,
        before: dict[str, Any] | None = None,
        after: dict[str, Any] | None = None,
        ip: str | None = None,
        user_agent: str | None = None,
    ) -> None:
        entry = AuditLog(
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            user_id=user_id,
            org_id=org_id,
            before_data=before,
            after_data=after or {},
            ip=ip,
            user_agent=user_agent,
        )
        self._db.add(entry)
        await self._db.flush()
