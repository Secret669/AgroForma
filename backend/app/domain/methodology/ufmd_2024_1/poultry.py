from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_poultry import PoultryInput, PoultryResult

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: PoultryInput) -> PoultryResult:
    n = inp.birds_count
    meat_revenue = _r(n * inp.avg_weight_end_kg * inp.meat_price_kg)
    egg_revenue = _r(n * inp.eggs_per_hen * inp.egg_price_unit)
    revenue = _r(meat_revenue + egg_revenue)

    vc = _r(
        (inp.feed_cost_bird + inp.vet_cost_bird
         + inp.chick_cost_bird + inp.other_variable_cost_bird)
        * n
    )
    gm = _r(revenue - vc)
    gm1 = _r(gm - inp.labor_cost_bird * n)
    gm2 = _r(gm1 - inp.depreciation_bird * n)
    gm3 = _r(gm2 - inp.land_cost_bird * n)
    profit = _r(gm3 - inp.tax_bird * n)

    return PoultryResult(
        **inp.model_dump(),
        revenue=revenue,
        variable_costs=vc,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
