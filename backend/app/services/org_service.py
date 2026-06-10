import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.invitation import Invitation
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.models.organization import Organization


def _slug(name: str) -> str:
    import re
    s = name.lower().strip()
    s = re.sub(r"[^\w\s-]", "", s)
    s = re.sub(r"[\s_-]+", "-", s)
    return s[:50] + "-" + secrets.token_hex(4)


class OrgService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._audit = AuditWriter(db)

    async def create_org(self, name: str, type_: str, creator_id: str, region: str | None = None, org_form: str | None = None) -> Organization:
        org = Organization(slug=_slug(name), name=name, type=type_, region=region, org_form=org_form)
        self._db.add(org)
        await self._db.flush()
        membership = Membership(user_id=creator_id, org_id=org.id, role="owner")
        self._db.add(membership)
        await self._db.flush()
        await self._audit.write("org.create", "organization", entity_id=org.id, user_id=creator_id, org_id=org.id, after={"name": name})
        return org

    async def get_org(self, org_id: str) -> Organization | None:
        result = await self._db.execute(
            select(Organization).where(Organization.id == org_id, Organization.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()

    async def list_orgs_for_user(self, user_id: str) -> list[Organization]:
        result = await self._db.execute(
            select(Organization)
            .join(Membership, Membership.org_id == Organization.id)
            .where(Membership.user_id == user_id, Organization.deleted_at.is_(None))
        )
        return list(result.scalars().all())

    async def update_org(self, org_id: str, user_id: str, **kwargs: object) -> Organization:
        org = await self.get_org(org_id)
        if not org:
            raise ValueError("Org not found")
        for key, value in kwargs.items():
            setattr(org, key, value)
        org.updated_at = datetime.now(UTC).replace(tzinfo=None)
        await self._db.flush()
        await self._audit.write("org.update", "organization", entity_id=org_id, user_id=user_id, org_id=org_id, after=dict(kwargs))
        return org

    async def delete_org(self, org_id: str, user_id: str) -> None:
        org = await self.get_org(org_id)
        if not org:
            raise ValueError("Org not found")
        org.deleted_at = datetime.now(UTC).replace(tzinfo=None)
        await self._db.flush()
        await self._audit.write("org.delete", "organization", entity_id=org_id, user_id=user_id, org_id=org_id, after={})

    async def invite(self, org_id: str, invited_by: str, email: str, role: str) -> str:
        token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        inv = Invitation(
            org_id=org_id,
            email=email.lower(),
            role=role,
            token_hash=token_hash,
            invited_by=invited_by,
            expires_at=datetime.now(UTC).replace(tzinfo=None) + timedelta(days=7),
        )
        self._db.add(inv)
        await self._db.flush()
        return token

    async def accept_invitation(self, token: str, user_id: str) -> None:
        from app.infrastructure.db.models.user import User
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        result = await self._db.execute(
            select(Invitation).where(Invitation.token_hash == token_hash, Invitation.accepted_at.is_(None))
        )
        inv = result.scalar_one_or_none()
        if not inv:
            raise ValueError("Invalid or used invitation")
        if inv.expires_at < datetime.now(UTC).replace(tzinfo=None):
            raise ValueError("Invitation expired")
        user = await self._db.scalar(select(User).where(User.id == user_id))
        if not user or user.email.lower() != inv.email.lower():
            raise ValueError("This invitation was sent to a different email address")
        existing = await self._db.scalar(
            select(Membership).where(Membership.org_id == inv.org_id, Membership.user_id == user_id)
        )
        if existing:
            raise ValueError("You are already a member of this organization")
        inv.accepted_at = datetime.now(UTC).replace(tzinfo=None)
        membership = Membership(user_id=user_id, org_id=inv.org_id, role=inv.role, invited_by=inv.invited_by)
        self._db.add(membership)
        await self._db.flush()

    async def get_user_role(self, org_id: str, user_id: str) -> str | None:
        result = await self._db.execute(
            select(Membership.role).where(Membership.org_id == org_id, Membership.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def change_role(self, org_id: str, target_user_id: str, new_role: str, acting_user_id: str) -> None:
        if new_role == "owner":
            # Transfer ownership: demote current owner
            result = await self._db.execute(
                select(Membership).where(Membership.org_id == org_id, Membership.role == "owner")
            )
            current_owner = result.scalar_one_or_none()
            if current_owner:
                current_owner.role = "admin"
        result = await self._db.execute(
            select(Membership).where(Membership.org_id == org_id, Membership.user_id == target_user_id)
        )
        m = result.scalar_one_or_none()
        if not m:
            raise ValueError("Member not found")
        m.role = new_role
        await self._db.flush()

    async def remove_member(self, org_id: str, target_user_id: str, acting_user_id: str) -> None:
        result = await self._db.execute(
            select(Membership).where(Membership.org_id == org_id, Membership.user_id == target_user_id)
        )
        m = result.scalar_one_or_none()
        if not m:
            raise ValueError("Member not found")
        if m.role == "owner":
            raise ValueError("Cannot remove the owner")
        await self._db.delete(m)
        await self._db.flush()
