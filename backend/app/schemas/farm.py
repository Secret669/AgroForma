from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, field_validator


class FarmCreate(BaseModel):
    name: str
    region: str | None = None
    org_form: str | None = None


class FarmUpdate(BaseModel):
    name: str | None = None
    region: str | None = None
    org_form: str | None = None


class FarmOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    org_id: str
    name: str
    region: str | None
    org_form: str | None
    created_by: str


class FarmYearCreate(BaseModel):
    year: int

    @field_validator("year")
    @classmethod
    def year_range(cls, v: int) -> int:
        if not 2000 <= v <= 2100:
            raise ValueError("Year must be between 2000 and 2100")
        return v


class GeneralInfoIn(BaseModel):
    total_land_ha: Decimal | None = None
    arable_land_ha: Decimal | None = None
    pasture_ha: Decimal | None = None
    perennial_ha: Decimal | None = None
    hromada: str | None = None
    employees_full_time: int | None = None
    employees_seasonal: int | None = None
    notes: str | None = None


class GeneralInfoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    total_land_ha: Decimal | None
    arable_land_ha: Decimal | None
    pasture_ha: Decimal | None
    perennial_ha: Decimal | None
    hromada: str | None
    employees_full_time: int | None
    employees_seasonal: int | None
    notes: str | None


class SpecializationIn(BaseModel):
    module: Literal["crop", "dairy", "bulls", "swine", "poultry", "bees"]
    is_active: bool = True
    sort_order: int = 0


class SpecializationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    module: str
    is_active: bool
    sort_order: int


class FarmYearOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    farm_id: str
    year: int
    status: str
    methodology_version: str
    current_version_id: str | None
    created_by: str
    user_role: str = "owner"  # populated by endpoint: owner | editor | viewer


class FarmYearSaveIn(BaseModel):
    general: dict | None = None
    crop: dict | None = None
    dairy: dict | None = None
    bulls: dict | None = None
    swine: dict | None = None
    poultry: dict | None = None
    bees: dict | None = None
    comment: str | None = None


class ValidationIssueOut(BaseModel):
    rule_id: int
    severity: str
    message_uk: str
    affected_tabs: list[str]


class FarmYearSaveOut(BaseModel):
    version_id: str
    version_number: int
    validation_issues: dict


class FarmYearVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    farm_year_id: str
    version_number: int
    created_by: str
    comment: str | None
    validation_issues: dict | None


class ReopenIn(BaseModel):
    reason: str


class ModuleMarginOut(BaseModel):
    module: str
    revenue: Decimal | None
    variable_costs: Decimal | None
    gm: Decimal | None
    gm1: Decimal | None
    gm2: Decimal | None
    gm3: Decimal | None
    profit: Decimal | None


class MarginSummaryOut(BaseModel):
    by_module: list[ModuleMarginOut]
    total_revenue: Decimal
    total_gm: Decimal
    total_profit: Decimal


class YearCompareModuleOut(BaseModel):
    module: str
    year_a: ModuleMarginOut | None
    year_b: ModuleMarginOut | None
    delta_gm: Decimal | None
    delta_profit: Decimal | None


class YearCompareOut(BaseModel):
    year_a: int
    year_b: int
    by_module: list[YearCompareModuleOut]
    delta_total_gm: Decimal
    delta_total_profit: Decimal
