from decimal import Decimal

from pydantic import BaseModel, field_validator


class BeesInput(BaseModel):
    colonies_count: Decimal
    honey_yield_kg_colony: Decimal
    honey_price_kg: Decimal
    wax_yield_kg_colony: Decimal = Decimal("0")
    wax_price_kg: Decimal = Decimal("0")
    propolis_yield_g_colony: Decimal = Decimal("0")
    propolis_price_kg: Decimal = Decimal("0")
    swarms_sold: Decimal = Decimal("0")
    swarm_price: Decimal = Decimal("0")
    sugar_cost_colony: Decimal = Decimal("0")
    vet_cost_colony: Decimal = Decimal("0")
    packaging_cost_colony: Decimal = Decimal("0")
    other_variable_cost_colony: Decimal = Decimal("0")
    labor_cost_colony: Decimal = Decimal("0")
    depreciation_colony: Decimal = Decimal("0")
    land_cost_colony: Decimal = Decimal("0")
    tax_colony: Decimal = Decimal("0")
    # Optional DSTU 4497:2005 quality indicators
    moisture_pct: Decimal | None = None
    diastase_number: Decimal | None = None
    hmf_mg_kg: Decimal | None = None
    acidity_meq_kg: Decimal | None = None
    invert_sugars_pct: Decimal | None = None
    methodology_version: str = "ufmd-2024.1"

    @field_validator("colonies_count")
    @classmethod
    def count_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("colonies_count must be positive")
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
    propolis_revenue: Decimal
    swarm_revenue: Decimal
    revenue: Decimal
    variable_costs: Decimal
    gm: Decimal
    gm1: Decimal
    gm2: Decimal
    gm3: Decimal
    profit: Decimal
