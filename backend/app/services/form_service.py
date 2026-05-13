from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.form import Form, FormShare, FormVersion


class FormService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._audit = AuditWriter(db)

    async def create_form(
        self,
        org_id: str,
        created_by: str,
        module: str,
        name: str,
        year: int,
        region: str | None = None,
    ) -> Form:
        form = Form(org_id=org_id, created_by=created_by, module=module, name=name, year=year, region=region)
        self._db.add(form)
        await self._db.flush()
        await self._audit.write("form.create", "form", entity_id=form.id, user_id=created_by, org_id=org_id, after={"module": module, "name": name})
        return form

    async def list_forms(
        self,
        user_id: str,
        org_id: str,
        role: str,
        module: str | None = None,
        status: str | None = None,
    ) -> list[Form]:
        q = select(Form).where(Form.org_id == org_id, Form.deleted_at.is_(None))
        if role in ("student",):
            # student sees only own + shared
            shared_q = select(FormShare.form_id).where(FormShare.user_id == user_id)
            q = q.where((Form.created_by == user_id) | Form.id.in_(shared_q))
        if module:
            q = q.where(Form.module == module)
        if status:
            q = q.where(Form.status == status)
        result = await self._db.execute(q)
        return list(result.scalars().all())

    async def get_form(self, form_id: str) -> Form | None:
        result = await self._db.execute(
            select(Form).where(Form.id == form_id, Form.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()

    async def update_form(self, form_id: str, user_id: str, **kwargs: object) -> Form:
        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        if form.status == "final":
            raise ValueError("Cannot update a finalized form. Reopen it first.")
        for key, value in kwargs.items():
            setattr(form, key, value)
        form.updated_at = datetime.utcnow()
        await self._db.flush()
        await self._audit.write("form.update", "form", entity_id=form_id, user_id=user_id, after=dict(kwargs))
        return form

    async def delete_form(self, form_id: str, user_id: str) -> None:
        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        form.deleted_at = datetime.utcnow()
        await self._db.flush()
        await self._audit.write("form.delete", "form", entity_id=form_id, user_id=user_id, after={})

    async def finalize_form(self, form_id: str, user_id: str) -> Form:
        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        form.status = "final"
        form.updated_at = datetime.utcnow()
        await self._db.flush()
        await self._audit.write("form.finalize", "form", entity_id=form_id, user_id=user_id, after={"status": "final"})
        return form

    async def reopen_form(self, form_id: str, user_id: str, reason: str) -> Form:
        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        form.status = "draft"
        form.updated_at = datetime.utcnow()
        await self._db.flush()
        await self._audit.write("form.reopen", "form", entity_id=form_id, user_id=user_id, after={"status": "draft", "reason": reason})
        return form

    async def create_version(self, form_id: str, user_id: str, comment: str | None = None) -> FormVersion:
        result = await self._db.execute(
            select(FormVersion).where(FormVersion.form_id == form_id).order_by(FormVersion.version_number.desc())
        )
        last = result.scalars().first()
        version_number = (last.version_number + 1) if last else 1
        version = FormVersion(form_id=form_id, version_number=version_number, created_by=user_id, comment=comment)
        self._db.add(version)
        await self._db.flush()
        return version
