from decimal import Decimal

from pydantic import BaseModel, field_validator


class CropInput(BaseModel):
    crop_name: str
    area_ha: Decimal
    yield_main_qha: Decimal
    price_main: Decimal
    yield_by_product: Decimal = Decimal("0")
    price_by_product: Decimal = Decimal("0")
    subsidy_ha: Decimal = Decimal("0")
    seed_cost_ha: Decimal = Decimal("0")
    fertilizer_n_cost_ha: Decimal = Decimal("0")
    fertilizer_p_cost_ha: Decimal = Decimal("0")
    fertilizer_k_cost_ha: Decimal = Decimal("0")
    pesticide_cost_ha: Decimal = Decimal("0")
    machinery_cost_ha: Decimal = Decimal("0")
    drying_cost_ha: Decimal = Decimal("0")
    other_variable_cost_ha: Decimal = Decimal("0")
    land_rent_ha: Decimal = Decimal("0")
    depreciation_ha: Decimal = Decimal("0")
    labor_cost_ha: Decimal = Decimal("0")
    tax_ha: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("area_ha")
    @classmethod
    def area_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("area_ha must be positive")
        return v

    @field_validator("price_main")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("price_main must be positive")
        return v

    @field_validator("yield_main_qha")
    @classmethod
    def yield_non_negative(cls, v: Decimal) -> Decimal:
        if v < 0:
            raise ValueError("yield_main_qha must be non-negative")
        return v


class CropResult(CropInput):
    revenue_per_ha: Decimal
    revenue: Decimal
    variable_costs_ha: Decimal
    gm_per_ha: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
