from decimal import Decimal

from pydantic import BaseModel, field_validator


class DairyInput(BaseModel):
    cows_count: Decimal
    milk_yield_kg: Decimal
    milk_fat_pct: Decimal = Decimal("3.6")
    milk_price_kg: Decimal
    cull_cows_head: Decimal = Decimal("0")
    cull_price_head: Decimal = Decimal("0")
    calves_head: Decimal = Decimal("0")
    calves_price_head: Decimal = Decimal("0")
    feed_cost_cow: Decimal = Decimal("0")
    vet_cost_cow: Decimal = Decimal("0")
    insemination_cost_cow: Decimal = Decimal("0")
    milk_processing_cost_cow: Decimal = Decimal("0")
    other_variable_cost_cow: Decimal = Decimal("0")
    labor_cost_cow: Decimal = Decimal("0")
    depreciation_cow: Decimal = Decimal("0")
    land_cost_cow: Decimal = Decimal("0")
    tax_cow: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("cows_count")
    @classmethod
    def cows_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("cows_count must be positive")
        return v

    @field_validator("milk_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("milk_price_kg must be positive")
        return v


class DairyResult(DairyInput):
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
