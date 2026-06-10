#!/bin/bash
# АгроФорма — Production deployment script
# Usage: ./infra/deploy.sh <server_ip> <ssh_key_path>

set -euo pipefail

SERVER="${1:-158.101.193.234}"
SSH_KEY="${2:-~/.ssh/agroforma-key}"
REMOTE_DIR="/opt/agroforma"
SSH_OPTS="-o StrictHostKeyChecking=no -i $SSH_KEY"

echo "=== Deploying АгроФорма to $SERVER ==="

# 1. Install Docker if not present
ssh $SSH_OPTS ubuntu@$SERVER << 'REMOTE'
  if ! command -v docker &> /dev/null; then
    echo "Installing Docker..."
    sudo apt-get update -qq
    sudo apt-get install -y -qq docker.io docker-compose-v2
    sudo systemctl enable docker
    sudo systemctl start docker
    sudo usermod -aG docker ubuntu
  fi
  docker --version
  docker compose version
REMOTE

# 2. Create remote directories
ssh $SSH_OPTS ubuntu@$SERVER "sudo mkdir -p $REMOTE_DIR && sudo chown ubuntu:ubuntu $REMOTE_DIR"

# 3. Sync project files (exclude dev artifacts)
rsync -avz --delete \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='__pycache__' \
  --exclude='.venv' \
  --exclude='*.pyc' \
  --exclude='frontend/dist' \
  -e "ssh $SSH_OPTS" \
  "$(dirname "$0")/../" \
  ubuntu@$SERVER:$REMOTE_DIR/

# 4. Setup .env if not exists
ssh $SSH_OPTS ubuntu@$SERVER << REMOTE
  if [ ! -f $REMOTE_DIR/backend/.env ]; then
    cp $REMOTE_DIR/backend/.env.example $REMOTE_DIR/backend/.env
    # Generate secrets
    JWT_SECRET=\$(openssl rand -hex 32)
    ENCRYPTION_KEY=\$(openssl rand -base64 32)
    sed -i "s/change-me-to-a-random-64-char-string/\$JWT_SECRET/" $REMOTE_DIR/backend/.env
    sed -i "s|change-me-to-base64-encoded-32-byte-key|\$ENCRYPTION_KEY|" $REMOTE_DIR/backend/.env
    echo "Created .env with auto-generated secrets"
  fi
REMOTE

# 5. Start infrastructure
ssh $SSH_OPTS ubuntu@$SERVER << REMOTE
  cd $REMOTE_DIR/infra
  docker compose up -d mysql redis mailhog
  echo "Waiting for MySQL..."
  sleep 15
REMOTE

# 6. Install uv and run migrations
ssh $SSH_OPTS ubuntu@$SERVER << REMOTE
  if ! command -v uv &> /dev/null; then
    curl -LsSf https://astral.sh/uv/install.sh | sh
    source \$HOME/.cargo/env
    export PATH="\$HOME/.local/bin:\$PATH"
  fi
  export PATH="\$HOME/.local/bin:\$PATH"
  cd $REMOTE_DIR/backend
  cp .env.example .env 2>/dev/null || true
  uv sync
  uv run alembic upgrade head
  echo "Migrations applied"
REMOTE

# 7. Start backend (dev mode with uvicorn for now)
ssh $SSH_OPTS ubuntu@$SERVER << REMOTE
  export PATH="\$HOME/.local/bin:\$PATH"
  cd $REMOTE_DIR/backend
  pkill -f "uvicorn" || true
  sleep 2
  nohup uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 >> /tmp/agroforma-backend.log 2>&1 &
  sleep 3
  curl -s http://localhost:8000/api/v1/healthz && echo "Backend OK"
REMOTE

# 8. Build and restart frontend Docker container
echo "=== Building frontend Docker image on server ==="
ssh $SSH_OPTS ubuntu@$SERVER << REMOTE
  cd $REMOTE_DIR
  docker build -t agroforma-frontend:latest ./frontend/
  cd $REMOTE_DIR/infra
  docker compose -f docker-compose.prod.yml up -d --no-deps --force-recreate frontend
  echo "Frontend container restarted"
REMOTE

echo "=== Deployment complete ==="
echo "Backend: http://$SERVER:8000"
echo "API Docs: http://$SERVER:8000/docs"
echo "MailHog: http://$SERVER:8025"
