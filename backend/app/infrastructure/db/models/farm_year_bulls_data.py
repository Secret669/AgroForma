from decimal import Decimal

from sqlalchemy import JSON,  ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYearBullsData(Base):
    __tablename__ = "farm_year_bulls_data"

    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), primary_key=True)

    bulls_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    avg_weight_start_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    avg_weight_end_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    days_on_feed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    beef_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0"))

    feed_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    purchase_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    labor_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_head: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    extra_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
