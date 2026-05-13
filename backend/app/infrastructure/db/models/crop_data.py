import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class CropData(Base):
    __tablename__ = "crop_data"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    form_version_id: Mapped[str] = mapped_column(String(36), ForeignKey("form_versions.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Input fields
    crop_name: Mapped[str] = mapped_column(String(100), nullable=False)
    area_ha: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    yield_main_qha: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    price_main: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    yield_by_product: Mapped[Decimal] = mapped_column(Numeric(10, 4), default=Decimal("0"))
    price_by_product: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Variable costs per ha
    seed_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_n_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_p_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_k_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    pesticide_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    machinery_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    drying_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Fixed costs per ha
    land_rent_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    labor_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    # Calculated results
    revenue_per_ha: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    revenue: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    variable_costs_ha: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    gm_per_ha: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    gm: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm1: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm2: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    gm3: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)
    profit: Mapped[Decimal | None] = mapped_column(Numeric(16, 2), nullable=True)

    methodology_version: Mapped[str] = mapped_column(String(50), default="ufmd-2024.1")
