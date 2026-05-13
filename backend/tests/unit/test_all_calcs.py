"""Unit tests for all 6 UFMD-2024.1 calc-engine modules."""
from decimal import Decimal

import pytest

from app.domain.methodology.ufmd_2024_1.crop import CropInput, calculate as crop_calc
from app.domain.methodology.ufmd_2024_1.dairy import calculate as dairy_calc
from app.domain.methodology.ufmd_2024_1.bulls import BullsInput, calculate as bulls_calc
from app.domain.methodology.ufmd_2024_1.swine import SwineInput, calculate as swine_calc
from app.domain.methodology.ufmd_2024_1.poultry import PoultryInput, calculate as poultry_calc
from app.domain.methodology.ufmd_2024_1.bees import BeesInput, calculate as bees_calc
from app.schemas.form_dairy import DairyInput


# ── Crop ──────────────────────────────────────────────────────────────────────

class TestCropCalc:
    def _make_input(self, **overrides):
        defaults = dict(
            crop_name="Пшениця",
            area_ha=Decimal("100"),
            yield_main_qha=Decimal("50"),
            price_main=Decimal("400"),
            seed_cost_ha=Decimal("1000"),
            fertilizer_n_cost_ha=Decimal("500"),
            fertilizer_p_cost_ha=Decimal("300"),
            fertilizer_k_cost_ha=Decimal("200"),
            pesticide_cost_ha=Decimal("400"),
            machinery_cost_ha=Decimal("600"),
            drying_cost_ha=Decimal("100"),
            other_variable_cost_ha=Decimal("100"),
            land_rent_ha=Decimal("300"),
            depreciation_ha=Decimal("200"),
            labor_cost_ha=Decimal("150"),
            tax_ha=Decimal("50"),
        )
        defaults.update(overrides)
        return CropInput(**defaults)

    def test_revenue_calculation(self):
        inp = self._make_input()
        res = crop_calc(inp)
        # revenue_per_ha = 50 * 400 / 100 = 200 грн/ц * 50 ц = but formula: yield * price / 100 for q/ha to tonne
        # Actually: revenue_per_ha = yield_qha * price_per_q / 100? Let's check actual formula
        # From spec: revenue_per_ha = yield_main_qha * price_main / 100 (ц/га * грн/ц / 100 = тис/га)
        # But price is грн/ц so: 50 ц/га * 400 грн/ц = 20000 грн/га
        assert res.revenue_per_ha == Decimal("20000.00")
        assert res.revenue == Decimal("2000000.00")

    def test_gm_cascade(self):
        inp = self._make_input()
        res = crop_calc(inp)
        vc_ha = Decimal("1000") + Decimal("500") + Decimal("300") + Decimal("200") + Decimal("400") + Decimal("600") + Decimal("100") + Decimal("100")
        assert res.variable_costs_ha == vc_ha
        assert res.gm_per_ha == res.revenue_per_ha - vc_ha
        assert res.gm == res.gm_per_ha * inp.area_ha
        assert res.gm1 == res.gm - inp.labor_cost_ha * inp.area_ha
        assert res.gm2 == res.gm1 - inp.depreciation_ha * inp.area_ha
        assert res.gm3 == res.gm2 - inp.land_rent_ha * inp.area_ha
        assert res.profit == res.gm3 - inp.tax_ha * inp.area_ha

    def test_zero_area_raises(self):
        with pytest.raises(Exception):
            CropInput(crop_name="X", area_ha=Decimal("0"), yield_main_qha=Decimal("50"), price_main=Decimal("100"))

    def test_negative_price_raises(self):
        with pytest.raises(Exception):
            CropInput(crop_name="X", area_ha=Decimal("100"), yield_main_qha=Decimal("50"), price_main=Decimal("-1"))

    def test_zero_optionals_default(self):
        inp = CropInput(crop_name="X", area_ha=Decimal("1"), yield_main_qha=Decimal("10"), price_main=Decimal("100"))
        res = crop_calc(inp)
        assert res.variable_costs_ha == Decimal("0.00")
        assert res.gm == res.revenue


# ── Dairy ────────────────────────────────────────────────────────────────────

class TestDairyCalc:
    def _make_input(self):
        return DairyInput(
            cows_count=Decimal("100"),
            milk_yield_kg=Decimal("6000"),
            milk_price_kg=Decimal("10"),
            cull_cows_head=Decimal("10"),
            cull_price_head=Decimal("30000"),
            calves_head=Decimal("80"),
            calves_price_head=Decimal("5000"),
            feed_cost_cow=Decimal("20000"),
            vet_cost_cow=Decimal("1000"),
            insemination_cost_cow=Decimal("500"),
            milk_processing_cost_cow=Decimal("2000"),
            other_variable_cost_cow=Decimal("500"),
            labor_cost_cow=Decimal("3000"),
            depreciation_cow=Decimal("2000"),
            land_cost_cow=Decimal("500"),
            tax_cow=Decimal("200"),
        )

    def test_revenue(self):
        inp = self._make_input()
        res = dairy_calc(inp)
        milk_rev = Decimal("100") * Decimal("6000") * Decimal("10")
        cull_rev = Decimal("10") * Decimal("30000")
        calves_rev = Decimal("80") * Decimal("5000")
        expected = milk_rev + cull_rev + calves_rev
        assert res.revenue == expected

    def test_cascade(self):
        inp = self._make_input()
        res = dairy_calc(inp)
        assert res.gm == res.revenue - res.variable_costs
        assert res.gm1 == res.gm - inp.labor_cost_cow * inp.cows_count
        assert res.gm2 == res.gm1 - inp.depreciation_cow * inp.cows_count
        assert res.gm3 == res.gm2 - inp.land_cost_cow * inp.cows_count
        assert res.profit == res.gm3 - inp.tax_cow * inp.cows_count


# ── Bulls ─────────────────────────────────────────────────────────────────────

class TestBullsCalc:
    def test_basic_revenue(self):
        inp = BullsInput(
            head_count=Decimal("50"),
            avg_weight_start_kg=Decimal("100"),
            avg_weight_end_kg=Decimal("400"),
            days_on_feed=Decimal("180"),
            beef_price_kg=Decimal("80"),
        )
        res = bulls_calc(inp)
        # gain = 300 kg/head, 50 heads, price 80/kg
        assert res.total_gain_kg == Decimal("50") * Decimal("300")
        assert res.revenue == Decimal("50") * Decimal("300") * Decimal("80")

    def test_cascade(self):
        inp = BullsInput(
            head_count=Decimal("10"),
            avg_weight_start_kg=Decimal("150"),
            avg_weight_end_kg=Decimal("350"),
            days_on_feed=Decimal("200"),
            beef_price_kg=Decimal("70"),
            feed_cost_head=Decimal("5000"),
            vet_cost_head=Decimal("500"),
            labor_cost_head=Decimal("1000"),
            depreciation_head=Decimal("500"),
            land_cost_head=Decimal("200"),
            tax_head=Decimal("100"),
        )
        res = bulls_calc(inp)
        assert res.gm1 == res.gm - inp.labor_cost_head * inp.head_count
        assert res.profit == res.gm3 - inp.tax_head * inp.head_count


# ── Swine ─────────────────────────────────────────────────────────────────────

class TestSwineCalc:
    def test_basic(self):
        inp = SwineInput(
            head_count=Decimal("200"),
            avg_weight_kg=Decimal("100"),
            pork_price_kg=Decimal("90"),
            feed_cost_head=Decimal("2000"),
        )
        res = swine_calc(inp)
        assert res.revenue == Decimal("200") * Decimal("100") * Decimal("90")
        assert res.variable_costs == Decimal("200") * Decimal("2000")


# ── Poultry ───────────────────────────────────────────────────────────────────

class TestPoultryCalc:
    def test_meat_and_egg_revenue(self):
        inp = PoultryInput(
            head_count=Decimal("1000"),
            avg_weight_kg=Decimal("2"),
            poultry_price_kg=Decimal("70"),
            eggs_per_hen=Decimal("250"),
            egg_price_unit=Decimal("5"),
        )
        res = poultry_calc(inp)
        meat_rev = Decimal("1000") * Decimal("2") * Decimal("70")
        egg_rev = Decimal("1000") * Decimal("250") * Decimal("5")
        assert res.revenue == meat_rev + egg_rev

    def test_zero_eggs(self):
        inp = PoultryInput(
            head_count=Decimal("500"),
            avg_weight_kg=Decimal("3"),
            poultry_price_kg=Decimal("60"),
        )
        res = poultry_calc(inp)
        assert res.revenue == Decimal("500") * Decimal("3") * Decimal("60")


# ── Bees ──────────────────────────────────────────────────────────────────────

class TestBeesCalc:
    def test_honey_only(self):
        inp = BeesInput(
            hives_count=Decimal("50"),
            honey_kg_per_hive=Decimal("30"),
            honey_price_kg=Decimal("200"),
        )
        res = bees_calc(inp)
        assert res.honey_revenue == Decimal("50") * Decimal("30") * Decimal("200")
        assert res.wax_revenue == Decimal("0.00")
        assert res.pollen_revenue == Decimal("0.00")

    def test_multi_product(self):
        inp = BeesInput(
            hives_count=Decimal("10"),
            honey_kg_per_hive=Decimal("20"),
            honey_price_kg=Decimal("150"),
            wax_kg_per_hive=Decimal("2"),
            wax_price_kg=Decimal("300"),
            pollen_kg_per_hive=Decimal("1"),
            pollen_price_kg=Decimal("500"),
        )
        res = bees_calc(inp)
        assert res.revenue == res.honey_revenue + res.wax_revenue + res.pollen_revenue

    def test_negative_hives_raises(self):
        with pytest.raises(Exception):
            BeesInput(hives_count=Decimal("-1"), honey_kg_per_hive=Decimal("10"), honey_price_kg=Decimal("100"))

    def test_cascade(self):
        inp = BeesInput(
            hives_count=Decimal("20"),
            honey_kg_per_hive=Decimal("25"),
            honey_price_kg=Decimal("180"),
            feed_cost_hive=Decimal("500"),
            treatment_cost_hive=Decimal("200"),
            labor_cost_hive=Decimal("300"),
            depreciation_hive=Decimal("150"),
            land_cost_hive=Decimal("50"),
            tax_hive=Decimal("30"),
        )
        res = bees_calc(inp)
        n = inp.hives_count
        assert res.gm == res.revenue - res.variable_costs
        assert res.gm1 == res.gm - inp.labor_cost_hive * n
        assert res.gm2 == res.gm1 - inp.depreciation_hive * n
        assert res.gm3 == res.gm2 - inp.land_cost_hive * n
        assert res.profit == res.gm3 - inp.tax_hive * n
