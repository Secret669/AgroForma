# АгроФорма — Документація API

**Base URL:** `https://agro-forma.pp.ua`  
**OpenAPI spec:** `https://agro-forma.pp.ua/api/openapi.json`  
**Swagger UI:** `https://agro-forma.pp.ua/api/docs`  
**Version:** 2.0.0

---

## Автентифікація

Більшість ендпоінтів потребують JWT-токен у заголовку:

```
Authorization: Bearer <access_token>
```

Токени отримуються через `/auth/login` або `/auth/refresh`.

**Формати грошових значень:** рядок (string) з числовим значенням — наприклад `"12345.67"`. JavaScript-числа не використовуються через втрату точності з float.

---

## Обробка помилок

| Статус | Значення |
|--------|----------|
| 400 | Невалідні дані |
| 401 | Не авторизований |
| 403 | Немає доступу |
| 404 | Ресурс не знайдено |
| 409 | Конфлікт (напр. email вже зареєстровано) |
| 422 | Помилка валідації Pydantic |

Тіло помилки 422:
```json
{
  "detail": [
    { "loc": ["body", "email"], "msg": "value is not a valid email address", "type": "value_error" }
  ]
}
```

---

## Ліміти запитів (Rate Limiting)

Ендпоінти `/auth/register`, `/auth/login`, `/auth/password-reset` обмежені: **5 запитів / 5 хвилин** на IP-адресу (Redis Lua atomic counter).

---

## 1. Система (System)

### GET /api/v1/healthz
Перевірка стану сервісу. Авторизація не потрібна.

**Відповідь 200:**
```json
{ "status": "ok" }
```

---

## 2. Автентифікація (auth)

### POST /api/v1/auth/register
Реєстрація нового користувача. Rate limited.

**Тіло запиту:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "full_name": "Іван Петренко"
}
```

**Відповідь 201:**
```json
{ "user_id": "uuid-string" }
```

**Помилки:** 409 — email вже зареєстровано.

---

### POST /api/v1/auth/verify-email
Підтвердження email за токеном з листа.

**Тіло запиту:**
```json
{ "token": "email-verification-token" }
```

**Відповідь 200:**
```json
{ "status": "ok" }
```

---

### POST /api/v1/auth/login
Вхід в систему. Rate limited.

**Тіло запиту:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "totp_code": null
}
```
`totp_code` — необов'язковий, тільки якщо увімкнено 2FA (TOTP).

**Відповідь 200:**
```json
{
  "access_token": "eyJhbGci...",
  "refresh_token": "eyJhbGci...",
  "token_type": "bearer",
  "user_id": "uuid-string"
}
```

**Помилки:** 401 — невірний email або пароль.

---

### POST /api/v1/auth/refresh
Оновлення access-токена через refresh-токен.

**Тіло запиту:**
```json
{ "refresh_token": "eyJhbGci..." }
```

**Відповідь 200:** `LoginResponse` (ті ж поля, що й /login)

---

### POST /api/v1/auth/logout
Вихід з поточного сеансу. Потрібен `Authorization` + refresh_token.

**Тіло запиту:**
```json
{ "refresh_token": "eyJhbGci..." }
```

**Відповідь 200:**
```json
{ "status": "ok" }
```

---

### POST /api/v1/auth/logout-all
Вихід з усіх сеансів (відкликання всіх refresh-токенів).

**Авторизація:** потрібна.  
**Тіло запиту:** відсутнє.  
**Відповідь 200:** `{ "status": "ok" }`

---

### POST /api/v1/auth/password-reset
Запит на скидання пароля — надсилає лист з токеном. Rate limited.

**Тіло запиту:**
```json
{ "email": "user@example.com" }
```

**Відповідь 200:** `{ "status": "ok" }` (завжди, навіть якщо email не знайдено — з міркувань безпеки)

---

### POST /api/v1/auth/password-set
Встановлення нового пароля за токеном з листа.

**Тіло запиту:**
```json
{
  "token": "reset-token-from-email",
  "new_password": "NewSecurePass456!"
}
```

**Відповідь 200:** `{ "status": "ok" }`

---

### POST /api/v1/auth/delete-account
Ініціювання видалення облікового запису (з grace-period). Потрібна авторизація + підтвердження паролем.

**Тіло запиту:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "totp_code": null
}
```

**Відповідь 200:**
```json
{
  "status": "scheduled",
  "deletion_at": "2026-06-19T10:00:00"
}
```

---

## 3. Користувачі (users)

### GET /api/v1/users/me
Отримання даних поточного авторизованого користувача.

**Авторизація:** потрібна.

**Відповідь 200:**
```json
{
  "id": "uuid-string",
  "email": "user@example.com",
  "full_name": "Іван Петренко",
  "phone": null,
  "email_verified_at": "2026-01-01T10:00:00",
  "totp_enabled": false
}
```

---

## 4. Організації (orgs)

### GET /api/v1/orgs
Список організацій поточного користувача.

**Авторизація:** потрібна.

**Відповідь 200:** масив `OrgOut`
```json
[
  {
    "id": "uuid-string",
    "slug": "my-farm-llc",
    "name": "ТОВ Моя Ферма",
    "type": "farm",
    "region": "Полтавська область",
    "org_form": "ТОВ"
  }
]
```

---

### POST /api/v1/orgs
Створення нової організації.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "name": "ТОВ Моя Ферма",
  "type": "farm",
  "region": "Полтавська область",
  "org_form": "ТОВ"
}
```
`type` та `name` — обов'язкові. `region`, `org_form` — необов'язкові.

**Відповідь 201:** `OrgOut`

---

### GET /api/v1/orgs/{org_id}
Отримання організації за ID.

**Авторизація:** потрібна.  
**Відповідь 200:** `OrgOut`

---

### PATCH /api/v1/orgs/{org_id}
Оновлення організації (часткове).

**Авторизація:** потрібна.

**Тіло запиту** (всі поля необов'язкові):
```json
{
  "name": "Нова назва",
  "region": "Київська область",
  "org_form": "ФГ"
}
```

**Відповідь 200:** `OrgOut`

---

### DELETE /api/v1/orgs/{org_id}
Видалення організації.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

### POST /api/v1/orgs/{org_id}/invite
Запрошення учасника до організації.

**Авторизація:** потрібна (роль admin в організації).

**Тіло запиту:**
```json
{
  "email": "colleague@example.com",
  "role": "editor"
}
```
`role` — одне з: `admin`, `editor`, `viewer`, `student`, `teacher`.

**Відповідь 200:**
```json
{ "status": "ok", "token": "invitation-token" }
```
На email відправляється запрошення.

---

### POST /api/v1/orgs/invitations/accept
Прийняття запрошення до організації.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "token": "invitation-token-from-email" }
```

**Відповідь 200:** `{ "status": "ok" }`

---

### GET /api/v1/orgs/{org_id}/audit-log
Журнал дій в організації.

**Авторизація:** потрібна.

**Query-параметри:**
- `limit` (int, default: 50, max: 200)
- `offset` (int, default: 0)

**Відповідь 200:** масив об'єктів з полями `id`, `action`, `user_id`, `created_at`, `details`.

---

## 5. Форми (forms)

Форми — основний об'єкт системи. Кожна форма належить до організації і є розрахунком маржинального доходу за одним виробничим модулем.

**Модулі:** `crop` (рослинництво), `dairy` (молочна ВРХ), `bulls` (бички), `swine` (свині), `poultry` (птахівництво), `bees` (бджільництво).

**Статуси форми:** `draft`, `final`.

---

### POST /api/v1/forms
Створення нової форми.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "module": "crop",
  "name": "Пшениця 2025",
  "year": 2025,
  "org_id": "uuid-org",
  "region": "Полтавська область"
}
```
`module`, `name`, `year`, `org_id` — обов'язкові. `region` — необов'язкове.

**Відповідь 201:** об'єкт форми (вільний JSON)

---

### GET /api/v1/forms
Список форм організації.

**Авторизація:** потрібна.

**Query-параметри:**
- `org_id` (string) — **обов'язковий**
- `module` (string) — необов'язковий фільтр
- `form_status` (string) — необов'язковий фільтр

**Відповідь 200:** масив об'єктів форм

---

### GET /api/v1/forms/{form_id}
Отримання форми за ID.

**Авторизація:** потрібна.  
**Відповідь 200:** об'єкт форми (вільний JSON)

---

### PATCH /api/v1/forms/{form_id}
Оновлення метаданих форми.

**Авторизація:** потрібна.

**Тіло запиту** (всі необов'язкові):
```json
{
  "name": "Нова назва",
  "year": 2026,
  "region": "Харківська область"
}
```

**Відповідь 200:** оновлена форма

---

### DELETE /api/v1/forms/{form_id}
Видалення форми (soft delete).

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

### POST /api/v1/forms/{form_id}/finalize
Фіналізація форми (переводить в статус `final`).

**Авторизація:** потрібна.  
**Відповідь 200:** оновлений об'єкт форми

---

### POST /api/v1/forms/{form_id}/save
Збереження даних форми.

**Авторизація:** потрібна.

**Тіло запиту:** довільний JSON з даними форми (відповідно до модуля).

**Відповідь 200:** `{ "status": "ok" }` або оновлений об'єкт

---

### PATCH /api/v1/forms/{form_id}/data
Offline-sync ендпоінт — аналог `/save` але через PATCH для sync-черги.

**Авторизація:** потрібна.  
**Тіло запиту:** довільний JSON.  
**Відповідь 200:** оновлений об'єкт

---

### POST /api/v1/forms/{form_id}/reopen
Повернення форми зі статусу `final` до `draft`.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "reason": "Виправлення помилки в даних" }
```

**Відповідь 200:** оновлений об'єкт форми

---

### GET /api/v1/forms/{form_id}/export/pdf
Експорт форми у PDF.

**Авторизація:** потрібна.  
**Відповідь 200:** бінарний файл PDF (`application/pdf`)

---

### GET /api/v1/forms/{form_id}/export/xlsx
Експорт форми у Excel.

**Авторизація:** потрібна.  
**Відповідь 200:** бінарний файл XLSX

---

## 6. Калькулятор (calc)

### POST /api/v1/calc/preview
Попередній розрахунок маржинального доходу без збереження. Використовується для live-preview під час заповнення форми.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "module": "crop",
  "methodology": "ufmd-2024.1",
  "data": {
    "culture": "wheat",
    "area_ha": "100",
    "yield_per_ha": "6.5",
    "price_per_ton": "8500"
  }
}
```
`module` та `data` — обов'язкові. `methodology` — за замовчуванням `"ufmd-2024.1"`.

**Відповідь 200:** об'єкт з результатами розрахунку (revenue, gm, gm1, gm2, gm3, profit тощо)

---

## 7. Ферми (farms)

Ферми — об'єкти в рамках організації з підтримкою версіонування по роках.

### GET /api/v1/orgs/{org_id}/farms
Список ферм організації.

**Авторизація:** потрібна.  
**Відповідь 200:** масив `FarmOut`
```json
[
  {
    "id": "uuid-farm",
    "org_id": "uuid-org",
    "name": "Ферма Полтава",
    "region": "Полтавська область",
    "org_form": "ФГ",
    "created_by": "uuid-user"
  }
]
```

---

### POST /api/v1/orgs/{org_id}/farms
Створення ферми.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "name": "Ферма Полтава",
  "region": "Полтавська область",
  "org_form": "ФГ"
}
```
`name` — обов'язкове.

**Відповідь 201:** `FarmOut`

---

### GET /api/v1/farms/{farm_id}
Отримання ферми.

**Авторизація:** потрібна.  
**Відповідь 200:** `FarmOut`

---

### PATCH /api/v1/farms/{farm_id}
Оновлення ферми.

**Авторизація:** потрібна.

**Тіло запиту** (всі необов'язкові):
```json
{ "name": "Нова назва", "region": "Харківська область", "org_form": "ТОВ" }
```

**Відповідь 200:** `FarmOut`

---

### DELETE /api/v1/farms/{farm_id}
Видалення ферми.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

### GET /api/v1/farms/{farm_id}/years
Список звітних років ферми.

**Авторизація:** потрібна.  
**Відповідь 200:** масив `FarmYearOut`
```json
[
  {
    "id": "uuid-farm-year",
    "farm_id": "uuid-farm",
    "year": 2025,
    "status": "draft",
    "methodology_version": "ufmd-2024.1",
    "current_version_id": "uuid-version",
    "created_by": "uuid-user",
    "user_role": "owner"
  }
]
```

---

### POST /api/v1/farms/{farm_id}/years
Створення звітного року ферми.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "year": 2025 }
```

**Відповідь 201:** `FarmYearOut`

---

### GET /api/v1/farm-years/{farm_year_id}
Отримання звітного року.

**Авторизація:** потрібна.  
**Відповідь 200:** `FarmYearOut`

---

### DELETE /api/v1/farm-years/{farm_year_id}
Видалення звітного року.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

### POST /api/v1/farm-years/{farm_year_id}/save
Збереження даних звітного року по всіх модулях. Створює нову версію.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "general": { ... },
  "crop": { ... },
  "dairy": { ... },
  "bulls": { ... },
  "swine": { ... },
  "poultry": { ... },
  "bees": { ... },
  "comment": "Версія після виправлень"
}
```
Всі поля необов'язкові — можна зберігати частково.

**Відповідь 200:**
```json
{
  "version_id": "uuid-version",
  "version_number": 3,
  "validation_issues": { "crop": ["area_ha is required"] }
}
```

---

### GET /api/v1/farm-years/{farm_year_id}/data
Отримання поточних даних звітного року.

**Авторизація:** потрібна.  
**Відповідь 200:** вільний JSON з даними всіх модулів

---

### GET /api/v1/farm-years/{farm_year_id}/versions
Список версій звітного року.

**Авторизація:** потрібна.  
**Відповідь 200:** масив `FarmYearVersionOut`
```json
[
  {
    "id": "uuid-version",
    "farm_year_id": "uuid-farm-year",
    "version_number": 1,
    "created_by": "uuid-user",
    "comment": null,
    "validation_issues": null
  }
]
```

---

### POST /api/v1/farm-years/{farm_year_id}/finalize
Фіналізація звітного року.

**Авторизація:** потрібна.  
**Відповідь 200:** `FarmYearOut`

---

### POST /api/v1/farm-years/{farm_year_id}/reopen
Відкриття фіналізованого звітного року.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "reason": "Виправлення помилки" }
```

**Відповідь 200:** `FarmYearOut`

---

### GET /api/v1/farm-years/{farm_year_id}/specializations
Список активних спеціалізацій (модулів) звітного року.

**Авторизація:** потрібна.  
**Відповідь 200:** масив `SpecializationOut`
```json
[
  { "id": "uuid", "module": "crop", "is_active": true, "sort_order": 0 },
  { "id": "uuid", "module": "dairy", "is_active": true, "sort_order": 1 }
]
```

---

### PUT /api/v1/farm-years/{farm_year_id}/specializations
Повне оновлення списку спеціалізацій.

**Авторизація:** потрібна.

**Тіло запиту:** масив `SpecializationIn`
```json
[
  { "module": "crop", "is_active": true, "sort_order": 0 },
  { "module": "dairy", "is_active": false, "sort_order": 1 }
]
```
`module` — одне з: `crop`, `dairy`, `bulls`, `swine`, `poultry`, `bees`.

**Відповідь 200:** масив `SpecializationOut`

---

### GET /api/v1/farm-years/{farm_year_id}/margin-summary
Зведений маржинальний дохід по всіх модулях.

**Авторизація:** потрібна.

**Відповідь 200:**
```json
{
  "by_module": [
    {
      "module": "crop",
      "revenue": "1500000.00",
      "variable_costs": "800000.00",
      "gm": "700000.00",
      "gm1": "650000.00",
      "gm2": "600000.00",
      "gm3": "550000.00",
      "profit": "500000.00"
    }
  ],
  "total_revenue": "1500000.00",
  "total_gm": "700000.00",
  "total_profit": "500000.00"
}
```

---

### GET /api/v1/farm-years/{farm_year_id}/export/pdf
Експорт звітного року у PDF.

**Авторизація:** потрібна.  
**Відповідь 200:** бінарний PDF

---

### GET /api/v1/farm-years/{farm_year_id}/export/excel
Експорт звітного року у Excel.

**Авторизація:** потрібна.  
**Відповідь 200:** бінарний XLSX

---

### GET /api/v1/farms/{farm_id}/years/compare
Порівняння двох звітних років однієї ферми.

**Авторизація:** потрібна.

**Query-параметри:**
- `year_a` (int) — **обов'язковий**
- `year_b` (int) — **обов'язковий**

**Відповідь 200:**
```json
{
  "year_a": 2024,
  "year_b": 2025,
  "by_module": [
    {
      "module": "crop",
      "year_a": { "revenue": "1200000.00", "gm": "600000.00", ... },
      "year_b": { "revenue": "1500000.00", "gm": "700000.00", ... },
      "delta_gm": "100000.00",
      "delta_profit": "80000.00"
    }
  ],
  "delta_total_gm": "100000.00",
  "delta_total_profit": "80000.00"
}
```

---

## 8. Особисті форми (my-forms)

Особисті форми — для індивідуального використання без організації, з можливістю поділитися з іншими користувачами.

### GET /api/v1/exchange-rate/{code}
Проксі курсу НБУ (уникає CORS-обмежень браузера). Авторизація не потрібна.

**Параметр path:** `code` — код валюти (напр. `USD`, `EUR`)

**Відповідь 200:** JSON з курсом від НБУ

---

### GET /api/v1/my-forms
Список особистих форм поточного користувача.

**Авторизація:** потрібна.

**Відповідь 200:** масив `MyFormOut`
```json
[
  {
    "id": "uuid",
    "name": "Моя форма пшениці",
    "year": 2025,
    "status": "draft",
    "active_modules": ["crop", "dairy"],
    "updated_at": "2026-05-01T10:00:00",
    "role": "owner",
    "shared_by_name": null
  }
]
```
`role` — `"owner"` або `"viewer"`/`"editor"` якщо форма поділена з вами.

---

### POST /api/v1/my-forms
Створення особистої форми.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "name": "Моя форма 2025",
  "year": 2025,
  "modules": ["crop", "dairy"]
}
```
`name` і `year` — обов'язкові. `modules` — масив активних модулів (default: `[]`).

**Відповідь 201:** `MyFormOut`

---

### DELETE /api/v1/my-forms/{form_id}
Видалення особистої форми.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

### POST /api/v1/my-forms/{form_id}/duplicate
Дублювання форми (копія з новим ID).

**Авторизація:** потрібна.  
**Відповідь 201:** `MyFormOut` (нова форма)

---

### GET /api/v1/my-forms/{form_id}/shares
Список користувачів, яким поділено форму.

**Авторизація:** потрібна.

**Відповідь 200:** масив `ShareOut`
```json
[
  {
    "id": "uuid-share",
    "email": "colleague@example.com",
    "full_name": "Олена Коваль",
    "role": "viewer",
    "shared_at": "2026-04-15T09:00:00"
  }
]
```

---

### POST /api/v1/my-forms/{form_id}/shares
Поділитися формою з іншим користувачем.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{
  "email": "colleague@example.com",
  "role": "viewer"
}
```

**Відповідь 201:** `ShareOut`

---

### PATCH /api/v1/my-forms/{form_id}/shares/{share_id}
Зміна ролі для спільного доступу.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "role": "editor" }
```

**Відповідь 200:** `ShareOut`

---

### DELETE /api/v1/my-forms/{form_id}/shares/{share_id}
Відкликання спільного доступу.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

## 9. API-ключі (api-keys)

Для програмної інтеграції — Bearer-токен у форматі довгого рядка замість JWT.

### GET /api/v1/api-keys
Список API-ключів поточного користувача.

**Авторизація:** потрібна.

**Відповідь 200:** масив `ApiKeyOut`
```json
[
  {
    "id": "uuid",
    "name": "Мій скрипт",
    "key_prefix": "agf_sk_abc12",
    "created_at": "2026-03-01T00:00:00",
    "last_used_at": "2026-05-10T14:30:00",
    "is_active": true
  }
]
```

---

### POST /api/v1/api-keys
Створення нового API-ключа.

**Авторизація:** потрібна.

**Тіло запиту:**
```json
{ "name": "Мій скрипт" }
```

**Відповідь 201:** `CreateApiKeyResponse` — містить поле `key` з повним значенням ключа. **Зберігайте його одразу — більше не відобразиться.**
```json
{
  "id": "uuid",
  "name": "Мій скрипт",
  "key_prefix": "agf_sk_abc12",
  "created_at": "2026-05-19T10:00:00",
  "last_used_at": null,
  "is_active": true,
  "key": "agf_sk_abc123456789fullkey..."
}
```

---

### DELETE /api/v1/api-keys/{key_id}
Відкликання API-ключа.

**Авторизація:** потрібна.  
**Відповідь 204:** без тіла.

---

## 10. Адміністрування (admin)

Ендпоінти лише для адміністраторів платформи.

### GET /api/v1/admin/orgs
Список всіх організацій (адмін).

**Авторизація:** потрібна (admin role).

**Query:** `limit` (default: 50, max: 200), `offset` (default: 0)

**Відповідь 200:** масив організацій

---

### GET /api/v1/admin/users
Список всіх користувачів (адмін).

**Авторизація:** потрібна (admin role).

**Query:** `limit`, `offset`

**Відповідь 200:** масив користувачів

---

### GET /api/v1/admin/metrics
Метрики платформи.

**Авторизація:** потрібна (admin role).

**Відповідь 200:**
```json
{
  "total_users": 150,
  "total_orgs": 45,
  "total_forms": 320,
  "mau": 80,
  "dau": 15
}
```

---

### POST /api/v1/admin/impersonate/{user_id}
Імітація входу під іншим користувачем (для підтримки).

**Авторизація:** потрібна (admin role).

**Відповідь 200:** об'єкт з `access_token` для цього користувача

---

### GET /api/v1/admin/audit-log
Платформовий журнал всіх дій (admin).

**Авторизація:** потрібна (admin role).

**Query:** `limit`, `offset`

**Відповідь 200:** масив записів аудиту

---

## Схеми даних (Schemas Summary)

| Схема | Опис |
|-------|------|
| `RegisterRequest` | email, password, full_name |
| `LoginRequest` | email, password, totp_code? |
| `LoginResponse` | access_token, refresh_token, token_type, user_id |
| `RefreshRequest` | refresh_token |
| `UserOut` | id, email, full_name, phone?, email_verified_at?, totp_enabled |
| `OrgCreate` | name*, type*, region?, org_form? |
| `OrgOut` | id, slug, name, type, region?, org_form? |
| `OrgUpdate` | name?, region?, org_form? |
| `InviteRequest` | email*, role* (admin/editor/viewer/student/teacher) |
| `FormCreate` | module*, name*, year*, org_id*, region? |
| `FormUpdate` | name?, year?, region? |
| `FarmCreate` | name*, region?, org_form? |
| `FarmOut` | id, org_id, name, region?, org_form?, created_by |
| `FarmUpdate` | name?, region?, org_form? |
| `FarmYearCreate` | year* |
| `FarmYearOut` | id, farm_id, year, status, methodology_version, current_version_id?, created_by, user_role |
| `FarmYearSaveIn` | general?, crop?, dairy?, bulls?, swine?, poultry?, bees?, comment? |
| `FarmYearSaveOut` | version_id, version_number, validation_issues |
| `FarmYearVersionOut` | id, farm_year_id, version_number, created_by, comment?, validation_issues? |
| `SpecializationIn` | module* (crop/dairy/bulls/swine/poultry/bees), is_active?, sort_order? |
| `SpecializationOut` | id, module, is_active, sort_order |
| `MarginSummaryOut` | by_module[], total_revenue, total_gm, total_profit |
| `ModuleMarginOut` | module, revenue, variable_costs, gm, gm1, gm2, gm3, profit |
| `MyFormCreate` | name*, year*, modules? |
| `MyFormOut` | id, name, year, status, active_modules[], updated_at, role, shared_by_name? |
| `ShareCreate` | email*, role* |
| `ShareOut` | id, email, full_name, role, shared_at |
| `ShareUpdate` | role* |
| `PreviewRequest` | module*, methodology?, data* |
| `CreateApiKeyRequest` | name* |
| `ApiKeyOut` | id, name, key_prefix, created_at, last_used_at?, is_active |
| `CreateApiKeyResponse` | ...ApiKeyOut + key (повний ключ, показується одноразово) |
| `YearCompareOut` | year_a, year_b, by_module[], delta_total_gm, delta_total_profit |

`*` — обов'язкове поле. `?` — може бути null.

---

## Приклад: Повний workflow

```bash
# 1. Реєстрація
curl -X POST https://agro-forma.pp.ua/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"farm@example.com","password":"Pass123!","full_name":"Іван"}'

# 2. Логін
TOKEN=$(curl -s -X POST https://agro-forma.pp.ua/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"farm@example.com","password":"Pass123!"}' \
  | jq -r .access_token)

# 3. Створення організації
ORG_ID=$(curl -s -X POST https://agro-forma.pp.ua/api/v1/orgs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Моя ферма","type":"farm"}' \
  | jq -r .id)

# 4. Створення форми
FORM_ID=$(curl -s -X POST https://agro-forma.pp.ua/api/v1/forms \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"module\":\"crop\",\"name\":\"Пшениця 2025\",\"year\":2025,\"org_id\":\"$ORG_ID\"}" \
  | jq -r .id)

# 5. Live-preview розрахунку
curl -X POST https://agro-forma.pp.ua/api/v1/calc/preview \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"module":"crop","data":{"area_ha":"100","yield_per_ha":"6.5","price_per_ton":"8500"}}'
```
