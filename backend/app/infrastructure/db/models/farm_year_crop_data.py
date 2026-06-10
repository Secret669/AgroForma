from decimal import Decimal

from sqlalchemy import JSON,  ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYearCropData(Base):
    __tablename__ = "farm_year_crop_data"

    farm_year_id: Mapped[str] = mapped_column(String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), primary_key=True)

    crop_name: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    area_ha: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False, default=Decimal("0"))
    yield_main_qha: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False, default=Decimal("0"))
    price_main: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0"))
    yield_by_product: Mapped[Decimal] = mapped_column(Numeric(10, 4), default=Decimal("0"))
    price_by_product: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    subsidy_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    seed_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_n_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_p_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    fertilizer_k_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    pesticide_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    machinery_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    drying_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    other_variable_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

    land_rent_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    depreciation_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    labor_cost_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    tax_ha: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))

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
    extra_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
