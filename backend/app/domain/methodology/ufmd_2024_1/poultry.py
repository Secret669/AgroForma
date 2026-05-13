from decimal import ROUND_HALF_UP, Decimal

from pydantic import BaseModel, field_validator

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


class PoultryInput(BaseModel):
    head_count: Decimal
    avg_weight_kg: Decimal
    poultry_price_kg: Decimal
    eggs_per_hen: Decimal = Decimal("0")
    egg_price_unit: Decimal = Decimal("0")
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


class PoultryResult(PoultryInput):
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal


def calculate(inp: PoultryInput) -> PoultryResult:
    n = inp.head_count
    meat_revenue = _r(n * inp.avg_weight_kg * inp.poultry_price_kg)
    egg_revenue = _r(n * inp.eggs_per_hen * inp.egg_price_unit)
    revenue = _r(meat_revenue + egg_revenue)
    vc = _r((inp.feed_cost_head + inp.vet_cost_head + inp.other_variable_cost_head) * n)
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_head * n)
    gm2 = _r(gm1 - inp.depreciation_head * n)
    gm3 = _r(gm2 - inp.land_cost_head * n)
    profit = _r(gm3 - inp.tax_head * n)
    return PoultryResult(**inp.model_dump(), revenue=revenue, variable_costs=vc, gm=gm, gm1=gm1, gm2=gm2, gm3=gm3, profit=profit)
