"""Integration tests: PDF/Excel export endpoints for farm_year model (T-05)."""
import pytest
from httpx import AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _register_and_login(client: AsyncClient, db: AsyncSession, email: str) -> str:
    reg = await client.post("/api/v1/auth/register", json={
        "email": email,
        "password": "ExportTest@2024",
        "full_name": "Export Tester",
    })
    assert reg.status_code == 201, reg.text
    user_id = reg.json()["user_id"]

    # Use the same db session already wired into app_client to avoid lock contention
    await db.execute(
        text("UPDATE users SET email_verified_at=NOW() WHERE id=:uid"),
        {"uid": user_id},
    )
    await db.commit()

    login = await client.post("/api/v1/auth/login", json={
        "email": email,
        "password": "ExportTest@2024",
    })
    assert login.status_code == 200, login.text
    return login.json()["access_token"]


async def _setup_farm_year_with_data(client: AsyncClient, token: str) -> str:
    """Create org → farm → farm_year → add crop+bees data → return farm_year_id."""
    org_resp = await client.post(
        "/api/v1/orgs",
        json={"name": "Export Org", "type": "farm", "region": "Kyiv"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert org_resp.status_code == 201
    org_id = org_resp.json()["id"]

    farm_resp = await client.post(
        f"/api/v1/orgs/{org_id}/farms",
        json={"name": "Export Farm"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert farm_resp.status_code == 201
    farm_id = farm_resp.json()["id"]

    year_resp = await client.post(
        f"/api/v1/farms/{farm_id}/years",
        json={"year": 2024},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert year_resp.status_code == 201
    farm_year_id = year_resp.json()["id"]

    # Add specializations
    await client.put(
        f"/api/v1/farm-years/{farm_year_id}/specializations",
        json=[
            {"module": "crop", "is_active": True, "sort_order": 0},
            {"module": "bees", "is_active": True, "sort_order": 1},
        ],
        headers={"Authorization": f"Bearer {token}"},
    )

    # Save crop + bees data
    save_resp = await client.post(
        f"/api/v1/farm-years/{farm_year_id}/save",
        json={
            "crop": {
                "crop_name": "Пшениця",
                "area_ha": "100",
                "yield_main_qha": "55",
                "price_main": "650",
            },
            "bees": {
                "colonies_count": "30",
                "honey_yield_kg_colony": "30",
                "honey_price_kg": "150",
            },
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert save_resp.status_code == 200, save_resp.text

    return farm_year_id


@pytest.mark.asyncio
async def test_export_pdf_200(app_client: AsyncClient, db: AsyncSession) -> None:
    token = await _register_and_login(app_client, db, "export_pdf200@test.com")
    farm_year_id = await _setup_farm_year_with_data(app_client, token)

    resp = await app_client.get(
        f"/api/v1/farm-years/{farm_year_id}/export/pdf",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert len(resp.content) > 500  # PDF has meaningful content
    assert resp.content[:4] == b"%PDF"  # Valid PDF magic bytes


@pytest.mark.asyncio
async def test_export_excel_200(app_client: AsyncClient, db: AsyncSession) -> None:
    token = await _register_and_login(app_client, db, "export_excel200@test.com")
    farm_year_id = await _setup_farm_year_with_data(app_client, token)

    resp = await app_client.get(
        f"/api/v1/farm-years/{farm_year_id}/export/excel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    ct = resp.headers["content-type"]
    assert "spreadsheetml" in ct
    assert len(resp.content) > 1000  # Excel has meaningful content
    # XLSX magic bytes (PK ZIP format)
    assert resp.content[:2] == b"PK"


@pytest.mark.asyncio
async def test_export_pdf_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farm-years/nonexistent-id/export/pdf")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_export_excel_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farm-years/nonexistent-id/export/excel")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_export_pdf_404_wrong_user(app_client: AsyncClient, db: AsyncSession) -> None:
    token_owner = await _register_and_login(app_client, db, "export_pdf_owner@test.com")
    farm_year_id = await _setup_farm_year_with_data(app_client, token_owner)

    token_other = await _register_and_login(app_client, db, "export_pdf_other@test.com")
    resp = await app_client.get(
        f"/api/v1/farm-years/{farm_year_id}/export/pdf",
        headers={"Authorization": f"Bearer {token_other}"},
    )
    assert resp.status_code == 404
