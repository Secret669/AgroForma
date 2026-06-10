# HashiCorp Vault — Migration Guide (I-26)

> Run this after the system is stable and you want to graduate from `.env` file secrets
> to a proper secrets manager. Until then, the current `.env` file on the server is fine for MVP.

## What Vault replaces

| Secret | Current location | Vault path |
|--------|-----------------|------------|
| `JWT_SECRET` | `/opt/agroforma/backend/.env` | `secret/agroforma/jwt` |
| `ENCRYPTION_KEY` | `.env` | `secret/agroforma/encryption` |
| `DATABASE_URL` (password) | `.env` | `secret/agroforma/db` |
| `S3_SECRET_KEY` | `.env` | `secret/agroforma/s3` |
| `SENTRY_DSN` | `.env` | `secret/agroforma/sentry` |

## 1. Install Vault on server

```bash
wget -O- https://apt.releases.hashicorp.com/gpg | sudo gpg --dearmor -o /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] https://apt.releases.hashicorp.com $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install vault -y
```

## 2. Configure Vault for production

```hcl
# /etc/vault.d/vault.hcl
storage "file" {
  path = "/opt/vault/data"
}

listener "tcp" {
  address     = "127.0.0.1:8200"
  tls_disable = "true"   # OK since only localhost; nginx handles external TLS
}

api_addr = "http://127.0.0.1:8200"
```

```bash
sudo systemctl enable vault && sudo systemctl start vault
export VAULT_ADDR='http://127.0.0.1:8200'
vault operator init -key-shares=3 -key-threshold=2   # Save the 3 unseal keys + root token!
vault operator unseal  # Run 2x with different keys
vault login <root-token>
vault secrets enable -path=secret kv-v2
```

## 3. Load secrets into Vault

```bash
vault kv put secret/agroforma/app \
  JWT_SECRET="$(grep JWT_SECRET /opt/agroforma/backend/.env | cut -d= -f2)" \
  ENCRYPTION_KEY="$(grep ENCRYPTION_KEY /opt/agroforma/backend/.env | cut -d= -f2)" \
  SENTRY_DSN=""

vault kv put secret/agroforma/db \
  DATABASE_URL="$(grep DATABASE_URL /opt/agroforma/backend/.env | cut -d= -f2)"

vault kv put secret/agroforma/s3 \
  S3_ACCESS_KEY="" \
  S3_SECRET_KEY=""
```

## 4. AppRole auth for backend

```bash
vault auth enable approle
vault policy write agroforma-backend - <<EOF
path "secret/data/agroforma/*" {
  capabilities = ["read"]
}
EOF
vault write auth/approle/role/agroforma-backend \
  token_policies="agroforma-backend" \
  token_ttl=1h \
  token_max_ttl=24h
vault read auth/approle/role/agroforma-backend/role-id   # Save ROLE_ID
vault write -f auth/approle/role/agroforma-backend/secret-id  # Save SECRET_ID
```

## 5. Update backend to use Vault

Install `hvac` (HashiCorp Vault Python client):
```bash
cd /opt/agroforma/backend && uv add hvac
```

Add to `backend/app/config.py`:
```python
import hvac, os

def _load_vault_secrets() -> None:
    vault_addr = os.getenv("VAULT_ADDR")
    role_id = os.getenv("VAULT_ROLE_ID")
    secret_id = os.getenv("VAULT_SECRET_ID")
    if not all([vault_addr, role_id, secret_id]):
        return  # Fall back to env vars (dev mode)
    client = hvac.Client(url=vault_addr)
    client.auth.approle.login(role_id=role_id, secret_id=secret_id)
    data = client.secrets.kv.v2.read_secret_version(
        path="agroforma/app", mount_point="secret"
    )["data"]["data"]
    for key, value in data.items():
        os.environ.setdefault(key, value)

_load_vault_secrets()
```

Add to `.env`:
```
VAULT_ADDR=http://127.0.0.1:8200
VAULT_ROLE_ID=<role-id-from-step-4>
VAULT_SECRET_ID=<secret-id-from-step-4>
```

## 6. Auto-unseal on boot

```bash
# /etc/systemd/system/vault-unseal.service
[Unit]
Description=Vault Auto-Unseal
After=vault.service

[Service]
Type=oneshot
Environment=VAULT_ADDR=http://127.0.0.1:8200
ExecStart=/bin/bash -c 'vault operator unseal KEY1; vault operator unseal KEY2'
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
```

> **Security note**: Store unseal keys in separate secure locations (password manager, printed copy, etc.).
> Never store all 3 keys on the server itself.

## Rollback plan

If Vault fails, the backend falls back to `.env` automatically (see step 5 — `setdefault` never overwrites existing env vars). Keep `.env` intact during migration.
