from decimal import ROUND_HALF_UP, Decimal

from pydantic import BaseModel, field_validator

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


class SwineInput(BaseModel):
    head_count: Decimal
    avg_weight_kg: Decimal
    pork_price_kg: Decimal
    sows_count: Decimal = Decimal("0")
    piglets_per_sow: Decimal = Decimal("0")
    feed_cost_head: Decimal = Decimal("0")
    vet_cost_head: Decimal = Decimal("0")
    other_variable_cost_head: Decimal = Decimal("0")
    labor_cost_head: Decimal = Decimal("0")
    depreciation_head: Decimal = Decimal("0")
    land_cost_head: Decimal = Decimal("0")
    tax_head: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("head_count")
    @classmethod
    def must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("head_count must be positive")
        return v

    @field_validator("pork_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("pork_price_kg must be positive")
        return v


class SwineResult(SwineInput):
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal


def calculate(inp: SwineInput) -> SwineResult:
    n = inp.head_count
    revenue = _r(n * inp.avg_weight_kg * inp.pork_price_kg)
    vc = _r((inp.feed_cost_head + inp.vet_cost_head + inp.other_variable_cost_head) * n)
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_head * n)
    gm2 = _r(gm1 - inp.depreciation_head * n)
    gm3 = _r(gm2 - inp.land_cost_head * n)
    profit = _r(gm3 - inp.tax_head * n)
    return SwineResult(**inp.model_dump(), revenue=revenue, variable_costs=vc, gm=gm, gm1=gm1, gm2=gm2, gm3=gm3, profit=profit)
