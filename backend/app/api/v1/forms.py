from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.models.form import Form
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.session import get_db
from app.services.export_service import ExcelExportService, PDFExportService
from app.services.form_service import FormService

router = APIRouter(prefix="/forms", tags=["forms"])


async def _require_form_access(form_id: str, user_id: str, db: AsyncSession) -> Form:
    """Fetch form and verify the requesting user belongs to its org. Raises 404 or 403."""
    svc = FormService(db)
    form = await svc.get_form(form_id)
    if not form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")
    result = await db.execute(
        select(Membership).where(Membership.org_id == form.org_id, Membership.user_id == user_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return form


class FormCreate(BaseModel):
    module: str
    name: str
    year: int
    org_id: str
    region: str | None = None


class FormUpdate(BaseModel):
    name: str | None = None
    year: int | None = None
    region: str | None = None



@router.post("", status_code=status.HTTP_201_CREATED)
async def create_form(
    body: FormCreate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    result = await db.execute(
        select(Membership).where(
            Membership.org_id == body.org_id,
            Membership.user_id == user_id,
            Membership.role.in_(["editor", "admin", "owner"]),
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    svc = FormService(db)
    form = await svc.create_form(body.org_id, user_id, body.module, body.name, body.year, body.region)
    return {"id": form.id, "name": form.name, "module": form.module, "status": form.status}


@router.get("")
async def list_forms(
    org_id: str,
    module: str | None = None,
    form_status: str | None = None,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> list[dict]:
    m_result = await db.execute(
        select(Membership).where(Membership.org_id == org_id, Membership.user_id == user_id)
    )
    membership = m_result.scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    svc = FormService(db)
    forms = await svc.list_forms(user_id, org_id, membership.role, module, form_status)
    return [{"id": f.id, "name": f.name, "module": f.module, "status": f.status, "year": f.year} for f in forms]


@router.get("/{form_id}")
async def get_form(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    form = await _require_form_access(form_id, user_id, db)
    return {"id": form.id, "name": form.name, "module": form.module, "status": form.status, "year": form.year}


@router.patch("/{form_id}")
async def update_form(
    form_id: str,
    body: FormUpdate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    data = body.model_dump(exclude_none=True)
    try:
        form = await svc.update_form(form_id, user_id, **data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return {"id": form.id, "status": form.status}


@router.delete("/{form_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_form(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> None:
    await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    try:
        await svc.delete_form(form_id, user_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))



@router.post("/{form_id}/save")
async def save_form_data(
    form_id: str,
    body: dict,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    try:
        result = await svc.save_form_data(form_id, user_id, body)
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))


@router.patch("/{form_id}/data")
async def patch_form_data(
    form_id: str,
    body: dict,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    """Offline sync endpoint — same as /save but via PATCH for syncQueue compatibility."""
    await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    try:
        result = await svc.save_form_data(form_id, user_id, body)
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))



@router.get("/{form_id}/export/pdf")
async def export_pdf(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> Response:
    form = await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    data = await svc.get_form_data(form_id)
    pdf_bytes = PDFExportService().export(form.module, data, form_name=form.name)
    filename = f"agroforma_{form.module}_{form_id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{form_id}/export/xlsx")
async def export_xlsx(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> Response:
    form = await _require_form_access(form_id, user_id, db)
    svc = FormService(db)
    data = await svc.get_form_data(form_id)
    xlsx_bytes = ExcelExportService().export(form.module, data, form_name=form.name)
    filename = f"agroforma_{form.module}_{form_id}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
