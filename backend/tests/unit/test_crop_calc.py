from decimal import Decimal

import pytest

from app.domain.methodology.ufmd_2024_1.crop import calculate
from app.schemas.form_crop import CropInput


def make_input(**kwargs: object) -> CropInput:
    defaults = dict(
        crop_name="Пшениця",
        area_ha=Decimal("100"),
        yield_main_qha=Decimal("50"),
        price_main=Decimal("200"),
        seed_cost_ha=Decimal("500"),
        fertilizer_n_cost_ha=Decimal("800"),
        fertilizer_p_cost_ha=Decimal("400"),
        fertilizer_k_cost_ha=Decimal("300"),
        pesticide_cost_ha=Decimal("600"),
        machinery_cost_ha=Decimal("900"),
        land_rent_ha=Decimal("1500"),
        depreciation_ha=Decimal("300"),
        labor_cost_ha=Decimal("200"),
        tax_ha=Decimal("100"),
    )
    defaults.update(kwargs)  # type: ignore[arg-type]
    return CropInput(**defaults)


def test_revenue_calculation() -> None:
    inp = make_input(yield_main_qha=Decimal("50"), price_main=Decimal("200"), area_ha=Decimal("100"))
    result = calculate(inp)
    # revenue_per_ha = 50 ц/га × 200 грн/ц = 10000 UAH/ha
    assert result.revenue_per_ha == Decimal("10000.00")
    # revenue = 10000 * 100 = 1000000
    assert result.revenue == Decimal("1000000.00")


def test_gross_margin_calculation() -> None:
    inp = make_input(
        yield_main_qha=Decimal("50"),
        price_main=Decimal("200"),
        area_ha=Decimal("100"),
        seed_cost_ha=Decimal("500"),
        fertilizer_n_cost_ha=Decimal("0"),
        fertilizer_p_cost_ha=Decimal("0"),
        fertilizer_k_cost_ha=Decimal("0"),
        pesticide_cost_ha=Decimal("0"),
        machinery_cost_ha=Decimal("0"),
        land_rent_ha=Decimal("0"),
        depreciation_ha=Decimal("0"),
        labor_cost_ha=Decimal("0"),
        tax_ha=Decimal("0"),
    )
    result = calculate(inp)
    assert result.variable_costs_ha == Decimal("500.00")
    assert result.gm_per_ha == Decimal("9500.00")  # 10000 - 500


def test_cascade_gm1_gm2_gm3_profit() -> None:
    inp = make_input(
        yield_main_qha=Decimal("50"),
        price_main=Decimal("1000"),  # big price
        area_ha=Decimal("10"),
        seed_cost_ha=Decimal("0"),
        fertilizer_n_cost_ha=Decimal("0"),
        fertilizer_p_cost_ha=Decimal("0"),
        fertilizer_k_cost_ha=Decimal("0"),
        pesticide_cost_ha=Decimal("0"),
        machinery_cost_ha=Decimal("0"),
        labor_cost_ha=Decimal("200"),
        depreciation_ha=Decimal("100"),
        land_rent_ha=Decimal("50"),
        tax_ha=Decimal("20"),
    )
    result = calculate(inp)
    # revenue_per_ha = 50 ц/га × 1000 грн/ц = 50000
    # gm = 50000 * 10 = 500000
    assert result.gm == Decimal("500000.00")
    # gm1 = 500000 - 200*10 = 498000
    assert result.gm1 == Decimal("498000.00")
    # gm2 = 498000 - 100*10 = 497000
    assert result.gm2 == Decimal("497000.00")
    # gm3 = 497000 - 50*10 = 496500
    assert result.gm3 == Decimal("496500.00")
    # profit = 496500 - 20*10 = 496300
    assert result.profit == Decimal("496300.00")


def test_zero_area_raises() -> None:
    with pytest.raises(ValueError, match="area_ha"):
        make_input(area_ha=Decimal("0"))


def test_negative_yield_raises() -> None:
    with pytest.raises(ValueError, match="yield_main_qha"):
        make_input(yield_main_qha=Decimal("-1"))


def test_zero_price_raises() -> None:
    with pytest.raises(ValueError, match="price_main"):
        make_input(price_main=Decimal("0"))


def test_missing_optional_defaults_to_zero() -> None:
    inp = CropInput(
        crop_name="Кукурудза",
        area_ha=Decimal("50"),
        yield_main_qha=Decimal("80"),
        price_main=Decimal("150"),
    )
    result = calculate(inp)
    assert result.variable_costs_ha == Decimal("0.00")
    assert result.gm == result.revenue
