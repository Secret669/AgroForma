from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.form import Form, FormShare, FormVersion


def _filter_for_model(data: dict, model_class: type) -> dict:
    cols = {c.key for c in model_class.__table__.columns}
    return {k: v for k, v in data.items() if k in cols}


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
        for key, value in kwargs.items():
            setattr(form, key, value)
        form.updated_at = datetime.now(UTC).replace(tzinfo=None)
        await self._db.flush()
        await self._audit.write("form.update", "form", entity_id=form_id, user_id=user_id, after=dict(kwargs))
        return form

    async def delete_form(self, form_id: str, user_id: str) -> None:
        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        form.deleted_at = datetime.now(UTC).replace(tzinfo=None)
        await self._db.flush()
        await self._audit.write("form.delete", "form", entity_id=form_id, user_id=user_id, after={})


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

    async def get_form_data(self, form_id: str) -> dict:
        """Return the latest saved data for a form as a plain dict."""
        from sqlalchemy import select as sa_select
        from app.infrastructure.db.models.form import FormVersion
        from app.infrastructure.db.models.crop_data import CropData
        from app.infrastructure.db.models.dairy_data import DairyData
        from app.infrastructure.db.models.bulls_data import BullsData
        from app.infrastructure.db.models.swine_data import SwineData
        from app.infrastructure.db.models.poultry_data import PoultryData
        from app.infrastructure.db.models.bees_data import BeesData

        _data_models = {
            "crop": CropData, "dairy": DairyData, "bulls": BullsData,
            "swine": SwineData, "poultry": PoultryData, "bees": BeesData,
        }

        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        if not form.current_version_id:
            return {}

        model_cls = _data_models.get(form.module)
        if not model_cls:
            return {}

        result = await self._db.execute(
            sa_select(model_cls).where(model_cls.form_version_id == form.current_version_id)
        )
        record = result.scalar_one_or_none()
        if not record:
            return {}

        cols = {c.key for c in model_cls.__table__.columns}
        return {k: getattr(record, k) for k in cols if k not in ("id", "form_version_id")}

    async def save_form_data(self, form_id: str, user_id: str, data: dict) -> dict:
        from app.domain.methodology.registry import get_calculator
        from app.schemas.form_crop import CropInput
        from app.schemas.form_dairy import DairyInput
        from app.schemas.form_bulls import BullsInput
        from app.schemas.form_swine import SwineInput
        from app.schemas.form_poultry import PoultryInput
        from app.schemas.form_bees import BeesInput
        from app.infrastructure.db.models.crop_data import CropData
        from app.infrastructure.db.models.dairy_data import DairyData
        from app.infrastructure.db.models.bulls_data import BullsData
        from app.infrastructure.db.models.swine_data import SwineData
        from app.infrastructure.db.models.poultry_data import PoultryData
        from app.infrastructure.db.models.bees_data import BeesData

        _schemas: dict[str, type] = {
            "crop": CropInput,
            "dairy": DairyInput,
            "bulls": BullsInput,
            "swine": SwineInput,
            "poultry": PoultryInput,
            "bees": BeesInput,
        }
        _models: dict[str, type] = {
            "crop": CropData,
            "dairy": DairyData,
            "bulls": BullsData,
            "swine": SwineData,
            "poultry": PoultryData,
            "bees": BeesData,
        }

        form = await self.get_form(form_id)
        if not form:
            raise ValueError("Form not found")
        if form.status == "final":
            raise ValueError("Cannot save a finalized form. Reopen it first.")

        module = form.module
        schema_cls = _schemas.get(module)
        model_cls = _models.get(module)
        if not schema_cls or not model_cls:
            raise ValueError(f"Save not yet supported for module: {module}")

        calc = get_calculator(form.methodology_version, module)
        inp = schema_cls(**data)
        result = calc(inp)

        version = await self.create_version(form_id, user_id)

        result_dict = result.model_dump()
        db_fields = _filter_for_model(result_dict, model_cls)
        record = model_cls(form_version_id=version.id, **db_fields)
        self._db.add(record)

        form.current_version_id = version.id
        form.updated_at = datetime.now(UTC).replace(tzinfo=None)
        await self._db.flush()

        await self._audit.write(
            "form.save", "form",
            entity_id=form_id, user_id=user_id, org_id=form.org_id,
            after={"version": version.version_number, "module": module},
        )

        return {**result.model_dump(mode="json"), "version": version.version_number}
