"""Integration tests for auth endpoints."""
import pytest
from httpx import AsyncClient

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest.mark.asyncio
async def test_register_success(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/auth/register", json={
        "email": "newuser@test.com",
        "password": "StrongPass@123",
        "full_name": "Test User",
    })
    assert resp.status_code == 201
    assert "user_id" in resp.json()


@pytest.mark.asyncio
async def test_register_duplicate_email(app_client: AsyncClient) -> None:
    payload = {"email": "dup@test.com", "password": "StrongPass@123", "full_name": "User"}
    await app_client.post("/api/v1/auth/register", json=payload)
    resp = await app_client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_register_weak_password(app_client: AsyncClient) -> None:
    resp = await app_client.post("/api/v1/auth/register", json={
        "email": "weak@test.com",
        "password": "short",
        "full_name": "User",
    })
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_me_requires_auth(app_client: AsyncClient) -> None:
    resp = await app_client.get("/api/v1/users/me")
    assert resp.status_code in (401, 403)  # HTTPBearer: 403 without credentials
