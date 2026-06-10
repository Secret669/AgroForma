import asyncio

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.deps import get_current_user_id
from app.infrastructure.db.session import get_db
from app.infrastructure.mail.service import MailService
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    PasswordResetRequest,
    PasswordSetRequest,
    RefreshRequest,
    RegisterRequest,
    UserOut,
    VerifyEmailRequest,
)
from app.security.rate_limit import check_auth_rate_limit
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(check_auth_rate_limit),
) -> dict[str, str]:
    svc = AuthService(db)
    try:
        user_id = await svc.register(body.email, body.password, body.full_name)
        if settings.mail_configured and not settings.AUTO_VERIFY_EMAIL:
            token = await svc.create_verification_token(user_id)
            mail = MailService()
            loop = asyncio.get_running_loop()
            try:
                await loop.run_in_executor(None, mail.send_verification_email, body.email, token)
            except Exception:
                pass  # Verification email sending failed; user can request resend later
        return {"user_id": user_id}
    except ValueError as e:
        msg = str(e)
        if "already registered" in msg:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=msg)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)


@router.post("/verify-email")
async def verify_email(
    body: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    token = body.token
    svc = AuthService(db)
    try:
        await svc.verify_email(token)
        return {"status": "ok"}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/login")
async def login(
    body: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(check_auth_rate_limit),
) -> LoginResponse:
    svc = AuthService(db)
    ip = request.client.host if request.client else None
    ua = request.headers.get("user-agent")
    try:
        access, refresh = await svc.login(body.email, body.password, body.totp_code, ip=ip, user_agent=ua)
        from app.infrastructure.repos.user_repo import UserRepo
        user = await UserRepo(db).get_by_email(body.email)
        return LoginResponse(access_token=access, refresh_token=refresh, user_id=user.id)  # type: ignore[union-attr]
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))


@router.post("/refresh")
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    svc = AuthService(db)
    try:
        access, new_refresh = await svc.refresh(body.refresh_token)
        from app.security.jwt import decode_token
        payload = decode_token(access)
        return LoginResponse(access_token=access, refresh_token=new_refresh, user_id=payload["sub"])
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))


@router.post("/logout")
async def logout(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict[str, str]:
    svc = AuthService(db)
    await svc.logout(body.refresh_token)
    return {"status": "ok"}


@router.post("/logout-all")
async def logout_all(
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict[str, str]:
    svc = AuthService(db)
    await svc.logout_all(user_id)
    return {"status": "ok"}


@router.post("/password-reset")
async def password_reset_request(
    body: PasswordResetRequest,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(check_auth_rate_limit),
) -> dict[str, str]:
    svc = AuthService(db)
    await svc.request_password_reset(body.email)
    return {"status": "ok"}


@router.post("/password-set")
async def password_set(body: PasswordSetRequest, db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    svc = AuthService(db)
    try:
        await svc.set_password(body.token, body.new_password)
        return {"status": "ok"}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


class DeleteAccountRequest(LoginRequest):
    pass  # just email + password


@router.post("/delete-account")
async def delete_account(
    body: DeleteAccountRequest,
    db: AsyncSession = Depends(get_db),
    user_id: str = Depends(get_current_user_id),
) -> dict[str, str]:
    from app.services.account_deletion_service import AccountDeletionService
    svc = AccountDeletionService(db)
    try:
        grace_end = await svc.request_deletion(user_id, body.password)
        return {"status": "scheduled", "deletion_at": grace_end.isoformat()}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
