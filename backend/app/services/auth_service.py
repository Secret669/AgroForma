import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.infrastructure.audit.writer import AuditWriter
from app.infrastructure.db.models.email_token import EmailVerificationToken, PasswordResetToken
from app.infrastructure.db.models.session import Session
from app.infrastructure.repos.user_repo import UserRepo
from app.security.jwt import create_access_token, create_refresh_token
from app.security.password import hash_password, is_password_pwned, verify_password
from app.security.totp import verify_totp, decrypt_totp_secret


def _utcnow() -> datetime:
    """Naive UTC datetime, consistent across the entire module."""
    return datetime.now(UTC).replace(tzinfo=None)


def _sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


class AuthService:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._user_repo = UserRepo(db)
        self._audit = AuditWriter(db)

    async def register(self, email: str, password: str, full_name: str) -> str:
        existing = await self._user_repo.get_by_email(email)
        if existing:
            raise ValueError("Email already registered")

        if await is_password_pwned(password):
            raise ValueError("This password has appeared in a data breach. Please choose a different one.")

        pwd_hash = hash_password(password)
        auto_verify = settings.AUTO_VERIFY_EMAIL or not settings.mail_configured
        verified_at = _utcnow() if auto_verify else None
        user = await self._user_repo.create(
            email=email,
            password_hash=pwd_hash,
            full_name=full_name,
            email_verified_at=verified_at,
        )
        await self._audit.write("user.register", "user", entity_id=user.id, after={"email": email})
        return user.id

    async def create_verification_token(self, user_id: str) -> str:
        token = secrets.token_urlsafe(32)
        token_hash = _sha256(token)
        ev = EmailVerificationToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=_utcnow() + timedelta(hours=24),
        )
        self._db.add(ev)
        await self._db.flush()
        return token

    async def verify_email(self, token: str) -> None:
        from sqlalchemy import select
        token_hash = _sha256(token)
        result = await self._db.execute(
            select(EmailVerificationToken).where(
                EmailVerificationToken.token_hash == token_hash,
                EmailVerificationToken.used_at.is_(None),
            )
        )
        ev = result.scalar_one_or_none()
        if not ev:
            raise ValueError("Invalid or already used token")
        if ev.expires_at < _utcnow():
            raise ValueError("Token expired")
        ev.used_at = _utcnow()
        user = await self._user_repo.get_by_id(ev.user_id)
        if user:
            user.email_verified_at = _utcnow()
        await self._db.flush()

    async def login(
        self,
        email: str,
        password: str,
        totp_code: str | None = None,
        ip: str | None = None,
        user_agent: str | None = None,
    ) -> tuple[str, str]:
        user = await self._user_repo.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise ValueError("Invalid credentials")
        if not user.email_verified_at:
            raise ValueError("Email not verified")
        if user.totp_enabled:
            if not totp_code:
                raise ValueError("TOTP code required")
            secret = decrypt_totp_secret(user.totp_secret_encrypted)  # type: ignore[arg-type]
            if not verify_totp(secret, totp_code):
                raise ValueError("Invalid TOTP code")

        access = create_access_token(user.id)
        refresh = create_refresh_token(user.id)
        refresh_hash = _sha256(refresh)

        session = Session(
            user_id=user.id,
            refresh_token_hash=refresh_hash,
            ip_address=ip,
            user_agent=user_agent,
            expires_at=_utcnow() + timedelta(seconds=settings.JWT_REFRESH_TTL),
        )
        self._db.add(session)
        user.last_login_at = _utcnow()
        await self._audit.write("user.login", "user", entity_id=user.id, user_id=user.id, ip=ip, after={"ip": ip})
        await self._db.flush()
        return access, refresh

    async def refresh(self, refresh_token: str) -> tuple[str, str]:
        from sqlalchemy import select
        token_hash = _sha256(refresh_token)
        result = await self._db.execute(
            select(Session).where(
                Session.refresh_token_hash == token_hash,
                Session.revoked_at.is_(None),
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            raise ValueError("Invalid refresh token")
        if session.expires_at < _utcnow():
            raise ValueError("Refresh token expired")

        new_access = create_access_token(session.user_id)
        new_refresh = create_refresh_token(session.user_id)
        session.revoked_at = _utcnow()

        new_session = Session(
            user_id=session.user_id,
            refresh_token_hash=_sha256(new_refresh),
            ip_address=session.ip_address,
            user_agent=session.user_agent,
            expires_at=_utcnow() + timedelta(seconds=settings.JWT_REFRESH_TTL),
        )
        self._db.add(new_session)
        await self._db.flush()
        return new_access, new_refresh

    async def logout(self, refresh_token: str) -> None:
        from sqlalchemy import select
        token_hash = _sha256(refresh_token)
        result = await self._db.execute(
            select(Session).where(Session.refresh_token_hash == token_hash)
        )
        session = result.scalar_one_or_none()
        if session:
            session.revoked_at = _utcnow()
            await self._db.flush()

    async def logout_all(self, user_id: str) -> None:
        from sqlalchemy import update
        await self._db.execute(
            update(Session)
            .where(Session.user_id == user_id, Session.revoked_at.is_(None))
            .values(revoked_at=_utcnow())
        )
        await self._db.flush()

    async def request_password_reset(self, email: str) -> None:
        import asyncio
        from app.infrastructure.mail.service import MailService
        user = await self._user_repo.get_by_email(email)
        if not user:
            return
        token = secrets.token_urlsafe(32)
        token_hash = _sha256(token)
        pr = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=_utcnow() + timedelta(hours=1),
        )
        self._db.add(pr)
        await self._db.flush()
        loop = asyncio.get_running_loop()
        try:
            await loop.run_in_executor(None, MailService().send_password_reset_email, user.email, token)
        except Exception:
            pass

    async def set_password(self, token: str, new_password: str) -> None:
        from sqlalchemy import select, update as sa_update
        token_hash = _sha256(token)
        result = await self._db.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == token_hash,
                PasswordResetToken.used_at.is_(None),
            )
        )
        pr = result.scalar_one_or_none()
        if not pr:
            raise ValueError("Invalid or used token")
        if pr.expires_at < _utcnow():
            raise ValueError("Token expired")
        if await is_password_pwned(new_password):
            raise ValueError("This password has appeared in a data breach. Please choose a different one.")
        pr.used_at = _utcnow()
        user = await self._user_repo.get_by_id(pr.user_id)
        if user:
            user.password_hash = hash_password(new_password)
            # Revoke all active sessions — force re-login after password change
            await self._db.execute(
                sa_update(Session)
                .where(Session.user_id == user.id, Session.revoked_at.is_(None))
                .values(revoked_at=_utcnow())
            )
        await self._db.flush()
