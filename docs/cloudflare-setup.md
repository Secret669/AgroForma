# Cloudflare DNS + WAF Setup (I-15)

## 1. Додати домен у Cloudflare

1. Зареєструватися на cloudflare.com → Add a Site → `agroforma.io`
2. Вибрати Free Plan
3. Cloudflare покаже 2 nameserver-и (наприклад, `ada.ns.cloudflare.com`, `bob.ns.cloudflare.com`)
4. Зайти в реєстратора домену (де куплено agroforma.io) → змінити NS на cloudflare-івські
5. Зачекати 5–30 хв на propagation

## 2. DNS Records

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| A | `@` | `158.101.193.234` | ✅ Proxied |
| A | `www` | `158.101.193.234` | ✅ Proxied |
| A | `docs` | `158.101.193.234` | ✅ Proxied |
| CNAME | `api` | `agroforma.io` | ✅ Proxied |

Після propagation: `dig agroforma.io @1.1.1.1` має повертати Cloudflare IP (не 158.101.193.234 — це нормально, Cloudflare проксіює).

## 3. SSL/TLS

- SSL/TLS → Mode: **Full (strict)**
- Edge Certificates → **Always Use HTTPS**: ON
- Edge Certificates → **Automatic HTTPS Rewrites**: ON
- Minimum TLS Version: **TLS 1.2**

> З Cloudflare Proxy TLS-сертифікат видається автоматично — certbot не потрібен.
> Але для зв'язку Cloudflare → сервер потрібен сертифікат. Є два варіанти:
> - **Варіант A (простіший):** SSL mode = Full (не strict), без certbot на сервері
> - **Варіант B (кращий):** запустити `infra/certbot-setup.sh` для Let's Encrypt,
>   потім встановити SSL mode = Full (strict)

## 4. WAF Rules

Security → WAF → Custom Rules → Create Rule:

**Rule 1 — блокувати сканери**
```
(http.user_agent contains "sqlmap") or
(http.user_agent contains "nikto") or
(http.user_agent contains "nmap") or
(http.request.uri.path contains "../")
→ Action: Block
```

**Rule 2 — rate limit API**
```
(http.request.uri.path matches "^/api/") and
(not ip.src in {158.101.193.234})
→ Action: Rate Limit (100 req/min per IP)
```

**Rule 3 — захист auth endpoints**
```
(http.request.uri.path matches "^/api/v1/auth/login") or
(http.request.uri.path matches "^/api/v1/auth/register")
→ Action: Rate Limit (10 req/min per IP)
```

## 5. Security Settings

- Security → Settings:
  - Security Level: **Medium**
  - Bot Fight Mode: **ON**
  - Browser Integrity Check: **ON**
- Security → DDoS: **High Sensitivity**

## 6. Performance

- Speed → Optimization:
  - Auto Minify: HTML ✅, CSS ✅, JS ✅
  - Brotli: ON
- Caching → Configuration:
  - Caching Level: **Standard**
  - Browser Cache TTL: **4 hours**

## 7. Після налаштування Cloudflare

Оновити `/opt/agroforma/backend/.env`:
```
BASE_URL=https://agroforma.io
ALLOWED_ORIGINS=https://agroforma.io,https://www.agroforma.io
```

Перезапустити бекенд:
```bash
sudo systemctl restart agroforma-backend
```

Перевірити:
```bash
curl -I https://agroforma.io/api/v1/healthz
# Має бути: HTTP/2 200, CF-Ray header присутній
```
