from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings
from app.infrastructure.logging import CorrelationIdMiddleware, configure_logging


def create_app() -> FastAPI:
    configure_logging()

    app = FastAPI(
        title="АгроФорма API",
        version="2.0.0",
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Security headers
    app.add_middleware(CorrelationIdMiddleware)

    # Security headers middleware
    @app.middleware("http")  # type: ignore[misc]
    async def add_security_headers(request: object, call_next: object) -> object:
        from starlette.requests import Request
        from starlette.responses import Response

        req: Request = request  # type: ignore[assignment]
        response: Response = await call_next(req)  # type: ignore[operator]
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        if settings.ENVIRONMENT == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

    # Routers
    from app.api.v1 import router as v1_router

    app.include_router(v1_router, prefix="/api/v1")

    return app


app = create_app()
