from decimal import Decimal

from sqlalchemy import JSON,  ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYearDairyData(Base):
    __tablename__ = "farm_year_dairy_data"

    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), primary_key=True)

    cows_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    milk_yield_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    milk_fat_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("3.6"))
    milk_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0"))
    culled_cows_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    culled_cow_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    calves_sold: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    calf_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    feed_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    insemination_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    labor_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_cow: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    extra_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
