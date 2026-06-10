import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.db.session import Base


class FarmYearShare(Base):
    __tablename__ = "farm_year_shares"
    __table_args__ = (
        UniqueConstraint("farm_year_id", "shared_with_user_id", name="uq_farm_year_share"),
        Index("ix_farm_year_shares_shared_with", "shared_with_user_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    farm_year_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("farm_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    shared_by_user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    shared_with_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(
        Enum("viewer", "editor", name="farm_year_share_role"), nullable=False, default="viewer"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
