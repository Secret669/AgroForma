"""
Simple "my forms" API — flat view of all farm_years the user owns or has access to.
"""
import asyncio
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import inspect as sa_inspect, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.deps import get_current_user_id
from app.infrastructure.db.models.farm import Farm
from app.infrastructure.db.models.farm_year import FarmYear, FarmYearGeneral, FarmYearSpecialization
from app.infrastructure.db.models.farm_year_bees_data import FarmYearBeesData
from app.infrastructure.db.models.farm_year_bulls_data import FarmYearBullsData
from app.infrastructure.db.models.farm_year_crop_data import FarmYearCropData
from app.infrastructure.db.models.farm_year_dairy_data import FarmYearDairyData
from app.infrastructure.db.models.farm_year_poultry_data import FarmYearPoultryData
from app.infrastructure.db.models.farm_year_swine_data import FarmYearSwineData
from app.infrastructure.db.models.farm_year_share import FarmYearShare
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.models.organization import Organization
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_db
from app.services.farm_year_service import FarmYearService

_MODULE_DATA_MODELS: dict[str, type] = {
    "crop":    FarmYearCropData,
    "dairy":   FarmYearDairyData,
    "bulls":   FarmYearBullsData,
    "swine":   FarmYearSwineData,
    "poultry": FarmYearPoultryData,
    "bees":    FarmYearBeesData,
}

router = APIRouter(tags=["my-forms"])

_NBU_URL = "https://bank.gov.ua/NBU_Exchange/exchange?json"
_ALLOWED_CODES = {"USD", "EUR", "PLN"}


@router.get("/exchange-rate/{code}")
async def get_exchange_rate(code: str):
    """Proxy НБУ exchange rate — avoids browser CORS restrictions."""
    import httpx
    code = code.upper()
    if code not in _ALLOWED_CODES:
        raise HTTPException(status_code=400, detail="Непідтримувана валюта")
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.get(_NBU_URL)
            r.raise_for_status()
            data = r.json()
        entry = next((x for x in data if x.get("CurrencyCodeL") == code), None)
        if entry:
            return {"rate": entry["Amount"], "date": entry["StartDate"]}
    except Exception:
        pass
    raise HTTPException(status_code=503, detail="Не вдалося отримати курс НБУ")

ALLOWED_MODULES = {"crop", "dairy", "bulls", "swine", "poultry", "bees"}


class MyFormOut(BaseModel):
    id: str
    name: str
    year: int
    status: str
    active_modules: list[str]
    updated_at: datetime
    role: str = "owner"          # owner | editor | viewer
    shared_by_name: str | None = None  # set when role != owner

    class Config:
        from_attributes = True


class MyFormCreate(BaseModel):
    name: str
    year: int
    modules: list[str] = []


class ShareCreate(BaseModel):
    email: str
    role: str  # "viewer" | "editor"


class ShareUpdate(BaseModel):
    role: str  # "viewer" | "editor"


class ShareOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    shared_at: datetime


async def _get_or_create_personal_org(user_id: str, db: AsyncSession) -> Organization:
    """Find or create the user's personal organization (slug = personal_{user_id})."""
    personal_slug = f"personal_{user_id}"
    org = await db.scalar(select(Organization).where(Organization.slug == personal_slug))
    if org:
        return org

    org = Organization(
        id=str(uuid.uuid4()),
        slug=personal_slug,
        name="Особистий кабінет",
        type="individual",
    )
    db.add(org)
    await db.flush()

    membership = Membership(
        id=str(uuid.uuid4()),
        user_id=user_id,
        org_id=org.id,
        role="owner",
    )
    db.add(membership)
    await db.flush()
    return org


async def _get_active_modules(farm_year_id: str, db: AsyncSession) -> list[str]:
    result = await db.execute(
        select(FarmYearSpecialization)
        .where(
            FarmYearSpecialization.farm_year_id == farm_year_id,
            FarmYearSpecialization.is_active.is_(True),
        )
        .order_by(FarmYearSpecialization.sort_order)
    )
    return [s.module for s in result.scalars().all()]


@router.get("/my-forms", response_model=list[MyFormOut])
async def list_my_forms(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    farm_ids_q = (
        select(Farm.id)
        .where(
            Farm.org_id.in_(select(Membership.org_id).where(Membership.user_id == user_id)),
            Farm.deleted_at.is_(None),
        )
    )
    # Owned forms
    owned_rows = (await db.execute(
        select(FarmYear, Farm.name)
        .join(Farm, FarmYear.farm_id == Farm.id)
        .where(FarmYear.farm_id.in_(farm_ids_q), FarmYear.deleted_at.is_(None))
        .order_by(FarmYear.updated_at.desc())
    )).all()

    # Shared forms
    shared_rows = (await db.execute(
        select(FarmYear, Farm.name, FarmYearShare.role, User.full_name)
        .join(Farm, FarmYear.farm_id == Farm.id)
        .join(FarmYearShare, FarmYearShare.farm_year_id == FarmYear.id)
        .join(User, User.id == FarmYearShare.shared_by_user_id)
        .where(
            FarmYearShare.shared_with_user_id == user_id,
            FarmYear.deleted_at.is_(None),
        )
        .order_by(FarmYear.updated_at.desc())
    )).all()

    seen_ids: set[str] = set()
    out: list[MyFormOut] = []

    for fy, farm_name in owned_rows:
        if fy.id in seen_ids:
            continue
        seen_ids.add(fy.id)
        modules = await _get_active_modules(fy.id, db)
        out.append(MyFormOut(
            id=fy.id, name=farm_name, year=fy.year, status=fy.status,
            active_modules=modules, updated_at=fy.updated_at, role="owner",
        ))

    for fy, farm_name, share_role, shared_by_name in shared_rows:
        if fy.id in seen_ids:
            continue
        seen_ids.add(fy.id)
        modules = await _get_active_modules(fy.id, db)
        out.append(MyFormOut(
            id=fy.id, name=farm_name, year=fy.year, status=fy.status,
            active_modules=modules, updated_at=fy.updated_at,
            role=share_role, shared_by_name=shared_by_name,
        ))

    out.sort(key=lambda f: f.updated_at, reverse=True)
    return out


@router.post("/my-forms", response_model=MyFormOut, status_code=status.HTTP_201_CREATED)
async def create_my_form(
    body: MyFormCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="Назва не може бути порожньою")

    valid_modules = [m for m in body.modules if m in ALLOWED_MODULES]

    org = await _get_or_create_personal_org(user_id, db)

    farm = Farm(
        id=str(uuid.uuid4()),
        org_id=org.id,
        name=body.name.strip(),
        created_by=user_id,
    )
    db.add(farm)
    await db.flush()

    svc = FarmYearService(db)
    fy = await svc.create_year(farm.id, user_id, body.year)

    if valid_modules:
        specs = [
            {"module": m, "is_active": True, "sort_order": i}
            for i, m in enumerate(valid_modules)
        ]
        await svc.update_specializations(fy.id, specs)

    await db.commit()
    await db.refresh(fy)

    return MyFormOut(
        id=fy.id,
        name=farm.name,
        year=fy.year,
        status=fy.status,
        active_modules=valid_modules,
        updated_at=fy.updated_at,
    )


class MyFormRename(BaseModel):
    name: str


@router.patch("/my-forms/{form_id}", response_model=MyFormOut)
async def rename_my_form(
    form_id: str,
    body: MyFormRename,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="Назва не може бути порожньою")
    row = (await db.execute(
        select(FarmYear, Farm)
        .join(Farm, FarmYear.farm_id == Farm.id)
        .where(
            FarmYear.id == form_id,
            FarmYear.deleted_at.is_(None),
            Farm.org_id.in_(select(Membership.org_id).where(Membership.user_id == user_id)),
        )
    )).first()
    if not row:
        raise HTTPException(status_code=404, detail="Форму не знайдено")
    fy, farm = row
    farm.name = body.name.strip()
    await db.commit()
    await db.refresh(fy)
    modules = await _get_active_modules(fy.id, db)
    return MyFormOut(
        id=fy.id, name=farm.name, year=fy.year, status=fy.status,
        active_modules=modules, updated_at=fy.updated_at,
    )


@router.delete("/my-forms/{form_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_form(
    form_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    svc = FarmYearService(db)
    ok = await svc.delete_year(form_id, user_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Форму не знайдено")
    await db.commit()


@router.post("/my-forms/{form_id}/duplicate", response_model=MyFormOut, status_code=status.HTTP_201_CREATED)
async def duplicate_my_form(
    form_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    # Load original farm year + farm name, verify ownership
    row = (await db.execute(
        select(FarmYear, Farm.name)
        .join(Farm, FarmYear.farm_id == Farm.id)
        .where(
            FarmYear.id == form_id,
            FarmYear.deleted_at.is_(None),
            Farm.org_id.in_(
                select(Membership.org_id).where(Membership.user_id == user_id)
            ),
        )
    )).first()
    if not row:
        raise HTTPException(status_code=404, detail="Форму не знайдено")
    orig_fy, farm_name = row

    # New farm so year uniqueness constraint (farm_id, year) is not violated
    org = await _get_or_create_personal_org(user_id, db)
    new_farm = Farm(
        id=str(uuid.uuid4()),
        org_id=org.id,
        name=f"{farm_name} (копія)",
        created_by=user_id,
    )
    db.add(new_farm)
    await db.flush()

    # create_year also creates a blank FarmYearGeneral — we update it below
    svc = FarmYearService(db)
    new_fy = await svc.create_year(new_farm.id, user_id, orig_fy.year)

    # Copy specializations
    specs = (await db.execute(
        select(FarmYearSpecialization).where(FarmYearSpecialization.farm_year_id == form_id)
    )).scalars().all()
    active_modules: list[str] = []
    for s in specs:
        db.add(FarmYearSpecialization(
            id=str(uuid.uuid4()),
            farm_year_id=new_fy.id,
            module=s.module,
            is_active=s.is_active,
            sort_order=s.sort_order,
        ))
        if s.is_active:
            active_modules.append(s.module)

    # Update blank FarmYearGeneral (created by create_year) with original data
    orig_gen = await db.scalar(
        select(FarmYearGeneral).where(FarmYearGeneral.farm_year_id == form_id)
    )
    if orig_gen:
        new_gen = await db.scalar(
            select(FarmYearGeneral).where(FarmYearGeneral.farm_year_id == new_fy.id)
        )
        if new_gen:
            new_gen.total_land_ha = orig_gen.total_land_ha
            new_gen.arable_land_ha = orig_gen.arable_land_ha
            new_gen.pasture_ha = orig_gen.pasture_ha
            new_gen.perennial_ha = orig_gen.perennial_ha
            new_gen.hromada = orig_gen.hromada
            new_gen.employees_full_time = orig_gen.employees_full_time
            new_gen.employees_seasonal = orig_gen.employees_seasonal
            new_gen.notes = orig_gen.notes
            new_gen.extra_data = orig_gen.extra_data

    # Copy each module data table row
    mapper_cache: dict[type, list[str]] = {}
    for ModelCls in _MODULE_DATA_MODELS.values():
        orig_data = await db.scalar(
            select(ModelCls).where(ModelCls.farm_year_id == form_id)
        )
        if orig_data is None:
            continue
        if ModelCls not in mapper_cache:
            mapper_cache[ModelCls] = [
                col.key for col in sa_inspect(ModelCls).column_attrs
                if col.key != "farm_year_id"
            ]
        kwargs = {k: getattr(orig_data, k) for k in mapper_cache[ModelCls]}
        db.add(ModelCls(farm_year_id=new_fy.id, **kwargs))

    await db.commit()
    await db.refresh(new_fy)

    return MyFormOut(
        id=new_fy.id,
        name=new_farm.name,
        year=new_fy.year,
        status="draft",
        active_modules=active_modules,
        updated_at=new_fy.updated_at,
    )


# ── Share management ─────────────────────────────────────────────────────────

async def _require_owner(form_id: str, user_id: str, db: AsyncSession) -> None:
    """Raise 403 if user is not the owner of the form."""
    farm_ids_q = select(Farm.id).where(
        Farm.org_id.in_(select(Membership.org_id).where(Membership.user_id == user_id)),
        Farm.deleted_at.is_(None),
    )
    fy = await db.scalar(
        select(FarmYear).where(
            FarmYear.id == form_id,
            FarmYear.deleted_at.is_(None),
            or_(
                FarmYear.created_by == user_id,
                FarmYear.farm_id.in_(farm_ids_q),
            ),
        )
    )
    if not fy:
        raise HTTPException(status_code=403, detail="Тільки власник може керувати доступом")


@router.get("/my-forms/{form_id}/shares", response_model=list[ShareOut])
async def list_shares(
    form_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_owner(form_id, user_id, db)
    rows = (await db.execute(
        select(FarmYearShare, User.email, User.full_name)
        .join(User, User.id == FarmYearShare.shared_with_user_id)
        .where(FarmYearShare.farm_year_id == form_id)
        .order_by(FarmYearShare.created_at)
    )).all()
    return [
        ShareOut(id=s.id, email=email, full_name=full_name, role=s.role, shared_at=s.created_at)
        for s, email, full_name in rows
    ]


@router.post("/my-forms/{form_id}/shares", response_model=ShareOut, status_code=status.HTTP_201_CREATED)
async def create_share(
    form_id: str,
    body: ShareCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_owner(form_id, user_id, db)

    if body.role not in ("viewer", "editor"):
        raise HTTPException(status_code=400, detail="Роль має бути 'viewer' або 'editor'")

    target = await db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if not target:
        raise HTTPException(status_code=404, detail="Користувача з таким email не знайдено")
    if target.id == user_id:
        raise HTTPException(status_code=400, detail="Не можна поділитися з собою")

    existing = await db.scalar(
        select(FarmYearShare).where(
            FarmYearShare.farm_year_id == form_id,
            FarmYearShare.shared_with_user_id == target.id,
        )
    )
    if existing:
        existing.role = body.role
        await db.commit()
        return ShareOut(id=existing.id, email=target.email, full_name=target.full_name,
                        role=existing.role, shared_at=existing.created_at)

    share = FarmYearShare(
        id=str(uuid.uuid4()),
        farm_year_id=form_id,
        shared_by_user_id=user_id,
        shared_with_user_id=target.id,
        role=body.role,
    )
    db.add(share)
    await db.commit()

    if settings.mail_configured:
        sharer = await db.get(User, user_id)
        row = (await db.execute(
            select(FarmYear, Farm.name).join(Farm, FarmYear.farm_id == Farm.id).where(FarmYear.id == form_id)
        )).first()
        if sharer and row:
            fy, farm_name = row
            form_label = f"{farm_name} — {fy.year}"
            from app.infrastructure.mail.service import MailService
            mail = MailService()
            loop = asyncio.get_running_loop()
            try:
                await loop.run_in_executor(
                    None, mail.send_share_email,
                    target.email, target.full_name,
                    sharer.full_name, form_label,
                    body.role, form_id,
                )
            except Exception:
                pass

    return ShareOut(id=share.id, email=target.email, full_name=target.full_name,
                    role=share.role, shared_at=share.created_at)


@router.patch("/my-forms/{form_id}/shares/{share_id}", response_model=ShareOut)
async def update_share(
    form_id: str,
    share_id: str,
    body: ShareUpdate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_owner(form_id, user_id, db)

    if body.role not in ("viewer", "editor"):
        raise HTTPException(status_code=400, detail="Роль має бути 'viewer' або 'editor'")

    share = await db.scalar(
        select(FarmYearShare).where(FarmYearShare.id == share_id, FarmYearShare.farm_year_id == form_id)
    )
    if not share:
        raise HTTPException(status_code=404, detail="Доступ не знайдено")

    share.role = body.role
    await db.commit()

    target = await db.get(User, share.shared_with_user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
    return ShareOut(id=share.id, email=target.email, full_name=target.full_name,
                    role=share.role, shared_at=share.created_at)


@router.delete("/my-forms/{form_id}/shares/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_share(
    form_id: str,
    share_id: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _require_owner(form_id, user_id, db)
    share = await db.scalar(
        select(FarmYearShare).where(FarmYearShare.id == share_id, FarmYearShare.farm_year_id == form_id)
    )
    if not share:
        raise HTTPException(status_code=404, detail="Доступ не знайдено")
    await db.delete(share)
    await db.commit()
