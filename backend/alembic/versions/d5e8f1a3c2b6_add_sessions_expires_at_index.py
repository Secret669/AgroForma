"""add index on sessions.expires_at

Revision ID: d5e8f1a3c2b6
Revises: c1a4f8e2b6d9
Create Date: 2026-05-16 20:00:00.000000
"""
from alembic import op

revision = 'd5e8f1a3c2b6'
down_revision = 'c1a4f8e2b6d9'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index('ix_sessions_expires_at', 'sessions', ['expires_at'])


def downgrade() -> None:
    op.drop_index('ix_sessions_expires_at', 'sessions')
