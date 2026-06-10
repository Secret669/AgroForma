"""Integration tests: 200/401/403 for farm/farm-year endpoints + org isolation."""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

pytestmark = pytest.mark.asyncio(loop_scope="session")

# ── helpers ──────────────────────────────────────────────────────────────────

async def _register_and_login(client: AsyncClient, email: str) -> str:
    """Register a user, skip email verification (mark verified directly), log in and return access token."""
    reg = await client.post("/api/v1/auth/register", json={
        "email": email,
        "password": "FarmTest@2024",
        "full_name": "Farm Tester",
    })
    assert reg.status_code == 201, reg.text
    user_id = reg.json()["user_id"]

    # Mark email verified via direct DB update using the test session
    from sqlalchemy import text
    from tests.integration.conftest import TestSessionFactory
    async with TestSessionFactory() as session:
        await session.execute(
            text("UPDATE users SET email_verified=1 WHERE id=:uid"),
            {"uid": user_id},
        )
        await session.commit()

    login = await client.post("/api/v1/auth/login", json={
        "email": email,
        "password": "FarmTest@2024",
    })
    assert login.status_code == 200, login.text
    return login.json()["access_token"]


async def _create_org(client: AsyncClient, token: str, name: str = "Test Org") -> str:
    resp = await client.post(
        "/api/v1/orgs",
        json={"name": name, "region": "Kyiv", "org_form": "ФГ"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


async def _create_farm(client: AsyncClient, token: str, org_id: str, name: str = "My Farm") -> str:
    resp = await client.post(
        f"/api/v1/orgs/{org_id}/farms",
        json={"name": name, "region": "Vinnytsia", "org_form": "ФГ"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


async def _create_farm_year(client: AsyncClient, token: str, farm_id: str, year: int = 2024) -> str:
    resp = await client.post(
        f"/api/v1/farms/{farm_id}/years",
        json={"year": year},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


# ── B-52: GET/POST /orgs/{org_id}/farms ──────────────────────────────────────

@pytest.mark.asyncio
async def test_list_farms_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "farms_list200@test.com")
    org_id = await _create_org(app_client, token)
    await _create_farm(app_client, token, org_id)
    resp = await app_client.get(
        f"/api/v1/orgs/{org_id}/farms",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
    assert len(resp.json()) >= 1


@pytest.mark.asyncio
async def test_list_farms_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/orgs/any-org/farms")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_list_farms_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "farms_403a@test.com")
    token_b = await _register_and_login(app_client, "farms_403b@test.com")
    org_id = await _create_org(app_client, token_a)
    resp = await app_client.get(
        f"/api/v1/orgs/{org_id}/farms",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_create_farm_201(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "farms_create201@test.com")
    org_id = await _create_org(app_client, token)
    resp = await app_client.post(
        f"/api/v1/orgs/{org_id}/farms",
        json={"name": "New Farm", "region": "Lviv"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    assert resp.json()["name"] == "New Farm"


@pytest.mark.asyncio
async def test_create_farm_401(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/orgs/any-org/farms", json={"name": "x"})
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_create_farm_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "farms_create403a@test.com")
    token_b = await _register_and_login(app_client, "farms_create403b@test.com")
    org_id = await _create_org(app_client, token_a)
    resp = await app_client.post(
        f"/api/v1/orgs/{org_id}/farms",
        json={"name": "Intruder Farm"},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


# ── B-53: GET/PATCH/DELETE /farms/{farm_id} ──────────────────────────────────

@pytest.mark.asyncio
async def test_get_farm_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "farm_get200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    resp = await app_client.get(f"/api/v1/farms/{farm_id}", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["id"] == farm_id


@pytest.mark.asyncio
async def test_get_farm_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farms/non-existent")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_get_farm_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "farm_get403a@test.com")
    token_b = await _register_and_login(app_client, "farm_get403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    resp = await app_client.get(f"/api/v1/farms/{farm_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert resp.status_code == 404  # Appears as 404 (row not found for user B)


@pytest.mark.asyncio
async def test_patch_farm_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "farm_patch200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    resp = await app_client.patch(
        f"/api/v1/farms/{farm_id}",
        json={"name": "Updated Name"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "Updated Name"


@pytest.mark.asyncio
async def test_patch_farm_401(app_client: AsyncClient) -> None:
    resp = await app_client.patch("/api/v1/farms/x", json={"name": "x"})
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_delete_farm_204(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "farm_delete204@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    resp = await app_client.delete(f"/api/v1/farms/{farm_id}", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_delete_farm_401(app_client: AsyncClient) -> None:
    resp = await app_client.delete("/api/v1/farms/x")
    assert resp.status_code in (401, 403)


# ── B-54: GET/POST /farms/{farm_id}/years ────────────────────────────────────

@pytest.mark.asyncio
async def test_list_years_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "years_list200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.get(f"/api/v1/farms/{farm_id}/years", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert len(resp.json()) == 1


@pytest.mark.asyncio
async def test_list_years_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farms/x/years")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_create_year_201(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "years_create201@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    resp = await app_client.post(
        f"/api/v1/farms/{farm_id}/years",
        json={"year": 2025},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    assert resp.json()["year"] == 2025


@pytest.mark.asyncio
async def test_create_year_401(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/farms/x/years", json={"year": 2024})
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_create_year_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "years_create403a@test.com")
    token_b = await _register_and_login(app_client, "years_create403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    resp = await app_client.post(
        f"/api/v1/farms/{farm_id}/years",
        json={"year": 2024},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


# ── B-55: GET/DELETE /farm-years/{farm_year_id} ──────────────────────────────

@pytest.mark.asyncio
async def test_get_farm_year_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_get200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.get(f"/api/v1/farm-years/{fy_id}", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["id"] == fy_id


@pytest.mark.asyncio
async def test_get_farm_year_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farm-years/x")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_get_farm_year_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "fy_get403a@test.com")
    token_b = await _register_and_login(app_client, "fy_get403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    fy_id = await _create_farm_year(app_client, token_a, farm_id)
    resp = await app_client.get(f"/api/v1/farm-years/{fy_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_farm_year_204(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_delete204@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.delete(f"/api/v1/farm-years/{fy_id}", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_delete_farm_year_401(app_client: AsyncClient) -> None:
    resp = await app_client.delete("/api/v1/farm-years/x")
    assert resp.status_code in (401, 403)


# ── B-56: POST /farm-years/{farm_year_id}/save ───────────────────────────────

@pytest.mark.asyncio
async def test_save_farm_year_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_save200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.post(
        f"/api/v1/farm-years/{fy_id}/save",
        json={"general": {"total_land_ha": "100.00"}, "comment": "initial save"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "version_id" in body
    assert body["version_number"] == 1


@pytest.mark.asyncio
async def test_save_farm_year_401(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/farm-years/x/save", json={})
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_save_farm_year_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "fy_save403a@test.com")
    token_b = await _register_and_login(app_client, "fy_save403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    fy_id = await _create_farm_year(app_client, token_a, farm_id)
    resp = await app_client.post(
        f"/api/v1/farm-years/{fy_id}/save",
        json={},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


# ── B-57: GET /farm-years/{farm_year_id}/versions ────────────────────────────

@pytest.mark.asyncio
async def test_list_versions_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_versions200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    await app_client.post(
        f"/api/v1/farm-years/{fy_id}/save",
        json={"comment": "v1"},
        headers={"Authorization": f"Bearer {token}"},
    )
    resp = await app_client.get(f"/api/v1/farm-years/{fy_id}/versions", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert len(resp.json()) == 1


@pytest.mark.asyncio
async def test_list_versions_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farm-years/x/versions")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_list_versions_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "fy_versions403a@test.com")
    token_b = await _register_and_login(app_client, "fy_versions403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    fy_id = await _create_farm_year(app_client, token_a, farm_id)
    resp = await app_client.get(f"/api/v1/farm-years/{fy_id}/versions", headers={"Authorization": f"Bearer {token_b}"})
    assert resp.status_code == 403


# ── B-58: POST /finalize + /reopen ───────────────────────────────────────────

@pytest.mark.asyncio
async def test_finalize_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_finalize200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.post(
        f"/api/v1/farm-years/{fy_id}/finalize",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "final"


@pytest.mark.asyncio
async def test_finalize_401(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/farm-years/x/finalize")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_reopen_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_reopen200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    await app_client.post(f"/api/v1/farm-years/{fy_id}/finalize", headers={"Authorization": f"Bearer {token}"})
    resp = await app_client.post(
        f"/api/v1/farm-years/{fy_id}/reopen",
        json={"reason": "correction needed"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "draft"


@pytest.mark.asyncio
async def test_reopen_401(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/farm-years/x/reopen", json={"reason": "x"})
    assert resp.status_code in (401, 403)


# ── B-59: PUT /specializations ───────────────────────────────────────────────

@pytest.mark.asyncio
async def test_update_specializations_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_specs200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.put(
        f"/api/v1/farm-years/{fy_id}/specializations",
        json=[{"module": "crop", "is_active": True, "sort_order": 1}],
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    modules = [s["module"] for s in resp.json()]
    assert "crop" in modules


@pytest.mark.asyncio
async def test_update_specializations_401(app_client: AsyncClient) -> None:
    resp = await app_client.put("/api/v1/farm-years/x/specializations", json=[])
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_update_specializations_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "fy_specs403a@test.com")
    token_b = await _register_and_login(app_client, "fy_specs403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    fy_id = await _create_farm_year(app_client, token_a, farm_id)
    resp = await app_client.put(
        f"/api/v1/farm-years/{fy_id}/specializations",
        json=[{"module": "dairy", "is_active": True}],
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


# ── B-60: GET /margin-summary ────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_margin_summary_200(app_client: AsyncClient) -> None:
    token = await _register_and_login(app_client, "fy_margin200@test.com")
    org_id = await _create_org(app_client, token)
    farm_id = await _create_farm(app_client, token, org_id)
    fy_id = await _create_farm_year(app_client, token, farm_id)
    resp = await app_client.get(
        f"/api/v1/farm-years/{fy_id}/margin-summary",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "by_module" in body
    assert "total_revenue" in body


@pytest.mark.asyncio
async def test_margin_summary_401(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/farm-years/x/margin-summary")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_margin_summary_403(app_client: AsyncClient) -> None:
    token_a = await _register_and_login(app_client, "fy_margin403a@test.com")
    token_b = await _register_and_login(app_client, "fy_margin403b@test.com")
    org_id = await _create_org(app_client, token_a)
    farm_id = await _create_farm(app_client, token_a, org_id)
    fy_id = await _create_farm_year(app_client, token_a, farm_id)
    resp = await app_client.get(
        f"/api/v1/farm-years/{fy_id}/margin-summary",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403


# ── T-04: Org isolation ──────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_org_isolation_farm_not_accessible(app_client: AsyncClient) -> None:
    """Farm from org-A must not be accessible to user from org-B."""
    token_a = await _register_and_login(app_client, "iso_a@test.com")
    token_b = await _register_and_login(app_client, "iso_b@test.com")

    org_a = await _create_org(app_client, token_a, "Org A")
    org_b = await _create_org(app_client, token_b, "Org B")

    farm_a = await _create_farm(app_client, token_a, org_a, "Farm A")
    farm_b = await _create_farm(app_client, token_b, org_b, "Farm B")

    # User B cannot get farm from org A
    resp = await app_client.get(f"/api/v1/farms/{farm_a}", headers={"Authorization": f"Bearer {token_b}"})
    assert resp.status_code == 404

    # User A cannot get farm from org B
    resp = await app_client.get(f"/api/v1/farms/{farm_b}", headers={"Authorization": f"Bearer {token_a}"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_org_isolation_farm_year_not_accessible(app_client: AsyncClient) -> None:
    """FarmYear from org-A must not be accessible to user from org-B."""
    token_a = await _register_and_login(app_client, "iso_fy_a@test.com")
    token_b = await _register_and_login(app_client, "iso_fy_b@test.com")

    org_a = await _create_org(app_client, token_a, "Org FY A")
    farm_a = await _create_farm(app_client, token_a, org_a)
    fy_a = await _create_farm_year(app_client, token_a, farm_a)

    # User B cannot access farm year from org A
    resp = await app_client.get(f"/api/v1/farm-years/{fy_a}", headers={"Authorization": f"Bearer {token_b}"})
    assert resp.status_code == 404

    resp = await app_client.post(
        f"/api/v1/farm-years/{fy_a}/save",
        json={},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert resp.status_code == 403
