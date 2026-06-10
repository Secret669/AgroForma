"""T-08: Regression tests — CalcAdapter maps farm_year ORM rows to the same
calc results as calling the calc engine directly with equivalent inputs.
Validates the field-name mapping is correct for all 6 modules.
"""
from decimal import Decimal
from unittest.mock import MagicMock

import pytest

from app.services.calc_adapter import (
    bees_to_input,
    bulls_to_input,
    crop_to_input,
    dairy_to_input,
    poultry_to_input,
    swine_to_input,
)
from app.domain.methodology.ufmd_2024_1.crop import calculate as crop_calc
from app.domain.methodology.ufmd_2024_1.dairy import calculate as dairy_calc
from app.domain.methodology.ufmd_2024_1.bulls import calculate as bulls_calc
from app.domain.methodology.ufmd_2024_1.swine import calculate as swine_calc
from app.domain.methodology.ufmd_2024_1.poultry import calculate as poultry_calc
from app.domain.methodology.ufmd_2024_1.bees import calculate as bees_calc


def _row(**kwargs) -> MagicMock:
    """Create a mock ORM row with given attribute values."""
    row = MagicMock()
    row.methodology_version = "ufmd-2024.1"
    for k, v in kwargs.items():
        setattr(row, k, v)
    return row


class TestCropAdapter:
    def test_revenue_and_gm_match_direct_calc(self):
        row = _row(
            crop_name="Пшениця озима",
            area_ha=Decimal("100"),
            yield_main_qha=Decimal("55"),
            price_main=Decimal("650"),
            yield_by_product=Decimal("0"),
            price_by_product=Decimal("0"),
            seed_cost_ha=Decimal("1800"),
            fertilizer_n_cost_ha=Decimal("2200"),
            fertilizer_p_cost_ha=Decimal("800"),
            fertilizer_k_cost_ha=Decimal("600"),
            pesticide_cost_ha=Decimal("1500"),
            machinery_cost_ha=Decimal("2500"),
            drying_cost_ha=Decimal("400"),
            other_variable_cost_ha=Decimal("300"),
            land_rent_ha=Decimal("3000"),
            depreciation_ha=Decimal("500"),
            labor_cost_ha=Decimal("600"),
            tax_ha=Decimal("150"),
        )
        inp = crop_to_input(row)
        result = crop_calc(inp)
        # revenue_per_ha = 55 * 650 = 35750 грн/га
        assert result.revenue_per_ha == Decimal("35750.00")
        assert result.revenue == Decimal("3575000.00")
        # total variable = 1800+2200+800+600+1500+2500+400+300 = 10100
        assert result.variable_costs_ha == Decimal("10100.00")
        # gm_per_ha = 35750 - 10100 = 25650
        assert result.gm_per_ha == Decimal("25650.00")
        assert result.gm == Decimal("2565000.00")
        # cascade
        assert result.gm1 == result.gm - Decimal("600") * Decimal("100")
        assert result.gm2 == result.gm1 - Decimal("500") * Decimal("100")
        assert result.gm3 == result.gm2 - Decimal("3000") * Decimal("100")
        assert result.profit == result.gm3 - Decimal("150") * Decimal("100")


class TestDairyAdapter:
    def test_revenue_and_gm(self):
        row = _row(
            cows_count=Decimal("80"),
            milk_yield_kg=Decimal("6500"),
            milk_fat_pct=Decimal("3.7"),
            milk_price_kg=Decimal("14"),
            culled_cows_count=Decimal("8"),
            culled_cow_price=Decimal("18000"),
            calves_sold=Decimal("70"),
            calf_price=Decimal("6000"),
            feed_cost_cow=Decimal("28000"),
            vet_cost_cow=Decimal("1200"),
            insemination_cost_cow=Decimal("500"),
            other_variable_cost_cow=Decimal("1000"),
            labor_cost_cow=Decimal("4000"),
            depreciation_cow=Decimal("2000"),
            land_cost_cow=Decimal("500"),
            tax_cow=Decimal("300"),
        )
        inp = dairy_to_input(row)
        result = dairy_calc(inp)
        # revenue from milk: 80 * 6500 * 14 = 7_280_000
        assert result.revenue > Decimal("7000000")
        assert result.gm is not None
        assert result.profit is not None
        # cascade order
        assert result.gm1 == result.gm - inp.labor_cost_cow * inp.cows_count
        assert result.gm2 == result.gm1 - inp.depreciation_cow * inp.cows_count
        assert result.gm3 == result.gm2 - inp.land_cost_cow * inp.cows_count
        assert result.profit == result.gm3 - inp.tax_cow * inp.cows_count


class TestBullsAdapter:
    def test_total_gain_and_revenue(self):
        row = _row(
            bulls_count=Decimal("50"),
            avg_weight_start_kg=Decimal("200"),
            avg_weight_end_kg=Decimal("520"),
            days_on_feed=200,
            beef_price_kg=Decimal("95"),
            purchase_cost_head=Decimal("18000"),
            feed_cost_head=Decimal("14000"),
            vet_cost_head=Decimal("800"),
            other_variable_cost_head=Decimal("600"),
            labor_cost_head=Decimal("2000"),
            depreciation_head=Decimal("800"),
            land_cost_head=Decimal("300"),
            tax_head=Decimal("200"),
        )
        inp = bulls_to_input(row)
        result = bulls_calc(inp)
        # total_gain = (520-200)*50 = 16000 kg
        assert result.total_gain_kg == Decimal("16000")
        # revenue = 16000 * 95 = 1_520_000
        assert result.revenue == Decimal("1520000.00")
        assert result.gm is not None
        assert result.profit < result.gm  # profit after all deductions


class TestSwineAdapter:
    def test_direct_mapping(self):
        row = _row(
            sows_count=Decimal("20"),
            piglets_per_sow=Decimal("22"),
            avg_weight_end_kg=Decimal("115"),
            pork_price_kg=Decimal("72"),
            feed_cost_sow=Decimal("12000"),
            vet_cost_sow=Decimal("500"),
            piglet_purchase_cost_sow=Decimal("0"),
            other_variable_cost_sow=Decimal("400"),
            labor_cost_sow=Decimal("2000"),
            depreciation_sow=Decimal("800"),
            land_cost_sow=Decimal("200"),
            tax_sow=Decimal("150"),
        )
        inp = swine_to_input(row)
        # adapter passes through all _sow fields directly; calc engine aggregates internally
        assert inp.sows_count == Decimal("20")
        assert inp.piglets_per_sow == Decimal("22")
        result = swine_calc(inp)
        # revenue = 20 * 22 * 115 * 72 = 3_643_200
        assert result.revenue == Decimal("3643200.00")
        assert result.gm is not None


class TestPoultryAdapter:
    def test_direct_field_mapping(self):
        row = _row(
            birds_count=Decimal("2000"),
            production_cycle_days=42,
            avg_weight_end_kg=Decimal("2.2"),
            meat_price_kg=Decimal("82"),
            eggs_per_hen=Decimal("0"),
            egg_price_unit=Decimal("0"),
            feed_cost_bird=Decimal("60"),
            vet_cost_bird=Decimal("5"),
            chick_cost_bird=Decimal("15"),
            other_variable_cost_bird=Decimal("8"),
            labor_cost_bird=Decimal("12"),
            depreciation_bird=Decimal("5"),
            land_cost_bird=Decimal("2"),
            tax_bird=Decimal("1"),
        )
        inp = poultry_to_input(row)
        # chick_cost_bird and other_variable_cost_bird are passed through separately
        assert inp.chick_cost_bird == Decimal("15")
        assert inp.other_variable_cost_bird == Decimal("8")
        assert inp.production_cycle_days == 42  # must stay int
        result = poultry_calc(inp)
        # revenue = 2000 * 2.2 * 82 = 360_800
        assert result.revenue == Decimal("360800.00")


class TestBeesAdapter:
    def test_direct_field_mapping(self):
        row = _row(
            colonies_count=Decimal("40"),
            honey_yield_kg_colony=Decimal("32"),
            honey_price_kg=Decimal("155"),
            wax_yield_kg_colony=Decimal("1.2"),
            wax_price_kg=Decimal("300"),
            propolis_yield_g_colony=Decimal("80"),
            propolis_price_kg=Decimal("1500"),
            swarms_sold=Decimal("5"),
            swarm_price=Decimal("2500"),
            sugar_cost_colony=Decimal("400"),
            vet_cost_colony=Decimal("150"),
            packaging_cost_colony=Decimal("200"),
            other_variable_cost_colony=Decimal("100"),
            labor_cost_colony=Decimal("600"),
            depreciation_colony=Decimal("300"),
            land_cost_colony=Decimal("50"),
            tax_colony=Decimal("80"),
        )
        inp = bees_to_input(row)
        # adapter passes propolis in grams as-is; calc engine handles unit conversion
        assert inp.propolis_yield_g_colony == Decimal("80")
        assert inp.colonies_count == Decimal("40")
        result = bees_calc(inp)
        # honey_revenue = 40 * 32 * 155 = 198_400
        assert result.honey_revenue == Decimal("198400.00")
        assert result.revenue > result.honey_revenue  # includes wax/propolis
        assert result.gm is not None
        assert result.profit <= result.gm
