from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.db.models.farm_year import FarmYear, FarmYearGeneral, FarmYearSpecialization
from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData


@dataclass
class CrossValidationIssue:
    rule_id: int
    severity: Literal["warning", "error"]
    message_uk: str
    affected_tabs: list[str]


@dataclass
class CrossValidationResult:
    issues: list[CrossValidationIssue] = field(default_factory=list)

    @property
    def is_blocking(self) -> bool:
        return any(i.severity == "error" for i in self.issues)


class CrossModuleValidator:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def validate(self, farm_year_id: str) -> CrossValidationResult:
        result = CrossValidationResult()

        general = await self._db.scalar(
            select(FarmYearGeneral).where(FarmYearGeneral.farm_year_id == farm_year_id)
        )
        specs_result = await self._db.execute(
            select(FarmYearSpecialization).where(
                FarmYearSpecialization.farm_year_id == farm_year_id,
                FarmYearSpecialization.is_active.is_(True),
            )
        )
        active_modules = {s.module for s in specs_result.scalars().all()}

        crop = await self._db.scalar(select(FarmYearCropData).where(FarmYearCropData.farm_year_id == farm_year_id)) if "crop" in active_modules else None
        dairy = await self._db.scalar(select(FarmYearDairyData).where(FarmYearDairyData.farm_year_id == farm_year_id)) if "dairy" in active_modules else None
        bulls = await self._db.scalar(select(FarmYearBullsData).where(FarmYearBullsData.farm_year_id == farm_year_id)) if "bulls" in active_modules else None
        swine = await self._db.scalar(select(FarmYearSwineData).where(FarmYearSwineData.farm_year_id == farm_year_id)) if "swine" in active_modules else None
        poultry = await self._db.scalar(select(FarmYearPoultryData).where(FarmYearPoultryData.farm_year_id == farm_year_id)) if "poultry" in active_modules else None
        bees = await self._db.scalar(select(FarmYearBeesData).where(FarmYearBeesData.farm_year_id == farm_year_id)) if "bees" in active_modules else None

        farm_year = await self._db.get(FarmYear, farm_year_id)

        # Rule 1: crop area <= arable land
        if crop and general and general.arable_land_ha is not None:
            if float(crop.area_ha or 0) > float(general.arable_land_ha):
                result.issues.append(CrossValidationIssue(
                    rule_id=1,
                    severity="error",
                    message_uk=f"Площа рослинництва ({crop.area_ha} га) перевищує ріллю ({general.arable_land_ha} га).",
                    affected_tabs=["crop", "general"],
                ))

        # Rule 2: pasture not exceeded
        if general and general.pasture_ha is not None:
            dairy_pasture = float(getattr(dairy, "pasture_ha", 0) or 0)
            bulls_pasture = float(getattr(bulls, "pasture_ha", 0) or 0)
            total_pasture = dairy_pasture + bulls_pasture
            if total_pasture > float(general.pasture_ha):
                result.issues.append(CrossValidationIssue(
                    rule_id=2,
                    severity="warning",
                    message_uk=f"Загальне використання пасовищ ({total_pasture:.1f} га) перевищує задекларовані пасовища ({general.pasture_ha} га).",
                    affected_tabs=["dairy", "bulls", "general"],
                ))

        # Rule 3: labor hours check (warning only)
        if general:
            total_fte = (general.employees_full_time or 0) + (general.employees_seasonal or 0) * 0.5
            total_hours = 0.0
            if crop:
                total_hours += float(crop.labor_cost_ha or 0) * float(crop.area_ha or 0)
            if total_fte > 0 and total_hours > total_fte * 1840 * 1.5:
                result.issues.append(CrossValidationIssue(
                    rule_id=3,
                    severity="warning",
                    message_uk="Розрахункова трудомісткість значно перевищує задекларовану кількість працівників.",
                    affected_tabs=["crop", "dairy", "general"],
                ))

        # Rule 4: mechanization double-count warning
        modules_with_depreciation = []
        if crop and float(crop.depreciation_ha or 0) > 0:
            modules_with_depreciation.append("crop")
        if dairy and float(getattr(dairy, "depreciation_cow", 0) or 0) > 0:
            modules_with_depreciation.append("dairy")
        if len(modules_with_depreciation) >= 2:
            result.issues.append(CrossValidationIssue(
                rule_id=4,
                severity="warning",
                message_uk="Амортизація технічних засобів задекларована в кількох галузях. Перевірте, що одна техніка не списується двічі.",
                affected_tabs=modules_with_depreciation,
            ))

        # Rule 5: crop by-product vs livestock feed
        if crop and (dairy or bulls or swine) and float(crop.yield_by_product or 0) > 0:
            if float(crop.price_by_product or 0) == 0:
                result.issues.append(CrossValidationIssue(
                    rule_id=5,
                    severity="warning",
                    message_uk="Побічна продукція рослинництва (солома/сіно) з нульовою ціною — можливо, вона використовується як корм у тваринництві. Перевірте подвійне врахування.",
                    affected_tabs=["crop"],
                ))

        # Rule 6: organic fertilizer reminder
        if (dairy or bulls or swine) and crop:
            result.issues.append(CrossValidationIssue(
                rule_id=6,
                severity="warning",
                message_uk="Наявне тваринництво — не забудьте врахувати органічні добрива (гній) як ресурс для рослинництва.",
                affected_tabs=["crop", "dairy"],
            ))

        # Rule 7: grain feed internal consumption
        if crop and float(crop.price_main or 0) == 0 and float(crop.yield_main_qha or 0) > 0:
            result.issues.append(CrossValidationIssue(
                rule_id=7,
                severity="warning",
                message_uk="Ціна основної продукції = 0. Якщо зерно використовується як внутрішній корм — це слід відобразити окремим рядком витрат у тваринництві.",
                affected_tabs=["crop"],
            ))

        # Rule 9: methodology version consistency
        if farm_year:
            mv = farm_year.methodology_version
            for mod_data in [crop, dairy, bulls, swine, poultry, bees]:
                if mod_data and hasattr(mod_data, "methodology_version"):
                    if mod_data.methodology_version != mv:
                        result.issues.append(CrossValidationIssue(
                            rule_id=9,
                            severity="warning",
                            message_uk=f"Версія методології у деяких галузях ({mod_data.methodology_version}) відрізняється від версії звіту ({mv}).",
                            affected_tabs=["general"],
                        ))
                        break

        return result
