import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class SwineData(Base):
    __tablename__ = "swine_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Herd
    sows_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    piglets_per_sow: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    avg_weight_end_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    pork_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)

    # Variable costs per sow
    feed_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    piglet_purchase_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per sow
    labor_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_sow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Results
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
