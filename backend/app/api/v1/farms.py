from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.session import get_db
from app.schemas.farm import (
    FarmCreate,
    FarmOut,
    FarmUpdate,
    FarmYearCreate,
    FarmYearOut,
    FarmYearSaveIn,
    FarmYearSaveOut,
    FarmYearVersionOut,
    MarginSummaryOut,
    ModuleMarginOut,
    SpecializationIn,
    SpecializationOut,
    YearCompareModuleOut,
    YearCompareOut,
)
from app.services.farm_service import FarmService
from app.services.farm_year_service import FarmYearService
from decimal import Decimal

from sqlalchemy import select

router = APIRouter(tags=["farms"])


async def _require_org_member(org_id: str, user_id: str, db: AsyncSession) -> str:
    result = await db.execute(
        select(Membership).where(Membership.org_id == org_id, Membership.user_id == user_id)
    )
    membership = result.scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member of this organization")
    return membership.role


# ── Farms ────────────────────────────────────────────────────────────────────

@router.get("/orgs/{org_id}/farms", response_model=list[FarmOut])
async def list_farms(
    org_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_org_member(org_id, user_id, db)
    svc = FarmService(db)
    return await svc.list_farms(user_id, org_id)


@router.post("/orgs/{org_id}/farms", response_model=FarmOut, status_code=status.HTTP_201_CREATED)
async def create_farm(
    org_id: str,
    body: FarmCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_org_member(org_id, user_id, db)
    svc = FarmService(db)
    farm = await svc.create_farm(org_id, user_id, body.name, body.region, body.org_form)
    return farm


@router.get("/farms/{farm_id}", response_model=FarmOut)
async def get_farm(
    farm_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmService(db)
    farm = await svc.get_farm(farm_id, user_id)
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found")
    return farm


@router.patch("/farms/{farm_id}", response_model=FarmOut)
async def update_farm(
    farm_id: str,
    body: FarmUpdate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmService(db)
    farm = await svc.update_farm(farm_id, user_id, **body.model_dump(exclude_none=True))
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found")
    return farm


@router.delete("/farms/{farm_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_farm(
    farm_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmService(db)
    ok = await svc.delete_farm(farm_id, user_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found")


# ── Farm Years ───────────────────────────────────────────────────────────────

@router.get("/farms/{farm_id}/years", response_model=list[FarmYearOut])
async def list_years(
    farm_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    return await svc.list_years(farm_id, user_id)


@router.post("/farms/{farm_id}/years", response_model=FarmYearOut, status_code=status.HTTP_201_CREATED)
async def create_year(
    farm_id: str,
    body: FarmYearCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    farm_svc = FarmService(db)
    farm = await farm_svc.get_farm(farm_id, user_id)
    if not farm:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Farm not found or access denied")
    svc = FarmYearService(db)
    try:
        return await svc.create_year(farm_id, user_id, body.year)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("/farm-years/{farm_year_id}", response_model=FarmYearOut)
async def get_farm_year(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FarmYear not found")
    role = await svc.get_user_role(farm_year_id, user_id)
    out = FarmYearOut.model_validate(fy)
    out.user_role = role or "owner"
    return out


@router.delete("/farm-years/{farm_year_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_farm_year(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    ok = await svc.delete_year(farm_year_id, user_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FarmYear not found")


@router.post("/farm-years/{farm_year_id}/save", response_model=FarmYearSaveOut)
async def save_farm_year(
    farm_year_id: str,
    body: FarmYearSaveIn,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    role = await svc.get_user_role(farm_year_id, user_id)
    if role is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="FarmYear not found or access denied")
    if role == "viewer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Read-only access")
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="FarmYear not found or access denied")

    version, issues = await svc.save(
        farm_year_id, user_id,
        general=body.general,
        crop=body.crop,
        dairy=body.dairy,
        bulls=body.bulls,
        swine=body.swine,
        poultry=body.poultry,
        bees=body.bees,
        comment=body.comment,
    )
    return FarmYearSaveOut(
        version_id=version.id,
        version_number=version.version_number,
        validation_issues=issues,
    )


@router.get("/farm-years/{farm_year_id}/data")
async def get_farm_year_data(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    try:
        return await svc.get_data(farm_year_id, user_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/farm-years/{farm_year_id}/versions", response_model=list[FarmYearVersionOut])
async def list_versions(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return await svc.list_versions(farm_year_id)




@router.get("/farm-years/{farm_year_id}/specializations", response_model=list[SpecializationOut])
async def list_specializations(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return await svc.list_specializations(farm_year_id)


@router.put("/farm-years/{farm_year_id}/specializations", response_model=list[SpecializationOut])
async def update_specializations(
    farm_year_id: str,
    body: list[SpecializationIn],
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    specs = await svc.update_specializations(farm_year_id, [s.model_dump() for s in body])
    return specs


@router.get("/farm-years/{farm_year_id}/margin-summary", response_model=MarginSummaryOut)
async def margin_summary(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    fy = await svc.get_farm_year(farm_year_id, user_id)
    if not fy:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    from app.infrastructure.db.models.farm_year import FarmYearSpecialization
    from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
    from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
    from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
    from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
    from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
    from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData

    _data_models = {
        "crop": FarmYearCropData, "dairy": FarmYearDairyData, "bulls": FarmYearBullsData,
        "swine": FarmYearSwineData, "poultry": FarmYearPoultryData, "bees": FarmYearBeesData,
    }

    specs_result = await db.execute(
        select(FarmYearSpecialization).where(
            FarmYearSpecialization.farm_year_id == farm_year_id,
            FarmYearSpecialization.is_active.is_(True),
        )
    )
    active = [s.module for s in specs_result.scalars().all()]

    by_module = []
    total_revenue = Decimal("0")
    total_gm = Decimal("0")
    total_profit = Decimal("0")

    for module in active:
        model_cls = _data_models[module]
        row = await db.scalar(select(model_cls).where(model_cls.farm_year_id == farm_year_id))  # type: ignore[union-attr]
        revenue = Decimal(str(getattr(row, "revenue", None) or 0))
        gm = Decimal(str(getattr(row, "gm", None) or 0))
        profit = Decimal(str(getattr(row, "profit", None) or 0))
        total_revenue += revenue
        total_gm += gm
        total_profit += profit
        by_module.append(ModuleMarginOut(
            module=module,
            revenue=revenue,
            variable_costs=Decimal(str(getattr(row, "variable_costs", None) or 0)) if row else None,
            gm=gm,
            gm1=Decimal(str(getattr(row, "gm1", None) or 0)) if row else None,
            gm2=Decimal(str(getattr(row, "gm2", None) or 0)) if row else None,
            gm3=Decimal(str(getattr(row, "gm3", None) or 0)) if row else None,
            profit=profit,
        ))

    return MarginSummaryOut(by_module=by_module, total_revenue=total_revenue, total_gm=total_gm, total_profit=total_profit)


@router.get("/farm-years/{farm_year_id}/export/pdf")
async def export_farm_year_pdf(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    try:
        export_data = await svc.get_export_data(farm_year_id, user_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    from app.services.export_service import PDFExportService
    pdf_svc = PDFExportService()
    try:
        pdf_bytes = pdf_svc.export_farm_year(
            farm_name=export_data["farm_name"],
            year=export_data["year"],
            active_modules=export_data["active_modules"],
            module_data=export_data["module_data"],
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    filename = f"agroforma_{export_data['farm_name']}_{export_data['year']}.pdf"
    encoded = quote(filename, safe='')
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=\"report.pdf\"; filename*=UTF-8''{encoded}"},
    )


@router.get("/farm-years/{farm_year_id}/export/excel")
async def export_farm_year_excel(
    farm_year_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    try:
        export_data = await svc.get_export_data(farm_year_id, user_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    from app.services.export_service import ExcelExportService
    excel_svc = ExcelExportService()
    try:
        excel_bytes = excel_svc.export_farm_year(
            farm_name=export_data["farm_name"],
            year=export_data["year"],
            active_modules=export_data["active_modules"],
            module_data=export_data["module_data"],
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    filename = f"agroforma_{export_data['farm_name']}_{export_data['year']}.xlsx"
    encoded = quote(filename, safe='')
    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=\"report.xlsx\"; filename*=UTF-8''{encoded}"},
    )


@router.get("/farms/{farm_id}/years/compare", response_model=YearCompareOut)
async def compare_years(
    farm_id: str,
    year_a: int,
    year_b: int,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    """Compare margin summary between two years of the same farm."""
    from app.infrastructure.db.models.farm_year import FarmYear, FarmYearSpecialization
    from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
    from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
    from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
    from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
    from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
    from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData

    _data_models = {
        "crop": FarmYearCropData, "dairy": FarmYearDairyData, "bulls": FarmYearBullsData,
        "swine": FarmYearSwineData, "poultry": FarmYearPoultryData, "bees": FarmYearBeesData,
    }

    # Verify farm access
    svc = FarmService(db)
    farm = await svc.get_farm(farm_id, user_id)
    if not farm:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    async def _get_year_summary(year: int) -> dict[str, ModuleMarginOut]:
        fy_result = await db.execute(
            select(FarmYear).where(
                FarmYear.farm_id == farm_id, FarmYear.year == year, FarmYear.deleted_at.is_(None)
            )
        )
        fy = fy_result.scalar_one_or_none()
        if not fy:
            return {}
        specs_result = await db.execute(
            select(FarmYearSpecialization).where(
                FarmYearSpecialization.farm_year_id == fy.id,
                FarmYearSpecialization.is_active.is_(True),
            )
        )
        active = [s.module for s in specs_result.scalars().all()]
        result: dict[str, ModuleMarginOut] = {}
        for module in active:
            row = await db.scalar(
                select(_data_models[module]).where(_data_models[module].farm_year_id == fy.id)  # type: ignore[union-attr]
            )
            result[module] = ModuleMarginOut(
                module=module,
                revenue=Decimal(str(getattr(row, "revenue", None) or 0)) if row else None,
                variable_costs=Decimal(str(getattr(row, "variable_costs", None) or 0)) if row else None,
                gm=Decimal(str(getattr(row, "gm", None) or 0)) if row else None,
                gm1=Decimal(str(getattr(row, "gm1", None) or 0)) if row else None,
                gm2=Decimal(str(getattr(row, "gm2", None) or 0)) if row else None,
                gm3=Decimal(str(getattr(row, "gm3", None) or 0)) if row else None,
                profit=Decimal(str(getattr(row, "profit", None) or 0)) if row else None,
            )
        return result

    summary_a = await _get_year_summary(year_a)
    summary_b = await _get_year_summary(year_b)
    all_modules = sorted(set(list(summary_a.keys()) + list(summary_b.keys())))

    by_module: list[YearCompareModuleOut] = []
    delta_total_gm = Decimal("0")
    delta_total_profit = Decimal("0")

    for module in all_modules:
        m_a = summary_a.get(module)
        m_b = summary_b.get(module)
        delta_gm = (m_b.gm or Decimal(0)) - (m_a.gm or Decimal(0)) if m_a and m_b else None
        delta_profit = (m_b.profit or Decimal(0)) - (m_a.profit or Decimal(0)) if m_a and m_b else None
        if delta_gm is not None:
            delta_total_gm += delta_gm
        if delta_profit is not None:
            delta_total_profit += delta_profit
        by_module.append(YearCompareModuleOut(
            module=module,
            year_a=m_a,
            year_b=m_b,
            delta_gm=delta_gm,
            delta_profit=delta_profit,
        ))

    return YearCompareOut(
        year_a=year_a,
        year_b=year_b,
        by_module=by_module,
        delta_total_gm=delta_total_gm,
        delta_total_profit=delta_total_profit,
    )
