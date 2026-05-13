# АгроФорма 2.0

SaaS-платформа для розрахунку маржинального доходу сільгосппідприємств за методологією UFMD/DAAD 2024.

## Стек

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2 (async), MySQL 8, Redis, Alembic
- **Frontend:** TypeScript, React 18, Vite, TanStack Query, Tailwind CSS, shadcn/ui
- **Інфра:** Docker Compose (dev), Hetzner + Cloudflare (prod), GitHub Actions (CI)

## Швидкий старт

### Вимоги

- Docker & Docker Compose
- Python 3.12+ з [uv](https://docs.astral.sh/uv/)
- Node.js 20+ з [pnpm](https://pnpm.io/)

### 1. Клонувати репозиторій

```bash
git clone <repo-url> agroforma
cd agroforma
```

### 2. Запустити інфраструктуру (MySQL, Redis, MailHog)

```bash
cd infra
docker compose up -d mysql redis mailhog
```

### 3. Налаштувати backend

```bash
cd backend
cp .env.example .env
# Відредагувати .env (JWT_SECRET, ENCRYPTION_KEY тощо)
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

Backend доступний на http://localhost:8000  
API docs: http://localhost:8000/docs

### 4. Налаштувати frontend

```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
```

Frontend доступний на http://localhost:5173

### 5. MailHog (тестова пошта)

http://localhost:8025

## Команди розробки

```bash
# Тести backend
cd backend && uv run pytest -v

# Тести frontend
cd frontend && pnpm test

# Linting
cd backend && uv run ruff check . && uv run mypy app
cd frontend && pnpm lint && pnpm tsc --noEmit

# Нова міграція
cd backend && uv run alembic revision --autogenerate -m "опис"
cd backend && uv run alembic upgrade head
```

## Модулі

| Модуль | Культура/Вид |
|--------|--------------|
| Crop | Рослинництво |
| Dairy | Молочна ВРХ |
| Bulls | Відгодівля бичків |
| Swine | Свинарство |
| Poultry | Птахівництво |
| Bees | Бджільництво |

## Документація

- [Специфікація проекту](docs/agroforma-spec.md)
- [Архітектурні діаграми](docs/diagrams/)

## Ліцензія

Proprietary. All rights reserved.
