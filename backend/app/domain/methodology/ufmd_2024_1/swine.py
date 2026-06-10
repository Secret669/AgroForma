from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_swine import SwineInput, SwineResult

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: SwineInput) -> SwineResult:
    total_pigs = _r(inp.sows_count * inp.piglets_per_sow)
    revenue = _r(total_pigs * inp.avg_weight_end_kg * inp.pork_price_kg)

    vc = _r(
        (inp.feed_cost_sow + inp.vet_cost_sow
         + inp.piglet_purchase_cost_sow + inp.other_variable_cost_sow)
        * inp.sows_count
    )
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_sow * inp.sows_count)
    gm2 = _r(gm1 - inp.depreciation_sow * inp.sows_count)
    gm3 = _r(gm2 - inp.land_cost_sow * inp.sows_count)
    profit = _r(gm3 - inp.tax_sow * inp.sows_count)

    return SwineResult(
        **inp.model_dump(),
        total_pigs=total_pigs,
        revenue=revenue,
        variable_costs=vc,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
