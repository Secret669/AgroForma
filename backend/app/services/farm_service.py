from datetime import UTC, datetime


def _utcnow() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.farm import Farm
from app.infrastructure.db.models.membership import Membership


class FarmService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._audit = AuditWriter(db)

    def _org_ids_for_user(self, user_id: str):
        return select(Membership.org_id).where(Membership.user_id == user_id)

    async def list_farms(self, user_id: str, org_id: str) -> list[Farm]:
        q = (
            select(Farm)
            .where(
                Farm.org_id == org_id,
                Farm.org_id.in_(self._org_ids_for_user(user_id)),
                Farm.deleted_at.is_(None),
            )
            .order_by(Farm.created_at)
        )
        result = await self._db.execute(q)
        return list(result.scalars().all())

    async def get_farm(self, farm_id: str, user_id: str) -> Farm | None:
        result = await self._db.execute(
            select(Farm).where(
                Farm.id == farm_id,
                Farm.org_id.in_(self._org_ids_for_user(user_id)),
                Farm.deleted_at.is_(None),
            )
        )
        return result.scalar_one_or_none()

    async def create_farm(
        self,
        org_id: str,
        user_id: str,
        name: str,
        region: str | None = None,
        org_form: str | None = None,
    ) -> Farm:
        farm = Farm(org_id=org_id, created_by=user_id, name=name, region=region, org_form=org_form)
        self._db.add(farm)
        await self._db.flush()
        await self._audit.write(
            "farm.create", "farm",
            entity_id=farm.id, user_id=user_id, org_id=org_id,
            after={"name": name, "region": region},
        )
        return farm

    async def update_farm(self, farm_id: str, user_id: str, **kwargs: object) -> Farm | None:
        farm = await self.get_farm(farm_id, user_id)
        if not farm:
            return None
        allowed = {"name", "region", "org_form"}
        for key, val in kwargs.items():
            if key in allowed:
                setattr(farm, key, val)
        await self._db.flush()
        await self._audit.write(
            "farm.update", "farm",
            entity_id=farm_id, user_id=user_id, org_id=farm.org_id,
            after={k: v for k, v in kwargs.items() if k in allowed},
        )
        return farm

    async def delete_farm(self, farm_id: str, user_id: str) -> bool:
        farm = await self.get_farm(farm_id, user_id)
        if not farm:
            return False
        farm.deleted_at = _utcnow()
        await self._db.flush()
        await self._audit.write(
            "farm.delete", "farm",
            entity_id=farm_id, user_id=user_id, org_id=farm.org_id,
        )
        return True
