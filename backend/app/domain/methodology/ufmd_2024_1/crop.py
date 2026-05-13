from decimal import ROUND_HALF_UP, Decimal

from app.schemas.form_crop import CropInput, CropResult

_TWO = Decimal("0.01")


def _round(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def calculate(inp: CropInput) -> CropResult:
    # Revenue per hectare: yield (q/ha) * price (UAH/q) / 100 + by-product
    revenue_per_ha = _round(
        inp.yield_main_qha * inp.price_main / Decimal("100")
        + inp.yield_by_product * inp.price_by_product / Decimal("100")
    )
    revenue = _round(revenue_per_ha * inp.area_ha)

    # Proportional variable costs per hectare
    variable_costs_ha = _round(
        inp.seed_cost_ha
        + inp.fertilizer_n_cost_ha
        + inp.fertilizer_p_cost_ha
        + inp.fertilizer_k_cost_ha
        + inp.pesticide_cost_ha
        + inp.machinery_cost_ha
        + inp.drying_cost_ha
        + inp.other_variable_cost_ha
    )

    # Gross Margin (GM) = Revenue - Variable Costs
    gm_per_ha = _round(revenue_per_ha - variable_costs_ha)
    gm = _round(gm_per_ha * inp.area_ha)

    # GM-I: after labor costs
    gm1 = _round(gm - inp.labor_cost_ha * inp.area_ha)

    # GM-II: after depreciation
    gm2 = _round(gm1 - inp.depreciation_ha * inp.area_ha)

    # GM-III: after land rent
    gm3 = _round(gm2 - inp.land_rent_ha * inp.area_ha)

    # Profit: after tax
    profit = _round(gm3 - inp.tax_ha * inp.area_ha)

    return CropResult(
        **inp.model_dump(),
        revenue_per_ha=revenue_per_ha,
        revenue=revenue,
        variable_costs_ha=variable_costs_ha,
        gm_per_ha=gm_per_ha,
        gm=gm,
        gm1=gm1,
        gm2=gm2,
        gm3=gm3,
        profit=profit,
    )
