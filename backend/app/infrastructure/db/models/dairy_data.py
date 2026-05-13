import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class DairyData(Base):
    __tablename__ = "dairy_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Herd
    cows_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    milk_yield_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    milk_fat_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("3.6"))
    milk_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    cull_cows_head: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    cull_price_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    calves_head: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    calves_price_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Variable costs per cow
    feed_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    insemination_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    milk_processing_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per cow
    labor_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Results
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
