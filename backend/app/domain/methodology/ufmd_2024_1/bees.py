from decimal import ROUND_HALF_UP, Decimal

from pydantic import BaseModel, field_validator

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


class BeesInput(BaseModel):
    hives_count: Decimal
    honey_kg_per_hive: Decimal
    honey_price_kg: Decimal
    wax_kg_per_hive: Decimal = Decimal("0")
    wax_price_kg: Decimal = Decimal("0")
    pollen_kg_per_hive: Decimal = Decimal("0")
    pollen_price_kg: Decimal = Decimal("0")
    feed_cost_hive: Decimal = Decimal("0")
    treatment_cost_hive: Decimal = Decimal("0")
    other_variable_cost_hive: Decimal = Decimal("0")
    labor_cost_hive: Decimal = Decimal("0")
    depreciation_hive: Decimal = Decimal("0")
    land_cost_hive: Decimal = Decimal("0")
    tax_hive: Decimal = Decimal("0")
    methodology_version: str = "ufmd-2024.1"

    @field_validator("hives_count")
    @classmethod
    def must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("hives_count must be positive")
        return v

    @field_validator("honey_price_kg")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("honey_price_kg must be positive")
        return v


class BeesResult(BeesInput):
    honey_revenue: Decimal
    wax_revenue: Decimal
    pollen_revenue: Decimal
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal


def calculate(inp: BeesInput) -> BeesResult:
    n = inp.hives_count
    honey_rev = _r(n * inp.honey_kg_per_hive * inp.honey_price_kg)
    wax_rev = _r(n * inp.wax_kg_per_hive * inp.wax_price_kg)
    pollen_rev = _r(n * inp.pollen_kg_per_hive * inp.pollen_price_kg)
    revenue = _r(honey_rev + wax_rev + pollen_rev)
    vc = _r((inp.feed_cost_hive + inp.treatment_cost_hive + inp.other_variable_cost_hive) * n)
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_hive * n)
    gm2 = _r(gm1 - inp.depreciation_hive * n)
    gm3 = _r(gm2 - inp.land_cost_hive * n)
    profit = _r(gm3 - inp.tax_hive * n)
    return BeesResult(**inp.model_dump(), honey_revenue=honey_rev, wax_revenue=wax_rev, pollen_revenue=pollen_rev, revenue=revenue, variable_costs=vc, gm=gm, gm1=gm1, gm2=gm2, gm3=gm3, profit=profit)
