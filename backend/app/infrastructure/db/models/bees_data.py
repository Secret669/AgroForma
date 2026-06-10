import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class BeesData(Base):
    __tablename__ = "bees_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Apiary
    colonies_count: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    honey_yield_kg_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    honey_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    wax_yield_kg_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    wax_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    propolis_yield_g_colony: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    propolis_price_kg: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    swarms_sold: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    swarm_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Variable costs per colony
    sugar_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    vet_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    packaging_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per colony
    labor_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    land_cost_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_colony: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # DSTU quality fields
    moisture_pct: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
    diastase_number: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    hmf_mg_kg: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    acidity_meq_kg: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    invert_sugars_pct: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)

    # Results
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
