from decimal import ROUND_HALF_UP, Decimal

from pydantic import BaseModel, field_validator

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


class BullsInput(BaseModel):
    head_count: Decimal
    avg_weight_start_kg: Decimal
    avg_weight_end_kg: Decimal
    days_on_feed: Decimal
    beef_price_kg: Decimal
    purchase_price_head: Decimal = Decimal("0")
    feed_cost_head: Decimal = Decimal("0")
    vet_cost_head: Decimal = Decimal("0")
    other_variable_cost_head: Decimal = Decimal("0")
    labor_cost_head: Decimal = Decimal("0")
    depreciation_head: Decimal = Decimal("0")
    land_cost_head: Decimal = Decimal("0")
    tax_head: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("head_count", "days_on_feed")
    @classmethod
    def must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Must be positive")
        return v

    @field_validator("beef_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("price must be positive")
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


def calculate(inp: BullsInput) -> BullsResult:
    n = inp.head_count
    gain_per_head = _r(inp.avg_weight_end_kg - inp.avg_weight_start_kg)
    total_gain_kg = _r(gain_per_head * n)
    revenue = _r(total_gain_kg * inp.beef_price_kg)

    vc_per_head = _r(inp.feed_cost_head + inp.vet_cost_head + inp.other_variable_cost_head + inp.purchase_price_head)
    variable_costs = _r(vc_per_head * n)

    gm = _r(revenue - variable_costs)
    gm1 = _r(gm - inp.labor_cost_head * n)
    gm2 = _r(gm1 - inp.depreciation_head * n)
    gm3 = _r(gm2 - inp.land_cost_head * n)
    profit = _r(gm3 - inp.tax_head * n)

    return BullsResult(
        **inp.model_dump(),
        total_gain_kg=total_gain_kg,
        revenue=revenue,
        variable_costs=variable_costs,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
