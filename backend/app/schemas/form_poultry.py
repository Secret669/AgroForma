from decimal import Decimal

from pydantic import BaseModel, field_validator


class PoultryInput(BaseModel):
    birds_count: Decimal
    production_cycle_days: int
    avg_weight_end_kg: Decimal
    meat_price_kg: Decimal
    eggs_per_hen: Decimal = Decimal("0")
    egg_price_unit: Decimal = Decimal("0")
    feed_cost_bird: Decimal = Decimal("0")
    vet_cost_bird: Decimal = Decimal("0")
    chick_cost_bird: Decimal = Decimal("0")
    other_variable_cost_bird: Decimal = Decimal("0")
    labor_cost_bird: Decimal = Decimal("0")
    depreciation_bird: Decimal = Decimal("0")
    land_cost_bird: Decimal = Decimal("0")
    tax_bird: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("birds_count")
    @classmethod
    def count_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("birds_count must be positive")
        return v

    @field_validator("meat_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("meat_price_kg must be positive")
        return v


class PoultryResult(PoultryInput):
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
