"""add subsidy_ha to farm_year_crop_data

Revision ID: c1a4f8e2b6d9
Revises: b3f9c2e1d4a7
Create Date: 2026-05-16 18:30:00.000000
"""
from alembic import op
import sqlalchemy as sa
from decimal import Decimal

revision = 'c1a4f8e2b6d9'
down_revision = 'b3f9c2e1d4a7'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'farm_year_crop_data',
        sa.Column('subsidy_ha', sa.Numeric(14, 2), nullable=False, server_default='0'),
    )


def downgrade() -> None:
    op.drop_column('farm_year_crop_data', 'subsidy_ha')
