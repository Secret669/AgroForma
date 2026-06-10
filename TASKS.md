# АгроФорма — TASKS.md

> Чеклист виконання. Відмічай `[x]` одразу після завершення задачі.
> Формат коміту: `[TASK-XX] коротка суть`

---

## Sprint 1 — Фундамент (✅ Завершено)

- [x] B-01 SQLAlchemy моделі: users, organizations, memberships
- [x] B-02 Auth endpoints: register, verify-email, login, refresh, logout
- [x] B-03 JWT + http-only cookie flow
- [x] B-04 TOTP 2FA (enable/confirm/disable)
- [x] B-05 Password reset (forgot + set)
- [x] B-06 HIBP password check (SEC-04)
- [x] B-07 Redis rate-limit + lockout (SEC-05)
- [x] B-08 AuditLog + ConsentLog моделі та AuditWriter
- [x] F-01 LoginPage, RegisterPage
- [x] F-02 ForgotPasswordPage, ResetPasswordPage
- [x] F-03 EmailVerificationPage
- [x] F-04 RequireAuth wrapper
- [x] F-05 useAuth hook

---

## Sprint 2 — Організації і ролі (✅ Завершено)

- [x] B-09 Orgs CRUD endpoints
- [x] B-10 Invitations flow (email-посилання)
- [x] B-11 Members management (roles, remove)
- [x] B-12 Org settings (name, region, org_form)
- [x] B-13 AuditLog API endpoint
- [x] F-06 CreateOrgPage, OrgSettingsPage
- [x] F-07 MembersPage + InviteModal
- [x] F-08 AuditLogPage
- [x] F-09 AcceptInvitationPage
- [x] F-10 Dashboard (список організацій)

---

## Sprint 3 — Господарства, річні звіти, перехресна валідація (🔜 Поточний)

> **Ключова зміна архітектури:** замість `forms` (один модуль = одна форма)
> вводимо `farms → farm_years → farm_year_versions` з workspace-вкладками.
> Детальна специфікація — розділ 9 і 14.5 `docs/agroforma-spec.md`.

### Backend — Господарства (farms)

- [x] B-42 Alembic: нові таблиці `farms`, `farm_years`, `farm_year_versions`
  - Файли: `backend/alembic/versions/`, `backend/app/models/farm.py`
  - DoD: `alembic upgrade head` без помилок; моделі мають усі поля з розділу 9.2
- [x] B-43 Alembic: таблиці `farm_year_general`, `farm_year_specializations`
  - Файли: `backend/app/models/farm_year_general.py`
  - DoD: міграція пройшла; UNIQUE (farm_year_id, module) присутній
- [x] B-44 Alembic: галузеві таблиці `farm_year_crop_data`, `farm_year_dairy_data`, `farm_year_bulls_data`, `farm_year_swine_data`, `farm_year_poultry_data`, `farm_year_bees_data`
  - DoD: всі таблиці створені; `bees_quality` залишається без змін (FK → farm_year_bees_data)
- [x] B-45 FarmService: CRUD для `farms` з RLS-фільтром по org_id
  - Файли: `backend/app/services/farm_service.py`
  - DoD: unit-тести покривають list/create/get/update/delete; фільтр по org_id перевірений
- [x] B-46 FarmYearService: CRUD для `farm_years` + версіонування
  - DoD: кожен save → нова farm_year_version; current_version_id оновлюється атомарно
- [x] B-47 FarmYearService: збереження всіх вкладок одним запитом (POST /save)
- [x] B-48 FarmYearService: finalize / reopen з audit_log
- [x] B-49 SpecializationService: PUT /specializations (масовий апдейт активних вкладок)
- [x] B-50 CrossModuleValidator — 9 правил
  - Файли: `backend/app/services/cross_module_validator.py`
  - DoD: unit-тест для кожного правила (9 тестів) + 2 інтеграційних (warning + error сценарій)
- [x] B-51 MarginSummaryService: GET /margin-summary агрегує МД по всіх галузях
  - DoD: повертає МД по кожній активній галузі + total; відповідає схемі з розділу 13.3

### Backend — API endpoints

- [x] B-52 Router: GET/POST `/api/v1/orgs/{org_id}/farms`
- [x] B-53 Router: GET/PATCH/DELETE `/api/v1/farms/{farm_id}`
- [x] B-54 Router: GET/POST `/api/v1/farms/{farm_id}/years`
- [x] B-55 Router: GET/DELETE `/api/v1/farm-years/{farm_year_id}`
- [x] B-56 Router: POST `/api/v1/farm-years/{farm_year_id}/save`
- [x] B-57 Router: GET `/api/v1/farm-years/{farm_year_id}/versions`
- [x] B-58 Router: POST `/api/v1/farm-years/{farm_year_id}/finalize` + `/reopen`
- [x] B-59 Router: PUT `/api/v1/farm-years/{farm_year_id}/specializations`
- [x] B-60 Router: GET `/api/v1/farm-years/{farm_year_id}/margin-summary`
- [x] B-61 Pydantic-схеми для всіх нових ендпоінтів
  - Файли: `backend/app/schemas/farm.py`, `backend/app/schemas/farm_year.py`
  - DoD: strict-mode, Decimal для грошей, відсутність `Any`
- [x] B-62 Інтеграційні тести: 200/401/403 для B-52..B-60
  - Залежить від: B-52..B-60
  - DoD: ≥ 1 тест на 200, 401, 403 для кожного ендпоінту; ізоляція між організаціями
- [x] B-63 Розрахунковий двигун: адаптація CalcService для farm_year_*_data
  - DoD: `calc_crop(farm_year_crop_data)` повертає той самий результат, що й старий `calc_crop(crop_data)`
- [x] B-64 Export PDF/Excel: адаптація для нової моделі (один документ = весь farm_year)
  - DoD: PDF містить всі активні галузі; Excel — окремий лист на кожну галузь

### Design tasks (потрібен Claude Design)

- [ ] DESIGN-06 Workspace — загальна layout вкладок
  - Промпт: `docs/DESIGN-PROMPTS.md#DESIGN-06`
  - Результат: `design/workspace-layout.svg` або `.png`
- [ ] DESIGN-07 Вкладка «Загальна інформація» (farm_year_general)
  - Промпт: `docs/DESIGN-PROMPTS.md#DESIGN-07`
  - Результат: `design/tab-general-info.svg`
- [ ] DESIGN-08 Вкладка «Маржинальний дохід» (підсумок по галузях)
  - Промпт: `docs/DESIGN-PROMPTS.md#DESIGN-08`
  - Результат: `design/tab-margin-income.svg`

### Frontend — Workspace

- [x] F-26 FarmService API-клієнт (farms CRUD)
  - Файли: `frontend/src/farms/api.ts`
  - Залежить від: B-52..B-53
- [x] F-27 FarmYearService API-клієнт (farm_years CRUD + save + finalize)
  - Файли: `frontend/src/farm-years/api.ts`
  - Залежить від: B-54..B-60
- [x] F-28 FarmsListPage — список господарств організації з accordion по роках
  - Файли: `frontend/src/farms/pages/FarmsListPage.tsx`
  - Залежить від: DESIGN-06, F-26
- [x] F-29 CreateFarmModal + CreateFarmYearModal
  - Залежить від: F-28
- [x] F-30 WorkspacePage — головний layout з вкладками
  - Файли: `frontend/src/farm-years/pages/WorkspacePage.tsx`
  - Залежить від: DESIGN-06, F-27
  - DoD: вкладки динамічно показуються/ховаються через Zustand store; URL = `/farms/:farmId/years/:yearId`
- [x] F-31 Zustand store для cross-tab стану (`useFarmYearStore`)
  - Файли: `frontend/src/farm-years/store.ts`
  - DoD: зміна спеціалізацій у «Загальній інформації» → миттєво оновлює список вкладок без перезавантаження
- [x] F-32 `useAutosave` hook — дебаунс 1 с, retry при помилці, індикатор стану
  - Файли: `frontend/src/farm-years/useAutosave.ts`
  - DoD: не надсилає запит при відсутності змін; відображає validation_issues з відповіді
- [x] F-33 Tab: GeneralInfoTab (farm_year_general + specialization checkboxes)
  - Залежить від: DESIGN-07, F-31
- [x] F-34 Tab: MarginIncomeTab (read-only агрегат, каскад МД)
  - Залежить від: DESIGN-08, F-27

### Tests

- [x] T-02 E2E: створення господарства → додавання року → заповнення вкладки → збереження → finalize
  - Файли: `frontend/tests/e2e/farm-year-flow.spec.ts`
  - Залежить від: F-28..F-34
- [x] T-03 Unit: CrossModuleValidator — всі 9 правил
  - Файли: `backend/tests/unit/test_cross_module_validator.py`
  - Залежить від: B-50
- [x] T-04 Integration: ізоляція між організаціями (farm з org-A недоступна для org-B)
  - Файли: `backend/tests/integration/test_farm_endpoints.py`
  - Залежить від: B-62

---

## Sprint 4 — Галузеві вкладки (рослинництво, тваринництво)

> Залежить від: Sprint 3 (F-30..F-33 мають бути ✅)

- [x] F-35 Tab: CropTab (рослинництво) — перенесення з поточної FormPage
  - DoD: всі поля, тултіпи, Zod-валідація; зберігає через `useAutosave`
- [x] F-36 Tab: DairyTab (молочна ВРХ)
- [x] F-37 Tab: BullsTab (бички)
- [x] F-38 Tab: SwineTab (свині)
- [x] F-39 Tab: PoultryTab (птахівництво)
- [x] F-40 Tab: BeesTab (бджільництво)
- [x] F-41 CrossModule warning-банер на вкладках (якщо validation_issues з сервера)
- [x] F-42 Demo data fill — заповнення демо-даними по всіх активних вкладках

---

## Sprint 5 — Навігація і UX

- [x] F-43 Оновлення сайдбару: accordion «Господарства» замість плиток модулів
  - Файли: `frontend/src/layouts/AppLayout.tsx`
  - Залежить від: F-28
- [x] F-44 Оновлення DashboardPage: перехід до FarmsListPage (кнопки модулів → список ферм)
- [x] F-45 Breadcrumbs: Організація → Ферма → Рік
- [x] F-46 Оновлення router.tsx: нові маршрути `/orgs/:orgId/farms`, `/farms/:farmId/years/:yearId`
- [x] F-47 EmptyState для FarmsListPage (немає господарств → CTA «Додати перше господарство»)
- [x] F-48 WelcomeTour оновлення: показує новий sidebar і workspace

---

## Sprint 6 — Маржинальний дохід і Аналітика

- [x] F-49 MarginIncomeTab: каскад МД I → МД II → МД III → Підприємницький дохід → Прибуток
  - Залежить від: B-60, DESIGN-08
- [x] F-50 AnalysisTab: порівняння з попереднім роком, динаміка по роках
- [x] B-65 Backend: endpoint порівняння двох farm_years (year-over-year delta)
- [x] D-01 Оновлення ER-діаграми: `docs/diagrams/02_data_model.svg`
  - DoD: відображає нову ієрархію organizations→farms→farm_years→versions

---

## Sprint 7 — PDF/Excel експорт нового формату

- [x] B-66 PDF-генератор: один документ охоплює всі активні галузі farm_year
  - DoD: PDF включає розділи по кожній активній вкладці + підсумковий каскад МД
- [x] B-67 Excel-генератор: окремий лист на кожну галузь + лист «Зведений МД»
- [x] F-51 AnalysisTab: кнопки «Завантажити PDF» і «Завантажити Excel»
- [x] T-05 Integration: перевірка, що PDF/Excel містять дані усіх активних галузей

---

## Sprint 8 — Тести і стабілізація

- [x] T-06 E2E: повний flow farm_year (create → fill all tabs → finalize → export PDF)
- [x] T-07 E2E: CrossModuleValidator попередження (перевищення площі → warning на вкладці)
- [x] T-08 Backend regression: UFMD-2024 приклади з методички для нових моделей
  - Залежить від: B-63
- [x] SEC-01 Security audit оновлених ендпоінтів (farms/farm-years)

---

## Backlog / Phase 2

- [ ] B-68 Бенчмарки (агрегати, N≥15) — Phase 2
- [ ] B-69 Telegram-бот інтеграція — Phase 2
- [ ] F-52 Мобільний нативний клієнт — Phase 3
- [ ] F-53 AI-помічник (аналіз даних, рекомендації) — Phase 3
- [x] I-14 certbot Let's Encrypt (скрипт готовий: `infra/certbot-setup.sh`)
- [ ] I-15 Cloudflare DNS + WAF
- [ ] I-26 HashiCorp Vault (Phase 2)
- [ ] FINAL-09 Залучити перших користувачів
