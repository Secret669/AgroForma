from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_bees import BeesInput, BeesResult

_TWO = Decimal("0.01")
_THOUSAND = Decimal("1000")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: BeesInput) -> BeesResult:
    n = inp.colonies_count
    honey_revenue = _r(n * inp.honey_yield_kg_colony * inp.honey_price_kg)
    wax_revenue = _r(n * inp.wax_yield_kg_colony * inp.wax_price_kg)
    # propolis stored as grams/colony, price is per kg → convert g→kg
    propolis_revenue = _r(n * (inp.propolis_yield_g_colony / _THOUSAND) * inp.propolis_price_kg)
    swarm_revenue = _r(inp.swarms_sold * inp.swarm_price)
    revenue = _r(honey_revenue + wax_revenue + propolis_revenue + swarm_revenue)

    vc = _r(
        (inp.sugar_cost_colony + inp.vet_cost_colony
         + inp.packaging_cost_colony + inp.other_variable_cost_colony)
        * n
    )
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_colony * n)
    gm2 = _r(gm1 - inp.depreciation_colony * n)
    gm3 = _r(gm2 - inp.land_cost_colony * n)
    profit = _r(gm3 - inp.tax_colony * n)

    return BeesResult(
        **inp.model_dump(),
        honey_revenue=honey_revenue,
        wax_revenue=wax_revenue,
        propolis_revenue=propolis_revenue,
        swarm_revenue=swarm_revenue,
        revenue=revenue,
        variable_costs=vc,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
