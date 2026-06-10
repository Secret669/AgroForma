from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_bulls import BullsInput, BullsResult

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: BullsInput) -> BullsResult:
    n = inp.bulls_count
    total_gain_kg = _r((inp.avg_weight_end_kg - inp.avg_weight_start_kg) * n)
    # Revenue = value of weight gained (UFMD approach when purchase_cost is in VC)
    revenue = _r(total_gain_kg * inp.beef_price_kg)

    vc_per_head = _r(
        inp.feed_cost_head + inp.vet_cost_head
        + inp.other_variable_cost_head + inp.purchase_cost_head
    )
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
