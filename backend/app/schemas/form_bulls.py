from decimal import Decimal

from pydantic import BaseModel, field_validator


class BullsInput(BaseModel):
    bulls_count: Decimal
    avg_weight_start_kg: Decimal
    avg_weight_end_kg: Decimal
    days_on_feed: int
    beef_price_kg: Decimal
    purchase_cost_head: Decimal = Decimal("0")
    feed_cost_head: Decimal = Decimal("0")
    vet_cost_head: Decimal = Decimal("0")
    other_variable_cost_head: Decimal = Decimal("0")
    labor_cost_head: Decimal = Decimal("0")
    depreciation_head: Decimal = Decimal("0")
    land_cost_head: Decimal = Decimal("0")
    tax_head: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("bulls_count")
    @classmethod
    def count_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("bulls_count must be positive")
        return v

    @field_validator("beef_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("beef_price_kg must be positive")
        return v


class BullsResult(BullsInput):
    total_gain_kg: Decimal
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
