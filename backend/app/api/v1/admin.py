"""Platform admin endpoints — require is_platform_admin flag."""
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import require_platform_admin
from app.infrastructure.db.models.audit_log import AuditLog
from app.infrastructure.db.models.form import Form
from app.infrastructure.db.models.membership import Membership
from app.infrastructure.db.models.organization import Organization
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_db
from app.security.jwt import create_access_token

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/orgs")
async def list_all_orgs(
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    _: str = Depends(require_platform_admin),
) -> list[dict]:
    result = await db.execute(
        select(Organization).where(Organization.deleted_at.is_(None)).offset(offset).limit(limit)
    )
    orgs = result.scalars().all()
    return [{"id": o.id, "name": o.name, "slug": o.slug, "type": o.type, "created_at": o.created_at.isoformat()} for o in orgs]


@router.get("/users")
async def list_all_users(
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    _: str = Depends(require_platform_admin),
) -> list[dict]:
    result = await db.execute(
        select(User).where(User.deleted_at.is_(None)).offset(offset).limit(limit)
    )
    users = result.scalars().all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "email_verified": u.email_verified_at is not None,
            "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.get("/metrics")
async def get_metrics(
    db: AsyncSession = Depends(get_db),
    _: str = Depends(require_platform_admin),
) -> dict:
    total_users = (await db.execute(select(func.count()).select_from(User).where(User.deleted_at.is_(None)))).scalar()
    total_orgs = (await db.execute(select(func.count()).select_from(Organization).where(Organization.deleted_at.is_(None)))).scalar()
    total_forms = (await db.execute(select(func.count()).select_from(Form).where(Form.deleted_at.is_(None)))).scalar()
    now = datetime.now(UTC).replace(tzinfo=None)
    since_30d = now - timedelta(days=30)
    mau = (await db.execute(
        select(func.count()).select_from(User).where(User.last_login_at >= since_30d, User.deleted_at.is_(None))
    )).scalar()
    since_1d = now - timedelta(days=1)
    dau = (await db.execute(
        select(func.count()).select_from(User).where(User.last_login_at >= since_1d, User.deleted_at.is_(None))
    )).scalar()
    return {
        "total_users": total_users,
        "total_orgs": total_orgs,
        "total_forms": total_forms,
        "mau_30d": mau,
        "dau_1d": dau,
    }


@router.post("/impersonate/{user_id}")
async def impersonate_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin_id: str = Depends(require_platform_admin),
) -> dict:
    result = await db.execute(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    target = result.scalar_one_or_none()
    if not target:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    # Audit impersonation
    from app.infrastructure.audit.writer import AuditWriter
    audit = AuditWriter(db)
    await audit.write("admin.impersonate", "user", entity_id=user_id, user_id=admin_id, after={"target": user_id})
    token = create_access_token(user_id, ttl=900)
    return {"access_token": token, "target_user_id": user_id}


@router.get("/audit-log")
async def get_platform_audit_log(
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    _: str = Depends(require_platform_admin),
) -> list[dict]:
    result = await db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).offset(offset).limit(limit)
    )
    entries = result.scalars().all()
    return [
        {
            "id": e.id,
            "action": e.action,
            "entity_type": e.entity_type,
            "entity_id": e.entity_id,
            "user_id": e.user_id,
            "org_id": e.org_id,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in entries
    ]
