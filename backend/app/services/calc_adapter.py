"""Adapters that map farm_year_*_data ORM rows to Pydantic calc Input schemas.

For most modules the DB field names match the Input schema field names exactly.
Only DairyInput has 4 mismatches (culled/calves naming).
"""
from decimal import Decimal

from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData
from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
from app.schemas.form_bees import BeesInput
from app.schemas.form_bulls import BullsInput
from app.schemas.form_crop import CropInput
from app.schemas.form_dairy import DairyInput
from app.schemas.form_poultry import PoultryInput
from app.schemas.form_swine import SwineInput

_ZERO = Decimal("0")


def crop_to_input(row: FarmYearCropData) -> CropInput:
    return CropInput(
        crop_name=row.crop_name or "",
        area_ha=row.area_ha or _ZERO,
        yield_main_qha=row.yield_main_qha or _ZERO,
        price_main=row.price_main or _ZERO,
        yield_by_product=row.yield_by_product or _ZERO,
        price_by_product=row.price_by_product or _ZERO,
        subsidy_ha=row.subsidy_ha or _ZERO,
        seed_cost_ha=row.seed_cost_ha or _ZERO,
        fertilizer_n_cost_ha=row.fertilizer_n_cost_ha or _ZERO,
        fertilizer_p_cost_ha=row.fertilizer_p_cost_ha or _ZERO,
        fertilizer_k_cost_ha=row.fertilizer_k_cost_ha or _ZERO,
        pesticide_cost_ha=row.pesticide_cost_ha or _ZERO,
        machinery_cost_ha=row.machinery_cost_ha or _ZERO,
        drying_cost_ha=row.drying_cost_ha or _ZERO,
        other_variable_cost_ha=row.other_variable_cost_ha or _ZERO,
        land_rent_ha=row.land_rent_ha or _ZERO,
        depreciation_ha=row.depreciation_ha or _ZERO,
        labor_cost_ha=row.labor_cost_ha or _ZERO,
        tax_ha=row.tax_ha or _ZERO,
        methodology_version=row.methodology_version or "ufmd-2024.1",
    )


def dairy_to_input(row: FarmYearDairyData) -> DairyInput:
    # DB uses culled_cows_count/culled_cow_price/calves_sold/calf_price;
    # DairyInput uses cull_cows_head/cull_price_head/calves_head/calves_price_head.
    return DairyInput(
        cows_count=row.cows_count or _ZERO,
        milk_yield_kg=row.milk_yield_kg or _ZERO,
        milk_fat_pct=row.milk_fat_pct or Decimal("3.6"),
        milk_price_kg=row.milk_price_kg or _ZERO,
        cull_cows_head=row.culled_cows_count or _ZERO,
        cull_price_head=row.culled_cow_price or _ZERO,
        calves_head=row.calves_sold or _ZERO,
        calves_price_head=row.calf_price or _ZERO,
        milk_processing_cost_cow=_ZERO,
        feed_cost_cow=row.feed_cost_cow or _ZERO,
        vet_cost_cow=row.vet_cost_cow or _ZERO,
        insemination_cost_cow=row.insemination_cost_cow or _ZERO,
        other_variable_cost_cow=row.other_variable_cost_cow or _ZERO,
        labor_cost_cow=row.labor_cost_cow or _ZERO,
        depreciation_cow=row.depreciation_cow or _ZERO,
        land_cost_cow=row.land_cost_cow or _ZERO,
        tax_cow=row.tax_cow or _ZERO,
    )


def bulls_to_input(row: FarmYearBullsData) -> BullsInput:
    # DB field names match BullsInput exactly; days_on_feed stays int.
    return BullsInput(
        bulls_count=row.bulls_count or _ZERO,
        avg_weight_start_kg=row.avg_weight_start_kg or _ZERO,
        avg_weight_end_kg=row.avg_weight_end_kg or _ZERO,
        days_on_feed=int(row.days_on_feed or 0),
        beef_price_kg=row.beef_price_kg or _ZERO,
        purchase_cost_head=row.purchase_cost_head or _ZERO,
        feed_cost_head=row.feed_cost_head or _ZERO,
        vet_cost_head=row.vet_cost_head or _ZERO,
        other_variable_cost_head=row.other_variable_cost_head or _ZERO,
        labor_cost_head=row.labor_cost_head or _ZERO,
        depreciation_head=row.depreciation_head or _ZERO,
        land_cost_head=row.land_cost_head or _ZERO,
        tax_head=row.tax_head or _ZERO,
    )


def swine_to_input(row: FarmYearSwineData) -> SwineInput:
    # DB field names match SwineInput exactly (all _sow suffix, per-sow costs).
    return SwineInput(
        sows_count=row.sows_count or _ZERO,
        piglets_per_sow=row.piglets_per_sow or _ZERO,
        avg_weight_end_kg=row.avg_weight_end_kg or _ZERO,
        pork_price_kg=row.pork_price_kg or _ZERO,
        feed_cost_sow=row.feed_cost_sow or _ZERO,
        vet_cost_sow=row.vet_cost_sow or _ZERO,
        piglet_purchase_cost_sow=row.piglet_purchase_cost_sow or _ZERO,
        other_variable_cost_sow=row.other_variable_cost_sow or _ZERO,
        labor_cost_sow=row.labor_cost_sow or _ZERO,
        depreciation_sow=row.depreciation_sow or _ZERO,
        land_cost_sow=row.land_cost_sow or _ZERO,
        tax_sow=row.tax_sow or _ZERO,
    )


def poultry_to_input(row: FarmYearPoultryData) -> PoultryInput:
    # DB field names match PoultryInput exactly; production_cycle_days stays int.
    return PoultryInput(
        birds_count=row.birds_count or _ZERO,
        production_cycle_days=int(row.production_cycle_days or 0),
        avg_weight_end_kg=row.avg_weight_end_kg or _ZERO,
        meat_price_kg=row.meat_price_kg or _ZERO,
        eggs_per_hen=row.eggs_per_hen or _ZERO,
        egg_price_unit=row.egg_price_unit or _ZERO,
        feed_cost_bird=row.feed_cost_bird or _ZERO,
        vet_cost_bird=row.vet_cost_bird or _ZERO,
        chick_cost_bird=row.chick_cost_bird or _ZERO,
        other_variable_cost_bird=row.other_variable_cost_bird or _ZERO,
        labor_cost_bird=row.labor_cost_bird or _ZERO,
        depreciation_bird=row.depreciation_bird or _ZERO,
        land_cost_bird=row.land_cost_bird or _ZERO,
        tax_bird=row.tax_bird or _ZERO,
    )


def bees_to_input(row: FarmYearBeesData) -> BeesInput:
    # DB field names match BeesInput exactly (all _colony suffix).
    return BeesInput(
        colonies_count=row.colonies_count or _ZERO,
        honey_yield_kg_colony=row.honey_yield_kg_colony or _ZERO,
        honey_price_kg=row.honey_price_kg or _ZERO,
        wax_yield_kg_colony=row.wax_yield_kg_colony or _ZERO,
        wax_price_kg=row.wax_price_kg or _ZERO,
        propolis_yield_g_colony=row.propolis_yield_g_colony or _ZERO,
        propolis_price_kg=row.propolis_price_kg or _ZERO,
        swarms_sold=row.swarms_sold or _ZERO,
        swarm_price=row.swarm_price or _ZERO,
        sugar_cost_colony=row.sugar_cost_colony or _ZERO,
        vet_cost_colony=row.vet_cost_colony or _ZERO,
        packaging_cost_colony=row.packaging_cost_colony or _ZERO,
        other_variable_cost_colony=row.other_variable_cost_colony or _ZERO,
        labor_cost_colony=row.labor_cost_colony or _ZERO,
        depreciation_colony=row.depreciation_colony or _ZERO,
        land_cost_colony=row.land_cost_colony or _ZERO,
        tax_colony=row.tax_colony or _ZERO,
    )
