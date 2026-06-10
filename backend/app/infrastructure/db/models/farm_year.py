import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, Integer, JSON, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYear(Base):
    __tablename__ = "farm_years"
    __table_args__ = (
        UniqueConstraint("farm_id", "year", name="uq_farm_year"),
        Index("ix_farm_years_farm_id", "farm_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    farm_id: Mapped[str] = mapped_column(String(36), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False)
    year: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("draft", "final", "archived", name="farm_year_status"),
        default="draft",
    )
    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
    current_version_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class FarmYearVersion(Base):
    __tablename__ = "farm_year_versions"
    __table_args__ = (
        Index("ix_farm_year_versions_farm_year_id", "farm_year_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), nullable=False)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    comment: Mapped[str | None] = mapped_column(String(500), nullable=True)
    validation_issues: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class FarmYearGeneral(Base):
    __tablename__ = "farm_year_general"

    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), primary_key=True)
    total_land_ha: Mapped[float | None] = mapped_column(nullable=True)
    arable_land_ha: Mapped[float | None] = mapped_column(nullable=True)
    pasture_ha: Mapped[float | None] = mapped_column(nullable=True)
    perennial_ha: Mapped[float | None] = mapped_column(nullable=True)
    hromada: Mapped[str | None] = mapped_column(String(200), nullable=True)
    employees_full_time: Mapped[int | None] = mapped_column(Integer, nullable=True)
    employees_seasonal: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    extra_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class FarmYearSpecialization(Base):
    __tablename__ = "farm_year_specializations"
    __table_args__ = (
        UniqueConstraint("farm_year_id", "module", name="uq_farm_year_module"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), nullable=False, index=True)
    module: Mapped[str] = mapped_column(
        Enum("crop", "dairy", "bulls", "swine", "poultry", "bees", name="specialization_module"),
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(SmallInteger, default=0)
