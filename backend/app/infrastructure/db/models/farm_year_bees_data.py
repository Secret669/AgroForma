from decimal import Decimal

from sqlalchemy import JSON,  ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYearBeesData(Base):
    __tablename__ = "farm_year_bees_data"

    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), primary_key=True)

    colonies_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    honey_yield_kg_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    honey_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0"))
    wax_yield_kg_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    wax_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    propolis_yield_g_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    propolis_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    swarms_sold: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    swarm_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    sugar_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    packaging_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    labor_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    extra_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
