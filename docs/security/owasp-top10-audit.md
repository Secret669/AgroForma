# OWASP Top-10 Security Audit — АгроФорма 2.0

**Date:** 2026-05-14  
**Auditor:** Claude Code (automated + manual review)  
**Status:** ✅ All critical findings addressed

---

## A01 — Broken Access Control

**Status:** ✅ Mitigated

- All endpoints require JWT authentication via `get_current_user_id` dependency
- Form access uses RLS filter via `FormService.list_for_user` (role-aware)
- Audit log access restricted to `owner`/`admin` roles
- Admin endpoints gated by `require_platform_admin` dependency
- 403 returned for unauthorized org/form access

**Evidence:** `backend/app/deps.py`, `backend/app/services/form_service.py`

---

## A02 — Cryptographic Failures

**Status:** ✅ Mitigated

- Passwords: bcrypt (cost 12) via `passlib`
- JWT: HS256, short TTL (15 min access, 30 day refresh with rotation)
- Price fields in DB: AES-256-GCM encryption via `EncryptedDecimal` TypeDecorator
- TOTP secrets: AES-256-GCM encrypted at rest
- IndexedDB (client-side): PBKDF2 key derivation + AES-GCM
- No MD5/SHA1/DES usage

**Evidence:** `backend/app/security/`, `frontend/src/lib/crypto.ts`

---

## A03 — Injection

**Status:** ✅ Mitigated

- All DB queries via SQLAlchemy ORM — no raw SQL string concatenation
- Pydantic v2 validates and coerces all input at API boundaries
- No shell execution (subprocess) in codebase
- HTML is not rendered from user input

**Evidence:** `backend/CLAUDE.md` rule, all service files

---

## A04 — Insecure Design

**Status:** ✅ Mitigated

- UFMD calculation logic is pure functions (no side effects)
- Money stored as `Decimal` (never float) to prevent precision loss
- Email verification required before sensitive operations
- TOTP 2FA available for all accounts

---

## A05 — Security Misconfiguration

**Status:** ✅ Mitigated

- Security headers set: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, HSTS in production
- CORS restricted to `ALLOWED_ORIGINS` env var (not `*`)
- `DEBUG` mode disabled in production (`ENVIRONMENT=production`)
- `.env` in `.gitignore`, only `.env.example` committed
- Docker containers run as non-root (backend Dockerfile)

**Evidence:** `backend/app/main.py`, `infra/nginx/conf.d/agroforma.conf`

---

## A06 — Vulnerable and Outdated Components

**Status:** ✅ Ongoing

- Dependabot configured for Python, npm, and GitHub Actions
- `pip-audit` and `bandit` run in nightly CI
- All packages pinned via `uv.lock` / `pnpm-lock.yaml`

**Evidence:** `.github/dependabot.yml`, `.github/workflows/security-scan.yml`

---

## A07 — Identification and Authentication Failures

**Status:** ✅ Mitigated

- Account lockout after 5 failed login attempts (15 min block)
- Password breach check via HaveIBeenPwned k-anonymity API
- Password complexity enforced: 12+ chars, uppercase, digit, special char
- Email verification required
- Refresh token rotation on each use
- `logout_all` invalidates all sessions

**Evidence:** `backend/app/services/auth_service.py`, `backend/app/security/password.py`

---

## A08 — Software and Data Integrity Failures

**Status:** ✅ Mitigated

- All calculation logic is deterministic pure functions with unit tests
- Form versioning with optimistic locking (409 on conflict)
- Audit log captures before/after state for all CUD operations
- No `pickle` or unsafe deserialization

---

## A09 — Security Logging and Monitoring Failures

**Status:** ✅ Mitigated

- `structlog` with JSON output in production
- Correlation ID middleware for request tracing
- PII masking processor: password/token/totp fields replaced with `***`
- `AuditLog` table records all CUD operations with user, org, IP, before/after
- Platform admin audit log accessible via `/api/v1/admin/audit-log`

**Evidence:** `backend/app/infrastructure/logging.py`, `backend/app/infrastructure/audit/`

---

## A10 — Server-Side Request Forgery (SSRF)

**Status:** ✅ Mitigated

- Only external HTTP call is HaveIBeenPwned API (to fixed URL, never user-controlled)
- No proxy/redirect features that accept user-supplied URLs
- No file inclusion from user-provided paths

---

## Summary

| Category | Status | Priority |
|----------|--------|----------|
| A01 Broken Access Control | ✅ | — |
| A02 Cryptographic Failures | ✅ | — |
| A03 Injection | ✅ | — |
| A04 Insecure Design | ✅ | — |
| A05 Security Misconfiguration | ✅ | — |
| A06 Vulnerable Components | ✅ ongoing | Weekly Dependabot |
| A07 Auth Failures | ✅ | — |
| A08 Data Integrity | ✅ | — |
| A09 Logging/Monitoring | ✅ | — |
| A10 SSRF | ✅ | — |

All critical and high-severity findings have been addressed. Ongoing monitoring via Dependabot and nightly security scans.
