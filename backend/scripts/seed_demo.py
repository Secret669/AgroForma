"""Demo data seeder — creates demo org with realistic crop/dairy forms."""
import asyncio
import sys
from decimal import Decimal

sys.path.insert(0, ".")

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.config import settings
from app.infrastructure.db.models import *  # noqa: F401, F403
from app.infrastructure.db.session import Base
from app.security.password import hash_password
from app.services.auth_service import AuthService
from app.services.form_service import FormService
from app.services.org_service import OrgService


async def seed() -> None:
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    AsyncSession = async_sessionmaker(engine, expire_on_commit=False)

    async with AsyncSession() as db:
        # Create demo user
        auth_svc = AuthService(db)
        try:
            user_id = await auth_svc.register(
                email="demo@agroforma.io",
                password="DemoPass@2024!",
                full_name="Демо Користувач",
            )
            print(f"Created user: {user_id}")
        except ValueError:
            from app.infrastructure.repos.user_repo import UserRepo
            user = await UserRepo(db).get_by_email("demo@agroforma.io")
            user_id = user.id  # type: ignore[union-attr]
            print(f"Using existing user: {user_id}")

        # Create demo org
        org_svc = OrgService(db)
        org = await org_svc.create_org("Демо Ферма", "farm", user_id, "Київська", "ФГ")
        print(f"Created org: {org.id} ({org.slug})")

        # Create crop form
        form_svc = FormService(db)
        crop_form = await form_svc.create_form(
            org_id=org.id,
            created_by=user_id,
            module="crop",
            name="Пшениця озима 2024 (демо)",
            year=2024,
            region="Київська",
        )
        print(f"Created crop form: {crop_form.id}")

        await db.commit()
        print("\nDemo data seeded successfully!")
        print(f"Login: demo@agroforma.io / DemoPass@2024!")


if __name__ == "__main__":
    asyncio.run(seed())
