from decimal import ROUND_HALF_UP, Decimal

_TWO = Decimal("0.01")


def _r(v: Decimal) -> Decimal:
    return v.quantize(_TWO, rounding=ROUND_HALF_UP)


def apply_cascade(
    gm: Decimal,
    labor: Decimal = Decimal("0"),
    depreciation: Decimal = Decimal("0"),
    land_rent: Decimal = Decimal("0"),
    tax: Decimal = Decimal("0"),
) -> dict[str, Decimal]:
    gm1 = _r(gm - labor)
    gm2 = _r(gm1 - depreciation)
    gm3 = _r(gm2 - land_rent)
    profit = _r(gm3 - tax)
    return {"gm1": gm1, "gm2": gm2, "gm3": gm3, "profit": profit}
