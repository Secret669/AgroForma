from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.deps import get_current_user_id
from app.domain.methodology.registry import get_calculator
from app.schemas.form_crop import CropInput

router = APIRouter(prefix="/calc", tags=["calc"])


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

    try:
        if body.module == "crop":
            inp = CropInput(**body.data)
            result = calc(inp)
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Module {body.module} not yet supported")
    except (ValueError, TypeError) as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return result.model_dump(mode="json")
