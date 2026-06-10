import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class PoultryData(Base):
    __tablename__ = "poultry_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Flock
    birds_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    production_cycle_days: Mapped[int] = mapped_column(nullable=False)
    avg_weight_end_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    meat_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    # For laying hens
    eggs_per_hen: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    egg_price_unit: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Variable costs per bird
    feed_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    chick_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per bird
    labor_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_bird: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Results
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
