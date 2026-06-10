"""Unit tests for swine, poultry, and bees calc engines."""
from decimal import Decimal

import pytest

from app.schemas.form_swine import SwineInput
from app.schemas.form_poultry import PoultryInput
from app.schemas.form_bees import BeesInput
from app.domain.methodology.ufmd_2024_1.swine import calculate as calc_swine
from app.domain.methodology.ufmd_2024_1.poultry import calculate as calc_poultry
from app.domain.methodology.ufmd_2024_1.bees import calculate as calc_bees


# ─── Swine ──────────────────────────────────────────────────────────────────

def test_swine_total_pigs_and_revenue() -> None:
    inp = SwineInput(
        sows_count=Decimal("10"),
        piglets_per_sow=Decimal("20"),
        avg_weight_end_kg=Decimal("100"),
        pork_price_kg=Decimal("70"),
    )
    result = calc_swine(inp)
    # total_pigs = 10 × 20 = 200
    assert result.total_pigs == Decimal("200.00")
    # revenue = 200 × 100 × 70 = 1_400_000
    assert result.revenue == Decimal("1400000.00")


def test_swine_gm() -> None:
    inp = SwineInput(
        sows_count=Decimal("10"),
        piglets_per_sow=Decimal("20"),
        avg_weight_end_kg=Decimal("100"),
        pork_price_kg=Decimal("70"),
        feed_cost_sow=Decimal("10000"),
    )
    result = calc_swine(inp)
    assert result.variable_costs == Decimal("100000.00")
    assert result.gm == Decimal("1300000.00")


def test_swine_count_positive() -> None:
    with pytest.raises(ValueError):
        SwineInput(sows_count=Decimal("0"), piglets_per_sow=Decimal("10"),
                   avg_weight_end_kg=Decimal("100"), pork_price_kg=Decimal("70"))


# ─── Poultry ────────────────────────────────────────────────────────────────

def test_poultry_revenue() -> None:
    inp = PoultryInput(
        birds_count=Decimal("1000"),
        production_cycle_days=42,
        avg_weight_end_kg=Decimal("2"),
        meat_price_kg=Decimal("80"),
    )
    result = calc_poultry(inp)
    # meat revenue = 1000 × 2 × 80 = 160000
    assert result.revenue == Decimal("160000.00")


def test_poultry_with_eggs() -> None:
    inp = PoultryInput(
        birds_count=Decimal("100"),
        production_cycle_days=365,
        avg_weight_end_kg=Decimal("0"),
        meat_price_kg=Decimal("1"),
        eggs_per_hen=Decimal("300"),
        egg_price_unit=Decimal("5"),
    )
    result = calc_poultry(inp)
    # egg revenue = 100 × 300 × 5 = 150000; meat = 0
    assert result.revenue == Decimal("150000.00")


def test_poultry_count_positive() -> None:
    with pytest.raises(ValueError):
        PoultryInput(birds_count=Decimal("0"), production_cycle_days=42,
                     avg_weight_end_kg=Decimal("2"), meat_price_kg=Decimal("80"))


# ─── Bees ───────────────────────────────────────────────────────────────────

def test_bees_honey_revenue() -> None:
    inp = BeesInput(
        colonies_count=Decimal("30"),
        honey_yield_kg_colony=Decimal("30"),
        honey_price_kg=Decimal("150"),
    )
    result = calc_bees(inp)
    # honey_revenue = 30 × 30 × 150 = 135000
    assert result.honey_revenue == Decimal("135000.00")
    assert result.revenue == Decimal("135000.00")


def test_bees_wax_and_propolis() -> None:
    inp = BeesInput(
        colonies_count=Decimal("10"),
        honey_yield_kg_colony=Decimal("0"),
        honey_price_kg=Decimal("1"),
        wax_yield_kg_colony=Decimal("1"),
        wax_price_kg=Decimal("100"),
        propolis_yield_g_colony=Decimal("100"),  # 100g = 0.1 kg
        propolis_price_kg=Decimal("1000"),
    )
    result = calc_bees(inp)
    # wax = 10 × 1 × 100 = 1000
    assert result.wax_revenue == Decimal("1000.00")
    # propolis = 10 × 0.1 × 1000 = 1000
    assert result.propolis_revenue == Decimal("1000.00")


def test_bees_colonies_positive() -> None:
    with pytest.raises(ValueError):
        BeesInput(colonies_count=Decimal("0"), honey_yield_kg_colony=Decimal("30"),
                  honey_price_kg=Decimal("150"))
