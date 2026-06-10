from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    DATABASE_URL: str = "mysql+aiomysql://agroforma:password@localhost:3306/agroforma_dev"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT
    JWT_SECRET: str = "change-me"
    JWT_ACCESS_TTL: int = 900
    JWT_REFRESH_TTL: int = 2592000

    # Password
    BCRYPT_ROUNDS: int = 12

    # Encryption
    ENCRYPTION_KEY: str = ""

    # Mail
    MAIL_HOSTNAME: str = "localhost"
    MAIL_PORT: int = 1025
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_FROM: str = "noreply@agroforma.io"
    MAIL_FROM_NAME: str = "АгроФорма"
    MAIL_TLS: bool = False
    MAIL_SSL: bool = False

    # S3
    S3_ENDPOINT: str = ""
    S3_BUCKET: str = ""
    S3_ACCESS_KEY: str = ""
    S3_SECRET_KEY: str = ""
    S3_REGION: str = "eu-central-1"

    # App
    ENVIRONMENT: str = "development"
    BASE_URL: str = "http://localhost:8000"
    ALLOWED_ORIGINS: str = "http://localhost:5173"

    # Sentry
    SENTRY_DSN: str = ""

    # Dev convenience: auto-verify email on registration when no real mail server
    AUTO_VERIFY_EMAIL: bool = False

    @model_validator(mode="after")
    def _validate_production_secrets(self) -> "Settings":
        if self.ENVIRONMENT == "production":
            if self.JWT_SECRET == "change-me":
                raise ValueError("JWT_SECRET must be set to a secure value in production")
            if not self.ENCRYPTION_KEY:
                raise ValueError("ENCRYPTION_KEY must be set in production")
        return self

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def mail_configured(self) -> bool:
        return bool(self.MAIL_USERNAME) or self.MAIL_HOSTNAME not in ("localhost", "127.0.0.1")


settings = Settings()
