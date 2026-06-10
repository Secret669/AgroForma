"""Unit tests for CrossModuleValidator — all 9 rules.

Mock strategy: build a fake AsyncSession where:
  - db.scalar(stmt) returns values from a pre-ordered list (general first, then active modules)
  - db.execute(stmt) returns specs result once
  - db.get(cls, pk) dispatches by class name
"""
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.cross_module_validator import CrossModuleValidator


# ─────────────────────────────────── helpers ─────────────────────────────────

def _general(
    arable_land_ha=None,
    pasture_ha=None,
    employees_full_time=0,
    employees_seasonal=0,
):
    return MagicMock(
        arable_land_ha=arable_land_ha,
        pasture_ha=pasture_ha,
        employees_full_time=employees_full_time,
        employees_seasonal=employees_seasonal,
    )


def _crop(
    area_ha=Decimal("100"),
    labor_cost_ha=Decimal("0"),
    depreciation_ha=Decimal("0"),
    yield_by_product=Decimal("0"),
    price_by_product=Decimal("0"),
    price_main=Decimal("100"),
    yield_main_qha=Decimal("50"),
    methodology_version="ufmd-2024.1",
):
    return MagicMock(
        area_ha=area_ha,
        labor_cost_ha=labor_cost_ha,
        depreciation_ha=depreciation_ha,
        yield_by_product=yield_by_product,
        price_by_product=price_by_product,
        price_main=price_main,
        yield_main_qha=yield_main_qha,
        methodology_version=methodology_version,
    )


def _dairy(
    pasture_ha=Decimal("0"),
    depreciation_cow=Decimal("0"),
    methodology_version="ufmd-2024.1",
):
    return MagicMock(
        pasture_ha=pasture_ha,
        depreciation_cow=depreciation_cow,
        methodology_version=methodology_version,
    )


def _bulls(
    pasture_ha=Decimal("0"),
    methodology_version="ufmd-2024.1",
):
    return MagicMock(
        pasture_ha=pasture_ha,
        methodology_version=methodology_version,
    )


def _swine(methodology_version="ufmd-2024.1"):
    return MagicMock(methodology_version=methodology_version)


def _poultry(methodology_version="ufmd-2024.1"):
    return MagicMock(methodology_version=methodology_version)


def _bees(methodology_version="ufmd-2024.1"):
    return MagicMock(methodology_version=methodology_version)


_MODULE_ORDER = ["crop", "dairy", "bulls", "swine", "poultry", "bees"]


def _make_db(
    general_obj=None,
    active_modules: list[str] | None = None,
    module_objs: dict | None = None,
    farm_year_obj=None,
    farm_obj=None,
    org_obj=None,
):
    """Build a fake AsyncSession that satisfies CrossModuleValidator.validate()."""
    active_modules = list(active_modules or [])
    module_objs = module_objs or {}

    db = AsyncMock()

    # execute() → specializations
    spec_objs = [MagicMock(module=m) for m in active_modules]
    specs_result = MagicMock()
    specs_result.scalars.return_value.all.return_value = spec_objs
    db.execute = AsyncMock(return_value=specs_result)

    # scalar() call order: general first, then each active module in fixed order
    scalar_returns = [general_obj]
    for m in _MODULE_ORDER:
        if m in active_modules:
            scalar_returns.append(module_objs.get(m))
    db.scalar = AsyncMock(side_effect=scalar_returns)

    # get() dispatches by model class name
    async def _get(cls, pk):
        name = cls.__name__
        if name == "FarmYear":
            return farm_year_obj
        if name == "Farm":
            return farm_obj
        if name == "Organization":
            return org_obj
        return None

    db.get = AsyncMock(side_effect=_get)
    return db


def _validator(db) -> CrossModuleValidator:
    v = CrossModuleValidator.__new__(CrossModuleValidator)
    v._db = db
    return v


def _farm_year(methodology_version="ufmd-2024.1", farm_id="farm1"):
    return MagicMock(methodology_version=methodology_version, farm_id=farm_id)


def _farm(org_id="org1"):
    return MagicMock(org_id=org_id)


def _org(tier="farmer"):
    return MagicMock(subscription_tier=tier)


# ── Rule 1: crop area ≤ arable land ──────────────────────────────────────────

@pytest.mark.asyncio
async def test_rule1_error_when_crop_area_exceeds_arable():
    crop = _crop(area_ha=Decimal("150"))
    db = _make_db(
        general_obj=_general(arable_land_ha=Decimal("100")),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 1), None)
    assert rule is not None, "Rule 1 should trigger"
    assert rule.severity == "error"
    assert "crop" in rule.affected_tabs
    assert "general" in rule.affected_tabs


@pytest.mark.asyncio
async def test_rule1_no_error_when_crop_within_arable():
    crop = _crop(area_ha=Decimal("80"))
    db = _make_db(
        general_obj=_general(arable_land_ha=Decimal("100")),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 1 for i in result.issues)


# ── Rule 2: pasture not exceeded by dairy + bulls ─────────────────────────────

@pytest.mark.asyncio
async def test_rule2_warning_when_pasture_exceeded():
    db = _make_db(
        general_obj=_general(pasture_ha=Decimal("50")),
        active_modules=["dairy", "bulls"],
        module_objs={
            "dairy": _dairy(pasture_ha=Decimal("30")),
            "bulls": _bulls(pasture_ha=Decimal("30")),
        },
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 2), None)
    assert rule is not None, "Rule 2 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule2_no_warning_within_pasture():
    db = _make_db(
        general_obj=_general(pasture_ha=Decimal("100")),
        active_modules=["dairy", "bulls"],
        module_objs={
            "dairy": _dairy(pasture_ha=Decimal("30")),
            "bulls": _bulls(pasture_ha=Decimal("30")),
        },
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 2 for i in result.issues)


# ── Rule 3: labor hours vs employees ─────────────────────────────────────────

@pytest.mark.asyncio
async def test_rule3_warning_when_labor_excessive():
    # 1 FTE → threshold = 1840 * 1.5 = 2760 h
    # labor_cost_ha (used as hours proxy) * area = 300 * 10 = 3000 > 2760
    crop = _crop(area_ha=Decimal("10"), labor_cost_ha=Decimal("300"))
    db = _make_db(
        general_obj=_general(employees_full_time=1, employees_seasonal=0),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 3), None)
    assert rule is not None, "Rule 3 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule3_no_warning_within_labor_capacity():
    # 10 FTEs → threshold = 10 * 1840 * 1.5 = 27600 h
    # 300 * 10 = 3000 < 27600
    crop = _crop(area_ha=Decimal("10"), labor_cost_ha=Decimal("300"))
    db = _make_db(
        general_obj=_general(employees_full_time=10, employees_seasonal=0),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 3 for i in result.issues)


# ── Rule 4: depreciation double-count ────────────────────────────────────────

@pytest.mark.asyncio
async def test_rule4_warning_when_depreciation_in_two_modules():
    crop = _crop(depreciation_ha=Decimal("500"))
    dairy = _dairy(depreciation_cow=Decimal("1000"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop", "dairy"],
        module_objs={"crop": crop, "dairy": dairy},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 4), None)
    assert rule is not None, "Rule 4 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule4_no_warning_when_single_module_has_depreciation():
    crop = _crop(depreciation_ha=Decimal("500"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 4 for i in result.issues)


# ── Rule 5: by-product at zero price with livestock present ──────────────────

@pytest.mark.asyncio
async def test_rule5_warning_when_byproduct_zero_price_with_livestock():
    crop = _crop(yield_by_product=Decimal("50"), price_by_product=Decimal("0"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop", "dairy"],
        module_objs={"crop": crop, "dairy": _dairy()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 5), None)
    assert rule is not None, "Rule 5 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule5_no_warning_when_byproduct_has_price():
    crop = _crop(yield_by_product=Decimal("50"), price_by_product=Decimal("5"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop", "dairy"],
        module_objs={"crop": crop, "dairy": _dairy()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 5 for i in result.issues)


# ── Rule 6: organic fertilizer reminder ──────────────────────────────────────

@pytest.mark.asyncio
async def test_rule6_warning_when_livestock_and_crop_coexist():
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop", "dairy"],
        module_objs={"crop": _crop(), "dairy": _dairy()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 6), None)
    assert rule is not None, "Rule 6 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule6_no_warning_when_crop_only():
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": _crop()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 6 for i in result.issues)


# ── Rule 7: zero price for main crop ─────────────────────────────────────────

@pytest.mark.asyncio
async def test_rule7_warning_when_main_price_is_zero():
    crop = _crop(price_main=Decimal("0"), yield_main_qha=Decimal("50"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 7), None)
    assert rule is not None, "Rule 7 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule7_no_warning_when_price_set():
    crop = _crop(price_main=Decimal("200"), yield_main_qha=Decimal("50"))
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 7 for i in result.issues)


# ── Rule 8: subscription tier limit ──────────────────────────────────────────

@pytest.mark.asyncio
async def test_rule8_error_when_modules_exceed_free_tier():
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop", "dairy"],  # 2 > 1 (free limit)
        module_objs={"crop": _crop(), "dairy": _dairy()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(tier="free"),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 8), None)
    assert rule is not None, "Rule 8 should trigger"
    assert rule.severity == "error"


@pytest.mark.asyncio
async def test_rule8_no_error_within_free_tier():
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],  # 1 = free limit
        module_objs={"crop": _crop()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(tier="free"),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 8 for i in result.issues)


# ── Rule 9: methodology version consistency ───────────────────────────────────

@pytest.mark.asyncio
async def test_rule9_warning_when_module_version_differs():
    crop = _crop(methodology_version="ufmd-2023.1")  # differs from farm_year
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(methodology_version="ufmd-2024.1"),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    rule = next((i for i in result.issues if i.rule_id == 9), None)
    assert rule is not None, "Rule 9 should trigger"
    assert rule.severity == "warning"


@pytest.mark.asyncio
async def test_rule9_no_warning_when_versions_match():
    crop = _crop(methodology_version="ufmd-2024.1")
    db = _make_db(
        general_obj=_general(employees_full_time=10),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(methodology_version="ufmd-2024.1"),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert not any(i.rule_id == 9 for i in result.issues)


# ── is_blocking property ──────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_is_blocking_true_with_error():
    # Rule 1: crop area > arable → error
    crop = _crop(area_ha=Decimal("200"))
    db = _make_db(
        general_obj=_general(arable_land_ha=Decimal("100")),
        active_modules=["crop"],
        module_objs={"crop": crop},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert result.is_blocking is True


@pytest.mark.asyncio
async def test_is_blocking_false_with_only_warnings():
    # Rule 6: livestock + crop → warning only
    db = _make_db(
        general_obj=_general(arable_land_ha=Decimal("500"), employees_full_time=10),
        active_modules=["dairy"],
        module_objs={"dairy": _dairy()},
        farm_year_obj=_farm_year(),
        farm_obj=_farm(),
        org_obj=_org(),
    )
    result = await _validator(db).validate("fy1")
    assert result.is_blocking is False
