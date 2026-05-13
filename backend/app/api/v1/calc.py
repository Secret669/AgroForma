from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ValidationError

from app.deps import get_current_user_id
from app.domain.methodology.registry import get_calculator
from app.schemas.form_crop import CropInput
from app.schemas.form_dairy import DairyInput
from app.domain.methodology.ufmd_2024_1.bulls import BullsInput
from app.domain.methodology.ufmd_2024_1.swine import SwineInput
from app.domain.methodology.ufmd_2024_1.poultry import PoultryInput
from app.domain.methodology.ufmd_2024_1.bees import BeesInput

router = APIRouter(prefix="/calc", tags=["calc"])

_MODULE_SCHEMAS: dict[str, type] = {
    "crop": CropInput,
    "dairy": DairyInput,
    "bulls": BullsInput,
    "swine": SwineInput,
    "poultry": PoultryInput,
    "bees": BeesInput,
}


class PreviewRequest(BaseModel):
    module: str
    methodology: str = "ufmd-2024.1"
    data: dict[str, Any]


@router.post("/preview")
async def preview(
    body: PreviewRequest,
    _user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    try:
        calc = get_calculator(body.methodology, body.module)
    except KeyError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    schema_cls = _MODULE_SCHEMAS.get(body.module)
    if not schema_cls:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unknown module: {body.module}")

    try:
        inp = schema_cls(**body.data)
        result = calc(inp)
    except (ValueError, ValidationError, TypeError) as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return result.model_dump(mode="json")
