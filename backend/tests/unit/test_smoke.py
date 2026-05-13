import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_healthz(app_client: AsyncClient) -> None:
    response = await app_client.get("/api/v1/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
