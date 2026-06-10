from decimal import Decimal

import pytest

from app.schemas.form_dairy import DairyInput
from app.domain.methodology.ufmd_2024_1.dairy import calculate


def make_input(**kwargs: object) -> DairyInput:
    defaults = dict(
        cows_count=Decimal("100"),
        milk_yield_kg=Decimal("6000"),
        milk_price_kg=Decimal("12"),
        cull_cows_head=Decimal("10"),
        cull_price_head=Decimal("30000"),
        calves_head=Decimal("80"),
        calves_price_head=Decimal("5000"),
    )
    defaults.update(kwargs)  # type: ignore[arg-type]
    return DairyInput(**defaults)


def test_revenue_calculation() -> None:
    inp = make_input(
        cows_count=Decimal("10"),
        milk_yield_kg=Decimal("5000"),
        milk_price_kg=Decimal("10"),
        cull_cows_head=Decimal("0"),
        cull_price_head=Decimal("0"),
        calves_head=Decimal("0"),
        calves_price_head=Decimal("0"),
    )
    result = calculate(inp)
    # milk revenue = 10 × 5000 × 10 = 500000
    assert result.revenue == Decimal("500000.00")


def test_variable_costs_and_gm() -> None:
    inp = make_input(
        cows_count=Decimal("10"),
        milk_yield_kg=Decimal("5000"),
        milk_price_kg=Decimal("10"),
        cull_cows_head=Decimal("0"),
        cull_price_head=Decimal("0"),
        calves_head=Decimal("0"),
        calves_price_head=Decimal("0"),
        feed_cost_cow=Decimal("10000"),
    )
    result = calculate(inp)
    assert result.variable_costs == Decimal("100000.00")
    assert result.gm == Decimal("400000.00")


def test_cascade_gm() -> None:
    inp = make_input(
        cows_count=Decimal("1"),
        milk_yield_kg=Decimal("5000"),
        milk_price_kg=Decimal("10"),
        cull_cows_head=Decimal("0"),
        cull_price_head=Decimal("0"),
        calves_head=Decimal("0"),
        calves_price_head=Decimal("0"),
        labor_cost_cow=Decimal("1000"),
        depreciation_cow=Decimal("500"),
        land_cost_cow=Decimal("200"),
        tax_cow=Decimal("100"),
    )
    result = calculate(inp)
    assert result.gm == Decimal("50000.00")
    assert result.gm1 == Decimal("49000.00")
    assert result.gm2 == Decimal("48500.00")
    assert result.gm3 == Decimal("48300.00")
    assert result.profit == Decimal("48200.00")


def test_count_must_be_positive() -> None:
    with pytest.raises(ValueError):
        make_input(cows_count=Decimal("0"))
