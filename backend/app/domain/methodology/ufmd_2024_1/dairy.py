from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_dairy import DairyInput, DairyResult

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: DairyInput) -> DairyResult:
    n = inp.cows_count

    # Revenue: milk + culled cows + calves
    milk_revenue = _r(inp.milk_yield_kg * inp.milk_price_kg * n)
    cull_revenue = _r(inp.cull_cows_head * inp.cull_price_head)
    calves_revenue = _r(inp.calves_head * inp.calves_price_head)
    revenue = _r(milk_revenue + cull_revenue + calves_revenue)

    # Variable costs per herd
    vc_per_cow = _r(
        inp.feed_cost_cow + inp.vet_cost_cow + inp.insemination_cost_cow
        + inp.milk_processing_cost_cow + inp.other_variable_cost_cow
    )
    variable_costs = _r(vc_per_cow * n)

    # Gross Margin
    gm = _r(revenue - variable_costs)
    gm1 = _r(gm - inp.labor_cost_cow * n)
    gm2 = _r(gm1 - inp.depreciation_cow * n)
    gm3 = _r(gm2 - inp.land_cost_cow * n)
    profit = _r(gm3 - inp.tax_cow * n)

    return DairyResult(
        **inp.model_dump(),
        revenue=revenue,
        variable_costs=variable_costs,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
