from decimal import Decimal

import pytest

from app.schemas.form_bulls import BullsInput
from app.domain.methodology.ufmd_2024_1.bulls import calculate


def make_input(**kwargs: object) -> BullsInput:
    defaults = dict(
        bulls_count=Decimal("50"),
        avg_weight_start_kg=Decimal("200"),
        avg_weight_end_kg=Decimal("500"),
        days_on_feed=180,
        beef_price_kg=Decimal("90"),
    )
    defaults.update(kwargs)  # type: ignore[arg-type]
    return BullsInput(**defaults)


def test_revenue_calculation() -> None:
    inp = make_input(
        bulls_count=Decimal("10"),
        avg_weight_start_kg=Decimal("100"),
        avg_weight_end_kg=Decimal("400"),
        beef_price_kg=Decimal("100"),
    )
    result = calculate(inp)
    # gain per head = 300 kg, total_gain = 3000 kg, revenue = 300000
    assert result.total_gain_kg == Decimal("3000.00")
    assert result.revenue == Decimal("300000.00")


def test_gross_margin() -> None:
    inp = make_input(
        bulls_count=Decimal("10"),
        avg_weight_start_kg=Decimal("100"),
        avg_weight_end_kg=Decimal("400"),
        beef_price_kg=Decimal("100"),
        feed_cost_head=Decimal("5000"),
    )
    result = calculate(inp)
    assert result.variable_costs == Decimal("50000.00")
    assert result.gm == Decimal("250000.00")


def test_cascade() -> None:
    inp = make_input(
        bulls_count=Decimal("1"),
        avg_weight_start_kg=Decimal("0"),
        avg_weight_end_kg=Decimal("500"),
        beef_price_kg=Decimal("10"),
        labor_cost_head=Decimal("100"),
        depreciation_head=Decimal("50"),
        land_cost_head=Decimal("30"),
        tax_head=Decimal("20"),
    )
    result = calculate(inp)
    assert result.gm == Decimal("5000.00")
    assert result.gm1 == Decimal("4900.00")
    assert result.gm2 == Decimal("4850.00")
    assert result.gm3 == Decimal("4820.00")
    assert result.profit == Decimal("4800.00")


def test_count_must_be_positive() -> None:
    with pytest.raises(ValueError, match="bulls_count"):
        make_input(bulls_count=Decimal("0"))


def test_price_must_be_positive() -> None:
    with pytest.raises(ValueError, match="beef_price_kg"):
        make_input(beef_price_kg=Decimal("0"))
