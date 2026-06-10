from datetime import UTC, datetime


def _utcnow() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.farm import Farm
from app.infrastructure.db.models.farm_year import (
    FarmYear,
    FarmYearGeneral,
    FarmYearSpecialization,
    FarmYearVersion,
)
from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData
from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.models.farm_year_share import FarmYearShare
from app.services.calc_adapter import (
    bees_to_input,
    bulls_to_input,
    crop_to_input,
    dairy_to_input,
    poultry_to_input,
    swine_to_input,
)
from app.services.cross_module_validator import CrossModuleValidator
from app.domain.methodology.registry import get_calculator

_MODULE_DATA_MODELS: dict[str, type] = {
    "crop": FarmYearCropData,
    "dairy": FarmYearDairyData,
    "bulls": FarmYearBullsData,
    "swine": FarmYearSwineData,
    "poultry": FarmYearPoultryData,
    "bees": FarmYearBeesData,
}


def _filter_columns(data: dict, model_class: type) -> dict:
    from sqlalchemy import String
    col_map = {c.key: c for c in model_class.__table__.columns}
    result = {}
    for k, v in data.items():
        if k not in col_map or k == "extra_data":
            continue
        col = col_map[k]
        # Keep "" as "" for String columns; convert "" to None for Numeric columns
        if v == "" and not isinstance(col.type, String):
            v = None
        result[k] = v
    if "extra_data" in data and "extra_data" in col_map:
        result["extra_data"] = data["extra_data"]
    return result


_CALC_ADAPTERS = {
    "crop": crop_to_input,
    "dairy": dairy_to_input,
    "bulls": bulls_to_input,
    "swine": swine_to_input,
    "poultry": poultry_to_input,
    "bees": bees_to_input,
}

_CALC_OUTPUT_FIELDS = {
    "crop": ["revenue_per_ha", "revenue", "variable_costs_ha", "gm_per_ha", "gm", "gm1", "gm2", "gm3", "profit"],
    "dairy": ["revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit"],
    "bulls": ["total_gain_kg", "revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit"],
    "swine": ["revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit"],
    "poultry": ["revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit"],
    "bees": ["honey_revenue", "wax_revenue", "propolis_revenue", "swarm_revenue", "revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit"],
}


def _apply_calc_results(module: str, row: object, methodology: str) -> None:
    adapter = _CALC_ADAPTERS.get(module)
    if adapter is None:
        return
    try:
        calc_input = adapter(row)  # type: ignore[arg-type]
        calc_fn = get_calculator(methodology, module)
        result = calc_fn(calc_input)
        for field in _CALC_OUTPUT_FIELDS.get(module, []):
            if hasattr(row, field) and hasattr(result, field):
                setattr(row, field, getattr(result, field))
    except (ValueError, KeyError, AttributeError):
        # Skip calc if data is incomplete or schema mismatch
        pass


class FarmYearService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._audit = AuditWriter(db)

    def _farm_ids_for_user(self, user_id: str):
        return select(Farm.id).where(
            Farm.org_id.in_(select(Membership.org_id).where(Membership.user_id == user_id)),
            Farm.deleted_at.is_(None),
        )

    async def get_farm_year(self, farm_year_id: str, user_id: str) -> FarmYear | None:
        result = await self._db.execute(
            select(FarmYear).where(
                FarmYear.id == farm_year_id,
                FarmYear.farm_id.in_(self._farm_ids_for_user(user_id)),
                FarmYear.deleted_at.is_(None),
            )
        )
        fy = result.scalar_one_or_none()
        if fy:
            return fy
        # Also allow access if the form is shared with this user
        share = await self._db.scalar(
            select(FarmYearShare).where(
                FarmYearShare.farm_year_id == farm_year_id,
                FarmYearShare.shared_with_user_id == user_id,
            )
        )
        if share:
            return await self._db.scalar(
                select(FarmYear).where(FarmYear.id == farm_year_id, FarmYear.deleted_at.is_(None))
            )
        return None

    async def get_user_role(self, farm_year_id: str, user_id: str) -> str | None:
        """Returns 'owner', 'editor', 'viewer', or None if no access."""
        owned = await self._db.scalar(
            select(FarmYear.id).where(
                FarmYear.id == farm_year_id,
                FarmYear.farm_id.in_(self._farm_ids_for_user(user_id)),
                FarmYear.deleted_at.is_(None),
            )
        )
        if owned:
            return "owner"
        share = await self._db.scalar(
            select(FarmYearShare).where(
                FarmYearShare.farm_year_id == farm_year_id,
                FarmYearShare.shared_with_user_id == user_id,
            )
        )
        return share.role if share else None

    async def list_years(self, farm_id: str, user_id: str) -> list[FarmYear]:
        q = (
            select(FarmYear)
            .where(
                FarmYear.farm_id == farm_id,
                FarmYear.farm_id.in_(self._farm_ids_for_user(user_id)),
                FarmYear.deleted_at.is_(None),
            )
            .order_by(FarmYear.year.desc())
        )
        result = await self._db.execute(q)
        return list(result.scalars().all())

    async def create_year(self, farm_id: str, user_id: str, year: int) -> FarmYear:
        farm_year = FarmYear(farm_id=farm_id, year=year, created_by=user_id)
        self._db.add(farm_year)
        await self._db.flush()

        self._db.add(FarmYearGeneral(farm_year_id=farm_year.id))
        await self._db.flush()

        farm_result = await self._db.execute(select(Farm).where(Farm.id == farm_id))
        farm = farm_result.scalar_one()
        await self._audit.write(
            "farm_year.create", "farm_year",
            entity_id=farm_year.id, user_id=user_id, org_id=farm.org_id,
            after={"farm_id": farm_id, "year": year},
        )
        return farm_year

    async def save(
        self,
        farm_year_id: str,
        user_id: str,
        general: dict | None = None,
        crop: dict | None = None,
        dairy: dict | None = None,
        bulls: dict | None = None,
        swine: dict | None = None,
        poultry: dict | None = None,
        bees: dict | None = None,
        comment: str | None = None,
    ) -> tuple[FarmYearVersion, dict]:
        farm_year = await self._db.get(FarmYear, farm_year_id)
        if not farm_year:
            raise ValueError("FarmYear not found")

        if general is not None:
            gen_result = await self._db.execute(
                select(FarmYearGeneral).where(FarmYearGeneral.farm_year_id == farm_year_id)
            )
            gen = gen_result.scalar_one_or_none()
            if gen is None:
                gen = FarmYearGeneral(farm_year_id=farm_year_id)
                self._db.add(gen)
            for k, v in _filter_columns(general, FarmYearGeneral).items():
                if k != "farm_year_id":
                    setattr(gen, k, v)

        module_data_map: dict[str, dict | None] = {
            "crop": crop, "dairy": dairy, "bulls": bulls,
            "swine": swine, "poultry": poultry, "bees": bees,
        }
        updated_rows: dict[str, object] = {}
        for module, data in module_data_map.items():
            if data is None:
                continue
            model_cls = _MODULE_DATA_MODELS[module]
            result = await self._db.execute(
                select(model_cls).where(model_cls.farm_year_id == farm_year_id)  # type: ignore[union-attr]
            )
            row = result.scalar_one_or_none()
            if row is None:
                row = model_cls(farm_year_id=farm_year_id)
                self._db.add(row)
            for k, v in _filter_columns(data, model_cls).items():
                if k != "farm_year_id":
                    setattr(row, k, v)
            updated_rows[module] = row

        await self._db.flush()

        # Run calc engine for each updated module
        methodology = farm_year.methodology_version or "ufmd-2024.1"
        for module, row in updated_rows.items():
            _apply_calc_results(module, row, methodology)

        await self._db.flush()

        validator = CrossModuleValidator(self._db)
        validation_result = await validator.validate(farm_year_id)
        issues_dict = {
            "issues": [
                {
                    "rule_id": i.rule_id,
                    "severity": i.severity,
                    "message_uk": i.message_uk,
                    "affected_tabs": i.affected_tabs,
                }
                for i in validation_result.issues
            ],
            "is_blocking": validation_result.is_blocking,
        }

        existing_versions_result = await self._db.execute(
            select(FarmYearVersion).where(FarmYearVersion.farm_year_id == farm_year_id)
        )
        version_number = len(list(existing_versions_result.scalars().all())) + 1

        version = FarmYearVersion(
            farm_year_id=farm_year_id,
            version_number=version_number,
            created_by=user_id,
            comment=comment,
            validation_issues=issues_dict,
        )
        self._db.add(version)
        await self._db.flush()

        farm_year.current_version_id = version.id
        farm_year.updated_at = _utcnow()
        await self._db.flush()

        return version, issues_dict


    async def delete_year(self, farm_year_id: str, user_id: str) -> bool:
        farm_year = await self._db.scalar(
            select(FarmYear).where(
                FarmYear.id == farm_year_id,
                FarmYear.farm_id.in_(self._farm_ids_for_user(user_id)),
                FarmYear.deleted_at.is_(None),
            )
        )
        if not farm_year:
            return False
        farm_year.deleted_at = _utcnow()
        await self._db.flush()
        return True

    async def list_versions(self, farm_year_id: str) -> list[FarmYearVersion]:
        result = await self._db.execute(
            select(FarmYearVersion)
            .where(FarmYearVersion.farm_year_id == farm_year_id)
            .order_by(FarmYearVersion.version_number.desc())
        )
        return list(result.scalars().all())

    async def get_export_data(
        self, farm_year_id: str, user_id: str
    ) -> dict:
        """Return farm name, year, active modules, and per-module data dicts for export."""
        farm_year = await self.get_farm_year(farm_year_id, user_id)
        if not farm_year:
            raise ValueError("FarmYear not found or access denied")

        farm = await self._db.get(Farm, farm_year.farm_id)
        farm_name = farm.name if farm else ""

        specs = await self.list_specializations(farm_year_id)
        active_modules = [s.module for s in specs if s.is_active]

        module_data: dict[str, dict] = {}
        for module in active_modules:
            model_cls = _MODULE_DATA_MODELS.get(module)
            if not model_cls:
                continue
            row = await self._db.scalar(
                select(model_cls).where(model_cls.farm_year_id == farm_year_id)  # type: ignore[union-attr]
            )
            if row is not None:
                module_data[module] = {
                    c.key: getattr(row, c.key)
                    for c in model_cls.__table__.columns
                    if c.key != "farm_year_id"
                }
            else:
                module_data[module] = {}

        return {
            "farm_name": farm_name,
            "year": farm_year.year,
            "active_modules": active_modules,
            "module_data": module_data,
            "status": farm_year.status,
        }

    async def get_data(self, farm_year_id: str, user_id: str) -> dict:
        """Return all saved input field values for the form tabs."""
        fy = await self.get_farm_year(farm_year_id, user_id)
        if not fy:
            raise ValueError("FarmYear not found or access denied")

        def _row_to_dict(row, model_cls) -> dict:
            result = {}
            for c in model_cls.__table__.columns:
                if c.key == "farm_year_id":
                    continue
                val = getattr(row, c.key)
                if val is None:
                    result[c.key] = None
                elif c.key == "extra_data":
                    result[c.key] = val  # keep as dict/list
                else:
                    result[c.key] = str(val)
            return result

        result: dict = {}

        gen = await self._db.scalar(
            select(FarmYearGeneral).where(FarmYearGeneral.farm_year_id == farm_year_id)
        )
        if gen:
            result["general"] = _row_to_dict(gen, FarmYearGeneral)

        for module, model_cls in _MODULE_DATA_MODELS.items():
            row = await self._db.scalar(
                select(model_cls).where(model_cls.farm_year_id == farm_year_id)  # type: ignore[union-attr]
            )
            if row:
                result[module] = _row_to_dict(row, model_cls)

        return result

    async def list_specializations(self, farm_year_id: str) -> list[FarmYearSpecialization]:
        result = await self._db.execute(
            select(FarmYearSpecialization)
            .where(FarmYearSpecialization.farm_year_id == farm_year_id)
            .order_by(FarmYearSpecialization.sort_order)
        )
        return list(result.scalars().all())

    async def update_specializations(
        self,
        farm_year_id: str,
        specs: list[dict],
    ) -> list[FarmYearSpecialization]:
        existing_result = await self._db.execute(
            select(FarmYearSpecialization).where(FarmYearSpecialization.farm_year_id == farm_year_id)
        )
        existing = {s.module: s for s in existing_result.scalars().all()}

        for spec in specs:
            module = spec["module"]
            if module in existing:
                existing[module].is_active = spec.get("is_active", True)
                existing[module].sort_order = spec.get("sort_order", 0)
            else:
                self._db.add(FarmYearSpecialization(
                    farm_year_id=farm_year_id,
                    module=module,
                    is_active=spec.get("is_active", True),
                    sort_order=spec.get("sort_order", 0),
                ))

        await self._db.flush()
        result = await self._db.execute(
            select(FarmYearSpecialization).where(FarmYearSpecialization.farm_year_id == farm_year_id)
        )
        return list(result.scalars().all())
