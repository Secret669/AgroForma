#!/usr/bin/env python3
"""АгроФорма — Telegram AI Agent (Groq / Llama 4 Scout)"""

import copy
import json
import logging
import os
import re
from typing import Any, Callable, Awaitable

import httpx
from dotenv import load_dotenv
from groq import AsyncGroq
from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import Application, CommandHandler, MessageHandler, filters, ContextTypes

load_dotenv()

logging.basicConfig(format="%(asctime)s [%(levelname)s] %(name)s: %(message)s", level=logging.INFO)
logger = logging.getLogger(__name__)

BOT_TOKEN = os.environ["BOT_TOKEN"]
CHAT_ID   = int(os.environ["ALLOWED_CHAT_ID"])
GROQ_KEY  = os.environ["GROQ_API_KEY"]
AGRO_KEY  = os.environ["AGROFORMA_API_KEY"]
AGRO_BASE = os.environ.get("AGROFORMA_BASE_URL", "https://agro-forma.pp.ua/api/v1")
MODEL     = "meta-llama/llama-4-scout-17b-16e-instruct"

groq_client = AsyncGroq(api_key=GROQ_KEY)
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)

# ── HTTP ──────────────────────────────────────────────────────────────────────

async def agro(method: str, path: str, body=None) -> Any:
    headers = {"Authorization": f"Bearer {AGRO_KEY}"}
    async with httpx.AsyncClient(timeout=30) as c:
        url = f"{AGRO_BASE}{path}"
        fn = {"GET": c.get, "POST": c.post, "PATCH": c.patch,
              "PUT": c.put, "DELETE": c.delete}[method]
        r = await fn(url, headers=headers, **({"json": body} if body is not None else {}))
    if r.status_code >= 400:
        return {"error": r.status_code, "detail": r.text[:500]}
    if r.status_code == 204:
        return {"ok": True}
    try:
        return r.json()
    except Exception:
        return {"raw": r.text[:500]}

def j(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, default=str)

def err(msg: str) -> str:
    return j({"error": msg})

# ── Helpers ───────────────────────────────────────────────────────────────────

ID_FIELDS = {"farm_year_id", "farm_id", "org_id"}

def _coerce(args: dict) -> dict:
    out = {}
    for k, v in args.items():
        if isinstance(v, str) and k not in ID_FIELDS:
            try:
                out[k] = int(v) if v.lstrip("-").isdigit() else float(v)
            except (ValueError, TypeError):
                out[k] = v
        else:
            out[k] = v
    return out

def _n(args: dict, key: str, default=0.0) -> float:
    v = args.get(key, default)
    try:
        return float(v) if v is not None else float(default)
    except (TypeError, ValueError):
        return float(default)

def _s(v) -> str:
    try:
        f = float(v)
        return str(int(f)) if f == int(f) else str(f)
    except (TypeError, ValueError):
        return str(v) if v is not None else ""

def _validate_uuid(field: str, val: Any) -> str | None:
    if not isinstance(val, str) or not UUID_RE.match(val):
        return err(
            f"'{val}' — невірний {field}. "
            f"ID — UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx). "
            f"Виклич list_orgs → list_farms → list_farm_years щоб отримати справжній ID."
        )
    return None

def _relax_types(tools: list) -> list:
    relaxed = copy.deepcopy(tools)
    for tool in relaxed:
        props = tool.get("function", {}).get("parameters", {}).get("properties", {})
        for v in props.values():
            if v.get("type") in ("number", "integer"):
                v.pop("type", None)
    return relaxed

# Defaults for all optional crop parameters (used when model omits them)
# Keys: yield_ha, price, seed, zzr, mech, dry, other, fn, fp, pn, pp, kn, kp
_CROP_DEF: list[tuple[str, dict]] = [
    ("пшениц",   dict(yield_ha=50,  price=800,  seed=1200, zzr=1500, mech=2000, dry=300, other=500, fn=3.0, fp=28, pn=1.5, pp=40, kn=1.0, kp=22)),
    ("ячмін",    dict(yield_ha=45,  price=720,  seed=900,  zzr=1200, mech=1800, dry=200, other=400, fn=2.5, fp=28, pn=1.5, pp=40, kn=1.0, kp=22)),
    ("жито",     dict(yield_ha=35,  price=650,  seed=1100, zzr=1000, mech=1800, dry=200, other=400, fn=2.5, fp=28, pn=1.5, pp=40, kn=1.0, kp=22)),
    ("тритикал", dict(yield_ha=45,  price=680,  seed=1000, zzr=1100, mech=1800, dry=200, other=400, fn=2.5, fp=28, pn=1.5, pp=40, kn=1.0, kp=22)),
    ("овес",     dict(yield_ha=35,  price=650,  seed=900,  zzr=1000, mech=1800, dry=150, other=400, fn=2.0, fp=28, pn=1.2, pp=40, kn=1.0, kp=22)),
    ("горох",    dict(yield_ha=25,  price=1000, seed=2500, zzr=800,  mech=1800, dry=100, other=400, fn=1.0, fp=28, pn=2.5, pp=40, kn=2.5, kp=22)),
    ("соняшник", dict(yield_ha=30,  price=2200, seed=800,  zzr=1200, mech=2200, dry=0,   other=600, fn=2.5, fp=28, pn=2.5, pp=40, kn=4.5, kp=22)),
    ("кукурудз", dict(yield_ha=80,  price=800,  seed=2000, zzr=1500, mech=2500, dry=500, other=600, fn=3.0, fp=28, pn=1.5, pp=40, kn=2.5, kp=22)),
    ("ріпак",    dict(yield_ha=25,  price=2000, seed=1500, zzr=2000, mech=2200, dry=200, other=500, fn=4.0, fp=28, pn=2.0, pp=40, kn=3.0, kp=22)),
    ("соя",      dict(yield_ha=22,  price=1600, seed=3000, zzr=1200, mech=2000, dry=100, other=500, fn=0.5, fp=28, pn=2.5, pp=40, kn=2.5, kp=22)),
    ("льон",     dict(yield_ha=15,  price=2500, seed=1200, zzr=1500, mech=2000, dry=0,   other=500, fn=2.0, fp=28, pn=2.0, pp=40, kn=2.0, kp=22)),
    ("цукровий буряк", dict(yield_ha=450, price=70, seed=5000, zzr=3000, mech=4000, dry=0, other=1000, fn=3.5, fp=28, pn=2.0, pp=40, kn=3.0, kp=22)),
    ("картопл",  dict(yield_ha=200, price=300, seed=15000, zzr=2500, mech=5000, dry=0,   other=2000, fn=3.0, fp=28, pn=2.5, pp=40, kn=4.0, kp=22)),
]
_CROP_DEF_FALLBACK = dict(yield_ha=45, price=800, seed=1200, zzr=1200, mech=2000, dry=200, other=500, fn=2.5, fp=28, pn=1.5, pp=40, kn=1.5, kp=22)

def _crop_defaults(crop_name: str) -> dict:
    cn = crop_name.lower()
    for key, vals in _CROP_DEF:
        if key in cn:
            return vals
    return _CROP_DEF_FALLBACK

# ═══════════════════════════════════════════════════════════════════════════════
# TOOLS
# ═══════════════════════════════════════════════════════════════════════════════

TOOLS = [
    {"type":"function","function":{
        "name":"list_orgs",
        "description":"Список організацій. ЗАВЖДИ викликай першим.",
        "parameters":{"type":"object","properties":{},"required":[]},
    }},
    {"type":"function","function":{
        "name":"list_farms",
        "description":"Список господарств. Потребує org_id з list_orgs.",
        "parameters":{"type":"object","properties":{"org_id":{"type":"string"}},"required":["org_id"]},
    }},
    {"type":"function","function":{
        "name":"create_farm",
        "description":"Створити нове господарство.",
        "parameters":{"type":"object","properties":{
            "org_id":{"type":"string"},"name":{"type":"string"},"region":{"type":"string"},
        },"required":["org_id","name"]},
    }},
    {"type":"function","function":{
        "name":"list_farm_years",
        "description":"Список річних форм. Потребує farm_id з list_farms.",
        "parameters":{"type":"object","properties":{"farm_id":{"type":"string"}},"required":["farm_id"]},
    }},
    {"type":"function","function":{
        "name":"create_farm_year",
        "description":"Створити річну форму.",
        "parameters":{"type":"object","properties":{
            "farm_id":{"type":"string"},"year":{"type":"string","description":"Рік, напр. 2025"},
        },"required":["farm_id","year"]},
    }},
    {"type":"function","function":{
        "name":"get_farm_year_data",
        "description":"Отримати всі дані форми.",
        "parameters":{"type":"object","properties":{"farm_year_id":{"type":"string"}},"required":["farm_year_id"]},
    }},
    {"type":"function","function":{
        "name":"get_margin_summary",
        "description":"Підсумок маржинального доходу.",
        "parameters":{"type":"object","properties":{"farm_year_id":{"type":"string"}},"required":["farm_year_id"]},
    }},
    {"type":"function","function":{
        "name":"get_validation_issues",
        "description":"Помилки валідації форми.",
        "parameters":{"type":"object","properties":{"farm_year_id":{"type":"string"}},"required":["farm_year_id"]},
    }},
    {"type":"function","function":{
        "name":"compare_years",
        "description":"Порівняти МД двох років.",
        "parameters":{"type":"object","properties":{
            "farm_id":{"type":"string"},"year_a":{"type":"string"},"year_b":{"type":"string"},
        },"required":["farm_id","year_a","year_b"]},
    }},
    {"type":"function","function":{
        "name":"get_specializations",
        "description":"Активні галузі форми.",
        "parameters":{"type":"object","properties":{"farm_year_id":{"type":"string"}},"required":["farm_year_id"]},
    }},
    {"type":"function","function":{
        "name":"set_specializations",
        "description":"Встановити активні галузі: crop, dairy, bulls, swine, poultry, bees.",
        "parameters":{"type":"object","properties":{
            "farm_year_id":{"type":"string"},
            "modules":{"type":"string","description":"Через кому: crop,dairy,bulls,swine,poultry,bees"},
        },"required":["farm_year_id","modules"]},
    }},

    # ── General
    {"type":"function","function":{
        "name":"save_general_data",
        "description":"Зберегти загальну інформацію. Якщо є тваринництво — вкажи поголів'я (cows/bulls/sows/birds) — це потрібно для розрахунків.",
        "parameters":{"type":"object","properties":{
            "farm_year_id":       {"type":"string"},
            "total_land_ha":      {"description":"Загальна площа га"},
            "arable_land_ha":     {"description":"Рілля га"},
            "pasture_ha":         {"description":"Пасовища га"},
            "employees_full_time":{"description":"Постійні працівники"},
            "employees_seasonal": {"description":"Сезонні працівники"},
            "hromada":            {"type":"string"},
            "notes":              {"type":"string"},
            "cows":               {"description":"Поголів'я корів (для dairy модуля)"},
            "bulls":              {"description":"Поголів'я бичків (для bulls модуля)"},
            "sows":               {"description":"Поголів'я свиноматок (для swine модуля)"},
            "birds":              {"description":"Поголів'я птиці (для poultry модуля)"},
        },"required":["farm_year_id"]},
    }},

    # ── Crop
    {"type":"function","function":{
        "name":"save_crop_data",
        "description":(
            "Зберегти дані рослинництва. "
            "price_cwt — грн/ц (центнер=100кг). Пшениця ~700-900 грн/ц, соняшник ~2000-2500 грн/ц. "
            "fert_n_norm — кг N на ц врожаю (для пшениці ~3.0). fert_n_price — грн/кг азоту (~28)."
        ),
        "parameters":{"type":"object","properties":{
            "farm_year_id": {"type":"string"},
            "crop_name":    {"type":"string","description":"Назва культури, напр. 'Пшениця озима'"},
            "area_ha":      {"description":"Площа га"},
            "yield_cwt_ha": {"description":"Урожайність ц/га"},
            "price_cwt":    {"description":"Ціна грн/ц (центнер). Пшениця ~700-900"},
            "subsidy_ha":   {"description":"Субсидії грн/га"},
            "seed_ha":      {"description":"Насіння грн/га"},
            "zzr_ha":       {"description":"ЗЗР (пестициди) грн/га"},
            "mech_ha":      {"description":"Техніка і послуги грн/га"},
            "dry_ha":       {"description":"Сушіння/зберігання грн/га"},
            "other_ha":     {"description":"Інші витрати грн/га"},
            "fert_n_norm":  {"description":"Норма N кг/ц (для пшениці ~3.0)"},
            "fert_n_price": {"description":"Ціна азоту грн/кг (~25-30)"},
            "fert_p_norm":  {"description":"Норма P кг/ц (для пшениці ~1.5)"},
            "fert_p_price": {"description":"Ціна фосфору грн/кг (~35-45)"},
            "fert_k_norm":  {"description":"Норма K кг/ц (для пшениці ~1.0)"},
            "fert_k_price": {"description":"Ціна калію грн/кг (~18-25)"},
        },"required":["farm_year_id","crop_name","area_ha","yield_cwt_ha","price_cwt"]},
    }},

    # ── Dairy
    {"type":"function","function":{
        "name":"save_dairy_data",
        "description":"Зберегти дані молочного скотарства. Кількість корів береться з save_general_data (поле cows).",
        "parameters":{"type":"object","properties":{
            "farm_year_id":  {"type":"string"},
            "milk_yield_yr": {"description":"Надій кг/корову/рік (типово 6000-9000)"},
            "milk_price_kg": {"description":"Ціна молока грн/кг (типово 12-18)"},
            "fat_pct":       {"description":"Жирність молока % (типово 4.1)"},
            "calf_price":    {"description":"Ціна теляти грн/гол (типово 8000-15000)"},
            "cull_price":    {"description":"Ціна вибракуваної корови грн (типово 20000-40000)"},
            "feed_cost":     {"description":"Вартість куплених кормів грн/рік (на все стадо)"},
            "vet_cost":      {"description":"Ветеринарія грн/корову (типово 3000-5000)"},
            "insem_cost":    {"description":"Осіменіння грн/корову (типово 1200-1800)"},
            "other_cost":    {"description":"Інші витрати грн/корову (типово 5000-10000)"},
        },"required":["farm_year_id","milk_yield_yr","milk_price_kg"]},
    }},

    # ── Bulls
    {"type":"function","function":{
        "name":"save_bulls_data",
        "description":"Зберегти дані відгодівлі бичків. Кількість бичків береться з save_general_data (поле bulls).",
        "parameters":{"type":"object","properties":{
            "farm_year_id": {"type":"string"},
            "weight_start": {"description":"Початкова жива маса кг (типово 60-100)"},
            "weight_end":   {"description":"Кінцева жива маса кг (типово 450-600)"},
            "beef_price":   {"description":"Ціна яловичини грн/кг живої маси (типово 70-100)"},
            "calf_cost":    {"description":"Закупівля теляти грн/гол (типово 8000-15000)"},
            "vet_cost":     {"description":"Ветеринарія грн/гол (типово 1500-2500)"},
            "feed_cost":    {"description":"Корми грн/рік (на все поголів'я)"},
            "other_cost":   {"description":"Інші витрати грн/гол (типово 2000-4000)"},
        },"required":["farm_year_id","weight_start","weight_end","beef_price"]},
    }},

    # ── Swine
    {"type":"function","function":{
        "name":"save_swine_data",
        "description":"Зберегти дані свинарства. Кількість свиноматок береться з save_general_data (поле sows).",
        "parameters":{"type":"object","properties":{
            "farm_year_id": {"type":"string"},
            "weight_start": {"description":"Жива маса при постановці кг (типово 20-30)"},
            "weight_end":   {"description":"Кінцева жива маса кг (типово 100-120)"},
            "pork_price":   {"description":"Ціна свинини грн/кг живої маси (типово 60-85)"},
            "piglet_cost":  {"description":"Закупівля поросяти грн/гол (типово 2000-5000)"},
            "vet_cost":     {"description":"Ветеринарія грн/свиноматку (типово 1500-3000)"},
            "days_fat":     {"description":"Днів відгодівлі (типово 150-180)"},
            "feed_cost":    {"description":"Корми грн/рік (на все поголів'я)"},
            "other_cost":   {"description":"Інші витрати грн/свиноматку"},
        },"required":["farm_year_id","weight_end","pork_price"]},
    }},

    # ── Poultry
    {"type":"function","function":{
        "name":"save_poultry_data",
        "description":"Зберегти дані птахівництва. Кількість птиці береться з save_general_data (поле birds).",
        "parameters":{"type":"object","properties":{
            "farm_year_id": {"type":"string"},
            "weight_end":   {"description":"Кінцева маса кг (бройлер ~2.2, індик ~10)"},
            "meat_price":   {"description":"Ціна м'яса грн/кг (типово 75-110)"},
            "chick_cost":   {"description":"Добовий курчати/пташеня грн/гол (типово 30-80)"},
            "vet_cost":     {"description":"Ветеринарія грн/гол (типово 15-40)"},
            "days_fat":     {"description":"Днів відгодівлі бройлер ~42, індик ~120"},
            "feed_cost":    {"description":"Корми грн/рік (на все поголів'я)"},
            "other_cost":   {"description":"Інші витрати грн/гол"},
        },"required":["farm_year_id","weight_end","meat_price"]},
    }},

    # ── Bees
    {"type":"function","function":{
        "name":"save_bees_data",
        "description":"Зберегти дані бджільництва.",
        "parameters":{"type":"object","properties":{
            "farm_year_id":   {"type":"string"},
            "families_count": {"description":"Кількість сімей (вуликів)"},
            "honey_qty_fam":  {"description":"Товарний мед кг/сім'ю (типово 20-40)"},
            "honey_price_kg": {"description":"Ціна меду грн/кг (типово 150-250)"},
            "feeding_cost":   {"description":"Підгодівля грн/сім'ю (типово 300-600)"},
            "vet_cost":       {"description":"Ветеринарія грн/сім'ю (типово 200-400)"},
            "mkt_cost":       {"description":"Маркетинг/пакування грн/сім'ю (типово 100-200)"},
            "other_cost":     {"description":"Інші витрати грн/сім'ю"},
        },"required":["farm_year_id","families_count","honey_qty_fam","honey_price_kg"]},
    }},
]

TOOLS_API = _relax_types(TOOLS)

# ═══════════════════════════════════════════════════════════════════════════════
# Tool execution
# ═══════════════════════════════════════════════════════════════════════════════

TOOL_LABELS = {
    "list_orgs":         "🔍 Отримую організації...",
    "list_farms":        "🔍 Отримую господарства...",
    "create_farm":       "🏗 Створюю господарство...",
    "list_farm_years":   "🔍 Отримую річні форми...",
    "create_farm_year":  "🏗 Створюю річну форму...",
    "get_farm_year_data":"📋 Завантажую дані форми...",
    "get_margin_summary":"📊 Рахую маржинальний дохід...",
    "get_validation_issues":"✅ Перевіряю валідацію...",
    "compare_years":     "📊 Порівнюю роки...",
    "get_specializations":"🔍 Отримую галузі...",
    "set_specializations":"⚙️ Встановлюю галузі...",
    "save_general_data": "💾 Зберігаю загальну інформацію...",
    "save_crop_data":    "🌾 Зберігаю рослинництво...",
    "save_dairy_data":   "🐄 Зберігаю молочне скотарство...",
    "save_bulls_data":   "🐂 Зберігаю бичків...",
    "save_swine_data":   "🐷 Зберігаю свинарство...",
    "save_poultry_data": "🐔 Зберігаю птахівництво...",
    "save_bees_data":    "🍯 Зберігаю бджільництво...",
}

async def call_tool(name: str, raw_args: dict) -> str:
    args = _coerce(raw_args)

    # UUID validation
    for field in ("farm_year_id", "farm_id", "org_id"):
        if field in args:
            e = _validate_uuid(field, args[field])
            if e:
                return e

    try:
        # ── Read-only ────────────────────────────────────────────────────────
        if name == "list_orgs":
            return j(await agro("GET", "/orgs"))
        elif name == "list_farms":
            return j(await agro("GET", f"/orgs/{args['org_id']}/farms"))
        elif name == "create_farm":
            body = {"name": args["name"]}
            if args.get("region"):
                body["region"] = args["region"]
            return j(await agro("POST", f"/orgs/{args['org_id']}/farms", body))
        elif name == "list_farm_years":
            return j(await agro("GET", f"/farms/{args['farm_id']}/years"))
        elif name == "create_farm_year":
            return j(await agro("POST", f"/farms/{args['farm_id']}/years", {"year": int(float(args["year"]))}))
        elif name == "get_farm_year_data":
            return j(await agro("GET", f"/farm-years/{args['farm_year_id']}/data"))
        elif name == "get_margin_summary":
            return j(await agro("GET", f"/farm-years/{args['farm_year_id']}/margin-summary"))
        elif name == "get_validation_issues":
            return j(await agro("GET", f"/farm-years/{args['farm_year_id']}/validation"))
        elif name == "compare_years":
            return j(await agro("GET", f"/farms/{args['farm_id']}/years/compare?year_a={args['year_a']}&year_b={args['year_b']}"))
        elif name == "get_specializations":
            return j(await agro("GET", f"/farm-years/{args['farm_year_id']}/specializations"))
        elif name == "set_specializations":
            modules = [m.strip() for m in args["modules"].split(",") if m.strip()]
            body = [{"module": m, "is_active": True, "sort_order": i} for i, m in enumerate(modules)]
            return j(await agro("PUT", f"/farm-years/{args['farm_year_id']}/specializations", body))

        # ── General ──────────────────────────────────────────────────────────
        elif name == "save_general_data":
            fid = args.pop("farm_year_id")
            livestock_plan = []
            for key, species, ltype in [
                ("cows",  "Корова дійна",            "Основне стадо"),
                ("bulls", "Бичок відгодівельний",    "Відгодівля"),
                ("sows",  "Свиноматка",              "Відтворення"),
                ("birds", "Бройлер",                 "Відгодівля"),
            ]:
                count = args.pop(key, None)
                if count:
                    livestock_plan.append({
                        "species": species, "type": ltype,
                        "heads": _s(count), "notes": "",
                    })
            arable  = _n(args, "arable_land_ha")
            pasture = _n(args, "pasture_ha")
            # Build land_fund table — GeneralInfoTab reads this, not flat fields
            land_fund = [
                {"type": "Рілля",                     "own": _s(arable),  "rent": "0"},
                {"type": "Луки та природні пасовища", "own": _s(pasture), "rent": "0"},
                {"type": "Культурні пасовища",         "own": "0",         "rent": "0"},
                {"type": "Сінокоси",                  "own": "0",         "rent": "0"},
                {"type": "Багаторічні насадження",    "own": "0",         "rent": "0"},
                {"type": "Ліс та лісосмуги",          "own": "0",         "rent": "0"},
            ]
            gen_extra: dict = {"land_fund": land_fund}
            if livestock_plan:
                gen_extra["livestock_plan"] = livestock_plan
            flat = {k: v for k, v in args.items() if v is not None}
            flat["extra_data"] = gen_extra
            return j(await agro("POST", f"/farm-years/{fid}/save", {"general": flat}))

        # ── Crop ─────────────────────────────────────────────────────────────
        elif name == "save_crop_data":
            fid = args["farm_year_id"]
            crop_name  = str(args.get("crop_name", ""))
            d = _crop_defaults(crop_name)  # fallback for every optional param
            area_ha    = _n(args, "area_ha")
            yield_ha   = _n(args, "yield_cwt_ha")  or d["yield_ha"]
            price_cwt  = _n(args, "price_cwt")     or d["price"]
            subsidy_ha = _n(args, "subsidy_ha")    # optional, 0 is valid
            seed_ha    = _n(args, "seed_ha")        or d["seed"]
            zzr_ha     = _n(args, "zzr_ha")         or d["zzr"]
            mech_ha    = _n(args, "mech_ha")        or d["mech"]
            dry_ha     = _n(args, "dry_ha")         if _n(args, "dry_ha") > 0 or "dry_ha" in args else d["dry"]
            other_ha   = _n(args, "other_ha")       or d["other"]
            fn = _n(args, "fert_n_norm")  or d["fn"]
            fp = _n(args, "fert_n_price") or d["fp"]
            pn = _n(args, "fert_p_norm")  or d["pn"]
            pp = _n(args, "fert_p_price") or d["pp"]
            kn = _n(args, "fert_k_norm")  or d["kn"]
            kp = _n(args, "fert_k_price") or d["kp"]
            n_cost = fn * yield_ha * fp
            p_cost = pn * yield_ha * pp
            k_cost = kn * yield_ha * kp

            extra_data: dict = {
                "area_ha":         _s(area_ha),
                "subsidy_ha":      _s(subsidy_ha),
                "seed_cost_ha":    _s(seed_ha),
                "zzr_ha":          _s(zzr_ha),
                "mech_own_ha":     _s(mech_ha),
                "mech_contract_ha":"0",
                "dry_ha":          _s(dry_ha),
                "insure_ha":       "0",
                "other_ha":        _s(other_ha),
                "main_products": [{"name": crop_name, "unit": "ц",
                                   "gross_ha": _s(yield_ha), "qty_ha": _s(yield_ha),
                                   "price": _s(price_cwt)}],
                "side_products": [{"name": "", "unit": "ц", "qty_ha": "", "price": ""}],
                "crop_plan":     [{"crop": crop_name, "area": _s(area_ha), "prev": ""}],
                # Empty row prevents DEFAULT_FODDER (corn silage etc.) from appearing
                "fodder":        [{"name": "", "area": "", "yield": "", "mj": "", "cost": ""}],
                # Fertilizers always filled (defaults ensure non-zero values)
                "fert_n_main":  _s(fn),  "fert_n_side":  "0", "fert_n_price": _s(fp),
                "fert_p_main":  _s(pn),  "fert_p_side":  "0", "fert_p_price": _s(pp),
                "fert_k_main":  _s(kn),  "fert_k_side":  "0", "fert_k_price": _s(kp),
            }
            payload = {
                "crop_name":              crop_name,
                "area_ha":                area_ha,
                "yield_main_qha":         yield_ha,
                "price_main":             price_cwt,
                "yield_by_product":       0,
                "price_by_product":       0,
                "subsidy_ha":             subsidy_ha,
                "seed_cost_ha":           seed_ha,
                "fertilizer_n_cost_ha":   n_cost,
                "fertilizer_p_cost_ha":   p_cost,
                "fertilizer_k_cost_ha":   k_cost,
                "pesticide_cost_ha":      zzr_ha,
                "machinery_cost_ha":      mech_ha,
                "drying_cost_ha":         dry_ha,
                "other_variable_cost_ha": other_ha,
                "extra_data":             extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"crop": payload}))

        # ── Dairy ────────────────────────────────────────────────────────────
        elif name == "save_dairy_data":
            fid         = args["farm_year_id"]
            milk_yr     = _n(args, "milk_yield_yr", 7500)
            milk_price  = _n(args, "milk_price_kg", 14)
            fat         = _n(args, "fat_pct", 4.1)
            calf_price  = _n(args, "calf_price", 12000)
            cull_price  = _n(args, "cull_price", 30000)
            feed_cost   = _n(args, "feed_cost", 0)
            vet         = _n(args, "vet_cost", 3500)
            insem       = _n(args, "insem_cost", 1400)
            other       = _n(args, "other_cost", 8000)

            extra_data = {
                "milkYr":    _s(milk_yr),   "milkPrice": _s(milk_price),
                "fat":       _s(fat),       "lw":        "600",
                "lifespan":  "4.5",         "calvInt":   "385",
                "calfLoss":  "4",           "calfPrice": _s(calf_price),
                "cullPrice": _s(cull_price),"cullYield": "55",
                "vet":       _s(vet),       "insem":     _s(insem),
                "heifer":    "8500",        "milkMech":  "4200",
                "feedMech":  "2100",        "vent":      "1200",
                "manMech":   "1800",        "energy":    "2600",
                "insureC":   "900",         "otherC":    _s(other),
            }
            if feed_cost > 0:
                extra_data["feeds"] = [
                    {"name": "Куплені корми", "src": "покупний",
                     "qty": "100", "mj": "8", "price": _s(feed_cost / 100)},
                ]
            payload = {
                "milk_yield_kg":          milk_yr,
                "milk_fat_pct":           fat,
                "milk_price_kg":          milk_price,
                "vet_cost_cow":           vet,
                "insemination_cost_cow":  insem,
                "other_variable_cost_cow": other,
                "extra_data":             extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"dairy": payload}))

        # ── Bulls ────────────────────────────────────────────────────────────
        elif name == "save_bulls_data":
            fid        = args["farm_year_id"]
            ws         = _n(args, "weight_start", 70)
            we         = _n(args, "weight_end", 550)
            beef_price = _n(args, "beef_price", 85)
            calf_cost  = _n(args, "calf_cost", 9000)
            vet        = _n(args, "vet_cost", 1800)
            feed_cost  = _n(args, "feed_cost", 0)
            other      = _n(args, "other_cost", 2000)

            extra_data = {
                "wS": _s(ws), "wE": _s(we), "yield": "58",
                "price": _s(beef_price), "calf": _s(calf_cost),
                "vet": _s(vet), "serv": "1200", "mech": "2400", "other": _s(other),
            }
            if feed_cost > 0:
                extra_data["feeds"] = [
                    {"name": "Куплені корми", "src": "покупний",
                     "qty": "100", "mj": "8", "price": _s(feed_cost / 100)},
                ]
            payload = {
                "avg_weight_start_kg":       ws,
                "avg_weight_end_kg":         we,
                "beef_price_kg":             beef_price,
                "purchase_cost_head":        calf_cost,
                "vet_cost_head":             vet,
                "other_variable_cost_head":  other + 1200 + 2400,
                "extra_data":                extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"bulls": payload}))

        # ── Swine ────────────────────────────────────────────────────────────
        elif name == "save_swine_data":
            fid        = args["farm_year_id"]
            ws         = _n(args, "weight_start", 25)
            we         = _n(args, "weight_end", 110)
            pork_price = _n(args, "pork_price", 70)
            piglet     = _n(args, "piglet_cost", 3000)
            vet        = _n(args, "vet_cost", 2000)
            days_fat   = _n(args, "days_fat", 160)
            feed_cost  = _n(args, "feed_cost", 0)
            other      = _n(args, "other_cost", 1500)

            extra_data = {
                "wS": _s(ws), "wE": _s(we), "yield": "78",
                "price": _s(pork_price), "piglet": _s(piglet),
                "vet": _s(vet), "daysFat": _s(days_fat), "daysSan": "14",
                "serv": "800", "mech": "1200", "other": _s(other),
            }
            if feed_cost > 0:
                extra_data["feeds"] = [
                    {"name": "Комбікорм", "src": "покупний",
                     "qty": "320", "mj": "13", "price": _s(feed_cost / 320)},
                ]
            payload = {
                "avg_weight_end_kg":         we,
                "pork_price_kg":             pork_price,
                "vet_cost_sow":              vet,
                "piglet_purchase_cost_sow":  piglet,
                "other_variable_cost_sow":   other,
                "extra_data":                extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"swine": payload}))

        # ── Poultry ──────────────────────────────────────────────────────────
        elif name == "save_poultry_data":
            fid        = args["farm_year_id"]
            we         = _n(args, "weight_end", 2.2)
            meat_price = _n(args, "meat_price", 85)
            chick      = _n(args, "chick_cost", 45)
            vet        = _n(args, "vet_cost", 25)
            days_fat   = _n(args, "days_fat", 42)
            feed_cost  = _n(args, "feed_cost", 0)
            other      = _n(args, "other_cost", 30)

            extra_data = {
                "wS": "0.04", "wE": _s(we), "yield": "74",
                "price": _s(meat_price), "chick": _s(chick),
                "vet": _s(vet), "daysFat": _s(days_fat), "daysSan": "7",
                "serv": "15", "mech": "20", "other": _s(other),
            }
            if feed_cost > 0:
                extra_data["feeds"] = [
                    {"name": "Комбікорм бройлер", "src": "покупний",
                     "qty": "4.5", "mj": "13", "price": _s(feed_cost / 4.5)},
                ]
            payload = {
                "avg_weight_end_kg":        we,
                "meat_price_kg":            meat_price,
                "chick_cost_bird":          chick,
                "vet_cost_bird":            vet,
                "other_variable_cost_bird": other,
                "extra_data":               extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"poultry": payload}))

        # ── Bees ─────────────────────────────────────────────────────────────
        elif name == "save_bees_data":
            fid          = args["farm_year_id"]
            families     = _n(args, "families_count", 30)
            honey_qty    = _n(args, "honey_qty_fam", 30)
            honey_price  = _n(args, "honey_price_kg", 180)
            feeding      = _n(args, "feeding_cost", 450)
            vet          = _n(args, "vet_cost", 300)
            mkt          = _n(args, "mkt_cost", 150)
            other        = _n(args, "other_cost", 200)

            extra_data = {
                "families": _s(families),
                "mkt":      _s(mkt),
                "feeding":  _s(feeding),
                "vetB":     _s(vet),
                "transp":   "120",
                "otherB":   _s(other),
                "invent":   "500",
                "migration":"0",
                "products": [
                    {"name": "Мед товарний", "unit": "кг",
                     "qty": _s(honey_qty * families), "price": _s(honey_price)},
                ],
            }
            payload = {
                "colonies_count":             int(families),
                "honey_yield_kg_colony":      honey_qty,
                "honey_price_kg":             honey_price,
                "sugar_cost_colony":          feeding,
                "vet_cost_colony":            vet,
                "packaging_cost_colony":      mkt,
                "other_variable_cost_colony": other,
                "extra_data":                 extra_data,
            }
            return j(await agro("POST", f"/farm-years/{fid}/save", {"bees": payload}))

        else:
            return err(f"Невідомий інструмент: {name}")

    except Exception as e:
        logger.exception(f"Tool {name} failed")
        return err(str(e))

# ═══════════════════════════════════════════════════════════════════════════════
# AI Agent loop
# ═══════════════════════════════════════════════════════════════════════════════

SYSTEM = """Ти — AI-асистент АгроФорми, системи розрахунку маржинального доходу.
Відповідай ТІЛЬКИ українською мовою. Будь лаконічним і конкретним.

КРИТИЧНІ ПРАВИЛА:
1. ID — це UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx). НІКОЛИ не вигадуй ID.
2. Щоб отримати farm_year_id: list_orgs → list_farms → list_farm_years. ЗАВЖДИ.
3. Якщо помилка про UUID — ти вигадав ID. Почни з list_orgs.
4. ОБОВ'ЯЗКОВО після create_farm_year одразу викликай set_specializations з потрібними модулями (crop, dairy тощо) — без цього вкладки НЕ з'являться у workspace.
5. Якщо є тваринництво — спочатку збережи загальну інформацію з поголів'ям (cows/bulls/sows/birds).
6. price_cwt — грн/ц (ц=100кг): пшениця ~700-900, ячмінь ~650-800, горох ~900-1200, соняшник ~2000-2500, кукурудза ~700-900, ріпак ~1800-2200.
7. Добрива (кг/ц врожаю, треба заповнювати ЗАВЖДИ): горох N~1 P~2.5 K~2.5; пшениця N~3 P~1.5 K~1; ячмінь N~2.5 P~1.5 K~1; соняшник N~2.5 P~2.5 K~4.5; кукурудза N~3 P~1.5 K~2.5; ріпак N~4 P~2 K~3. Ціни: N~28 грн/кг, P~40 грн/кг, K~22 грн/кг.

Числа: 45 000 грн, 12.5 ц/га. Таблиці якщо > 3 рядків.
Після збереження — підтвердь і покажи ключові числа."""

histories: dict[int, list[dict]] = {}
StatusCallback = Callable[[str], Awaitable[None]]

async def agent_respond(chat_id: int, user_text: str, status_cb: StatusCallback | None = None) -> str:
    history = histories.get(chat_id, [])
    messages = [{"role": "system", "content": SYSTEM}] + history + [{"role": "user", "content": user_text}]

    msg = None
    for _ in range(20):
        response = await groq_client.chat.completions.create(
            model=MODEL, messages=messages, tools=TOOLS_API,
            tool_choice="auto", max_tokens=2048, parallel_tool_calls=False,
        )
        msg = response.choices[0].message
        messages.append(msg.model_dump(exclude_none=True))

        if not msg.tool_calls:
            break

        for tc in msg.tool_calls:
            raw_args = json.loads(tc.function.arguments or "{}")
            logger.info(f"→ {tc.function.name}({raw_args})")
            if status_cb:
                await status_cb(TOOL_LABELS.get(tc.function.name, f"⚙️ {tc.function.name}..."))
            result = await call_tool(tc.function.name, raw_args)
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": result})

    histories[chat_id] = [m for m in messages if m.get("role") != "system"][-24:]
    return (msg.content if msg else None) or "Не вдалося отримати відповідь."

# ═══════════════════════════════════════════════════════════════════════════════
# Telegram handlers
# ═══════════════════════════════════════════════════════════════════════════════

async def cmd_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if update.effective_chat.id != CHAT_ID:
        return
    await update.message.reply_text(
        "👋 *АгроФорма Агент*\n\n"
        "Можу:\n"
        "• Створювати господарства і форми\n"
        "• Заповнювати: 🌾 рослинництво, 🐄 молоко, 🐂 бички, 🐷 свині, 🐔 птиця, 🍯 бджоли\n"
        "• Показувати МД і порівнювати роки\n\n"
        "Приклад:\n"
        "_Створи господарство 'Пшениця 2025', увімкни crop, заповни тестовими даними пшениці_\n\n"
        "*/reset* — очистити пам'ять",
        parse_mode=ParseMode.MARKDOWN,
    )

async def cmd_reset(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if update.effective_chat.id != CHAT_ID:
        return
    histories.pop(update.effective_chat.id, None)
    await update.message.reply_text("🔄 Пам'ять розмови очищено.")

async def handle_message(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    chat_id = update.effective_chat.id
    if chat_id != CHAT_ID:
        return
    thinking = await update.message.reply_text("⏳ Думаю...")

    async def set_status(text: str):
        try:
            await thinking.edit_text(text)
        except Exception:
            pass

    try:
        reply = await agent_respond(chat_id, update.message.text, status_cb=set_status)
        await thinking.edit_text(reply)
    except Exception as e:
        logger.exception("Agent error")
        await thinking.edit_text(f"❌ Помилка: {e}")

def main():
    app = Application.builder().token(BOT_TOKEN).build()
    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("reset", cmd_reset))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    logger.info(f"АгроФорма бот запущено ({MODEL})")
    app.run_polling(drop_pending_updates=True)

if __name__ == "__main__":
    main()
