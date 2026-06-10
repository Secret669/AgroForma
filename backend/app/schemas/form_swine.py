from decimal import Decimal

from pydantic import BaseModel, field_validator


class SwineInput(BaseModel):
    sows_count: Decimal
    piglets_per_sow: Decimal
    avg_weight_end_kg: Decimal
    pork_price_kg: Decimal
    feed_cost_sow: Decimal = Decimal("0")
    vet_cost_sow: Decimal = Decimal("0")
    piglet_purchase_cost_sow: Decimal = Decimal("0")
    other_variable_cost_sow: Decimal = Decimal("0")
    labor_cost_sow: Decimal = Decimal("0")
    depreciation_sow: Decimal = Decimal("0")
    land_cost_sow: Decimal = Decimal("0")
    tax_sow: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("sows_count", "piglets_per_sow")
    @classmethod
    def must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Must be positive")
        return v

    @field_validator("pork_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("pork_price_kg must be positive")
        return v


class SwineResult(SwineInput):
    total_pigs: Decimal
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
