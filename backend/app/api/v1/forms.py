from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.session import get_db
from app.services.export_service import ExcelExportService, PDFExportService
from app.services.form_service import FormService

router = APIRouter(prefix="/forms", tags=["forms"])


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


class ReopenRequest(BaseModel):
    reason: str


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_form(
    body: FormCreate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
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
    svc = FormService(db)
    forms = await svc.list_forms(user_id, org_id, "editor", module, form_status)
    return [{"id": f.id, "name": f.name, "module": f.module, "status": f.status, "year": f.year} for f in forms]


@router.get("/{form_id}")
async def get_form(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    svc = FormService(db)
    form = await svc.get_form(form_id)
    if not form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")
    return {"id": form.id, "name": form.name, "module": form.module, "status": form.status, "year": form.year}


@router.patch("/{form_id}")
async def update_form(
    form_id: str,
    body: FormUpdate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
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
    svc = FormService(db)
    try:
        await svc.delete_form(form_id, user_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/{form_id}/finalize")
async def finalize_form(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    svc = FormService(db)
    form = await svc.finalize_form(form_id, user_id)
    return {"id": form.id, "status": form.status}


@router.post("/{form_id}/reopen")
async def reopen_form(
    form_id: str,
    body: ReopenRequest,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    svc = FormService(db)
    form = await svc.reopen_form(form_id, user_id, body.reason)
    return {"id": form.id, "status": form.status}


@router.get("/{form_id}/export/pdf")
async def export_pdf(
    form_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> Response:
    svc = FormService(db)
    form = await svc.get_form(form_id)
    if not form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")
    export_svc = PDFExportService()
    data = {"crop_name": form.name, "area_ha": 0, "yield_main_qha": 0, "price_main": 0,
            "revenue": 0, "gm": 0, "gm1": 0, "gm2": 0, "gm3": 0, "profit": 0}
    pdf_bytes = export_svc.export_crop(data, form_name=form.name)
    filename = f"agroforma_{form_id}.pdf"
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
    svc = FormService(db)
    form = await svc.get_form(form_id)
    if not form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")
    export_svc = ExcelExportService()
    data = {"crop_name": form.name, "area_ha": 0, "yield_main_qha": 0, "price_main": 0,
            "revenue": 0, "variable_costs_ha": 0, "gm": 0, "gm1": 0, "gm2": 0, "gm3": 0, "profit": 0}
    xlsx_bytes = export_svc.export_crop(data, form_name=form.name)
    filename = f"agroforma_{form_id}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
