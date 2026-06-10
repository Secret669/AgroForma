"""add extra_data to module tables

Revision ID: b3f9c2e1d4a7
Revises: 046af55c9bcd
Create Date: 2026-05-16 12:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

revision = 'b3f9c2e1d4a7'
down_revision = 'bc6bf6de4c08'
branch_labels = None
depends_on = None

_TABLES = [
    'farm_year_general',
    'farm_year_crop_data',
    'farm_year_dairy_data',
    'farm_year_bulls_data',
    'farm_year_swine_data',
    'farm_year_poultry_data',
    'farm_year_bees_data',
]


def upgrade() -> None:
    for table in _TABLES:
        op.add_column(table, sa.Column('extra_data', sa.JSON(), nullable=True))


def downgrade() -> None:
    for table in _TABLES:
        op.drop_column(table, 'extra_data')
