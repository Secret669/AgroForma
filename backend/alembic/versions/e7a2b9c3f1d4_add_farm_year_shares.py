"""add farm_year_shares table

Revision ID: e7a2b9c3f1d4
Revises: d5e8f1a3c2b6
Create Date: 2026-05-18 12:00:00.000000
"""
import sqlalchemy as sa
from alembic import op

revision = 'e7a2b9c3f1d4'
down_revision = 'd5e8f1a3c2b6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'farm_year_shares',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('farm_year_id', sa.String(36), sa.ForeignKey('farm_years.id', ondelete='CASCADE'), nullable=False),
        sa.Column('shared_by_user_id', sa.String(36), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('shared_with_user_id', sa.String(36), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('role', sa.Enum('viewer', 'editor', name='farm_year_share_role'), nullable=False, server_default='viewer'),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint('farm_year_id', 'shared_with_user_id', name='uq_farm_year_share'),
    )
    op.create_index('ix_farm_year_shares_farm_year_id', 'farm_year_shares', ['farm_year_id'])
    op.create_index('ix_farm_year_shares_shared_with', 'farm_year_shares', ['shared_with_user_id'])


def downgrade() -> None:
    op.drop_index('ix_farm_year_shares_shared_with', 'farm_year_shares')
    op.drop_index('ix_farm_year_shares_farm_year_id', 'farm_year_shares')
    op.drop_table('farm_year_shares')
    op.execute("DROP TYPE IF EXISTS farm_year_share_role")
