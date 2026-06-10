import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class BullsData(Base):
    __tablename__ = "bulls_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Herd
    bulls_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    avg_weight_start_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    avg_weight_end_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    days_on_feed: Mapped[int] = mapped_column(nullable=False)
    beef_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)

    # Variable costs per head
    feed_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    purchase_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per head
    labor_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Results
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
