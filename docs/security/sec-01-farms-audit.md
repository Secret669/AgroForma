# SEC-01 — Security Audit: farms / farm-years endpoints

**Date:** 2026-05-15  
**Auditor:** Claude Code (automated review)  
**Scope:** All endpoints in `backend/app/api/v1/farms.py` added in Sprint 3-8  
**Status:** ✅ No critical findings. 2 low-severity recommendations.

---

## Endpoints Audited

| Method | Path | Auth | RLS |
|--------|------|------|-----|
| GET/POST | `/orgs/{org_id}/farms` | ✅ JWT | ✅ membership check |
| GET/PATCH/DELETE | `/farms/{farm_id}` | ✅ JWT | ✅ RLS via FarmService |
| GET/POST | `/farms/{farm_id}/years` | ✅ JWT | ✅ RLS via FarmService.get_farm |
| GET/DELETE | `/farm-years/{farm_year_id}` | ✅ JWT | ✅ RLS via get_farm_year |
| POST | `/farm-years/{id}/save` | ✅ JWT | ✅ get_farm_year + status check |
| GET | `/farm-years/{id}/versions` | ✅ JWT | ✅ access check before list |
| POST | `/farm-years/{id}/finalize` | ✅ JWT | ✅ get_farm_year |
| POST | `/farm-years/{id}/reopen` | ✅ JWT | ✅ get_farm_year |
| GET/PUT | `/farm-years/{id}/specializations` | ✅ JWT | ✅ get_farm_year |
| GET | `/farm-years/{id}/margin-summary` | ✅ JWT | ✅ get_farm_year |
| GET | `/farm-years/{id}/export/pdf` | ✅ JWT | ✅ get_export_data → get_farm_year |
| GET | `/farm-years/{id}/export/excel` | ✅ JWT | ✅ get_export_data → get_farm_year |
| GET | `/farms/{id}/years/compare` | ✅ JWT | ✅ FarmService.get_farm |

---

## A01 — Broken Access Control

**Status:** ✅ No findings

- All endpoints require JWT (`get_current_user_id` dependency)
- Row-Level Security (application-level) applied via membership-based filters:
  ```python
  # FarmService._farm_ids_for_user
  Farm.org_id.in_(
      select(Membership.org_id).where(Membership.user_id == user_id)
  )
  ```
- `get_farm_year` checks farm_id → farm → org → membership chain
- Org isolation verified: test_org_isolation_farm_not_accessible (T-04)
- finalize endpoint additionally checks `is_blocking` from CrossModuleValidator before allowing

**Edge case verified:** `delete_farm_year` correctly passes `user_id` (not `user.id`, bug fixed in B-63).

---

## A02 — Cryptographic Failures

**Status:** ✅ Not applicable to farms endpoints (no new secrets stored)

- No sensitive financial data stored unencrypted at rest
- Decimal fields via SQLAlchemy Numeric — no float precision loss
- Export endpoints return bytes over HTTPS (nginx → TLS in prod)

---

## A03 — Injection

**Status:** ✅ No findings

- All DB queries use SQLAlchemy ORM with parameterized statements
- No raw SQL string concatenation anywhere in farms.py or farm_year_service.py
- `_filter_columns` strips unknown keys before `setattr` to prevent mass-assignment:
  ```python
  cols = {c.key for c in model_class.__table__.columns}
  return {k: v for k, v in data.items() if k in cols}
  ```
- Export filenames sanitized to `f"agroforma_{name}_{year}.pdf"` — no user input in path

---

## A04 — Insecure Design

**Status:** ✅ No critical findings

- `FarmYearSaveIn` accepts `dict | None` per module — intentionally flexible for partial saves
- CrossModuleValidator runs on every save, blocking finalize if issues are blocking
- Versions created immutably (append-only `farm_year_versions` table)
- `status` field transition: draft → final only via `/finalize` endpoint (no direct field write)

**Recommendation (LOW):** Add explicit enum validation on `FarmYearCreate.year` (currently only range 2000-2100 checked). Consider blocking future years beyond `current_year + 1`.

---

## A05 — Security Misconfiguration

**Status:** ✅ No findings

- `farm_year_status` DB enum restricts to `draft/final/archived` — no arbitrary string accepted
- `specialization_module` DB enum restricts to 6 valid modules
- Export endpoints return `Content-Disposition: attachment` — prevents inline rendering

---

## A06 — Vulnerable Components

**Status:** ✅ No new dependencies introduced

- `reportlab` and `openpyxl` are already pinned in `pyproject.toml` (pre-existing)
- No new third-party libraries added in Sprint 3-8

---

## A07 — Authentication Failures

**Status:** ✅ No findings

- All 13 new endpoints use `Depends(get_current_user_id)`
- `get_current_user_id` validates JWT signature, expiry, and user existence
- Redis-based lockout from SEC-05 applies to all auth flows (pre-existing)

---

## A08 — Software and Data Integrity

**Status:** ✅ No findings

- Calc engine is read-only (pure functions, no side effects)
- `_apply_calc_results` only writes to pre-defined `_CALC_OUTPUT_FIELDS` list
- `setattr` restricted to known output fields — no arbitrary attribute injection

---

## A09 — Logging and Monitoring

**Status:** ✅ Adequate for MVP

- `farm_year.create`, `farm_year.finalize`, `farm_year.reopen` written to `audit_log`
- Export events not logged (LOW risk — read-only, no data mutation)

**Recommendation (LOW):** Add audit log entries for `farm.create`, `farm.delete`, and `export.pdf/excel` events for full traceability.

---

## A10 — Server-Side Request Forgery

**Status:** ✅ Not applicable

- No HTTP calls to external URLs from farms endpoints
- Export uses local `reportlab`/`openpyxl` libraries, no external fetches

---

## Summary

| Severity | Count | Items |
|----------|-------|-------|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 0 | — |
| Low | 2 | Year range validation; audit log for export/farm.create |
| Info | 0 | — |

**Conclusion:** The farms/farm-years endpoints are production-ready from a security standpoint. The two low-severity recommendations are non-blocking for the current MVP release.
