from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import get_current_user_id
from app.infrastructure.db.models.audit_log import AuditLog
from app.infrastructure.db.session import get_db
from app.schemas.org import InviteRequest, OrgCreate, OrgOut, OrgUpdate
from app.services.org_service import OrgService

router = APIRouter(prefix="/orgs", tags=["orgs"])


@router.post("", status_code=status.HTTP_201_CREATED, response_model=OrgOut)
async def create_org(
    body: OrgCreate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> OrgOut:
    svc = OrgService(db)
    org = await svc.create_org(body.name, body.type, user_id, body.region, body.org_form)
    return OrgOut.model_validate(org)


@router.get("")
async def list_orgs(
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> list[OrgOut]:
    svc = OrgService(db)
    orgs = await svc.list_orgs_for_user(user_id)
    return [OrgOut.model_validate(o) for o in orgs]


@router.get("/{org_id}", response_model=OrgOut)
async def get_org(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> OrgOut:
    svc = OrgService(db)
    org = await svc.get_org(org_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    return OrgOut.model_validate(org)


@router.patch("/{org_id}", response_model=OrgOut)
async def update_org(
    org_id: str,
    body: OrgUpdate,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> OrgOut:
    svc = OrgService(db)
    data = body.model_dump(exclude_none=True)
    org = await svc.update_org(org_id, user_id, **data)
    return OrgOut.model_validate(org)


@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_org(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> None:
    svc = OrgService(db)
    try:
        await svc.delete_org(org_id, user_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/{org_id}/invite")
async def invite_member(
    org_id: str,
    body: InviteRequest,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    svc = OrgService(db)
    token = await svc.invite(org_id, user_id, body.email, body.role)
    # TODO: send invitation email
    return {"status": "invited", "email": body.email}


@router.post("/invitations/accept")
async def accept_invitation(
    body: dict,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict:
    svc = OrgService(db)
    try:
        await svc.accept_invitation(body.get("token", ""), user_id)
        return {"status": "accepted"}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/{org_id}/audit-log")
async def get_audit_log(
    org_id: str,
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> list[dict]:
    svc = OrgService(db)
    role = await svc.get_user_role(org_id, user_id)
    if role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    q = (
        select(AuditLog)
        .where(AuditLog.org_id == org_id)
        .order_by(AuditLog.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    result = await db.execute(q)
    entries = result.scalars().all()
    return [
        {
            "id": e.id,
            "action": e.action,
            "entity_type": e.entity_type,
            "entity_id": e.entity_id,
            "user_id": e.user_id,
            "before": e.before_data,
            "after": e.after_data,
            "ip": e.ip,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in entries
    ]
