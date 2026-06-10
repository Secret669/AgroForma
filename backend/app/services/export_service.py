"""PDF and Excel export service for АгроФорма forms."""
from __future__ import annotations

import io
import os
from decimal import Decimal
from typing import Any

_FONTS_DIR = os.path.join(os.path.dirname(__file__), "..", "infrastructure", "pdf", "fonts")
_FONT_REGULAR = os.path.join(_FONTS_DIR, "DejaVuSans.ttf")
_FONT_BOLD = os.path.join(_FONTS_DIR, "DejaVuSans-Bold.ttf")


def _fmt(v: Any) -> str:
    if v is None:
        return "—"
    if isinstance(v, Decimal):
        return f"{v:,.2f}"
    try:
        return f"{float(v):,.2f}"
    except (TypeError, ValueError):
        return str(v)


def _fmt_k(v: Any) -> str:
    """Format value in thousands (тис. грн) with 1 decimal."""
    if v is None:
        return "—"
    try:
        f = float(v)
        return f"{f / 1000:,.1f}"
    except (TypeError, ValueError):
        return "—"


def _fnum(v: Any) -> float:
    try:
        return float(v or 0)
    except (TypeError, ValueError):
        return 0.0


def _extra_crop_plan(ed: dict) -> list[tuple]:
    """(культура, площа га) rows from crop_plan."""
    rows = ed.get("crop_plan") or []
    return [(r.get("crop") or "—", f"{_fnum(r.get('area')):.1f}", "га")
            for r in rows if r.get("crop")]


def _extra_main_products(ed: dict) -> list[tuple]:
    rows = ed.get("main_products") or []
    return [(r.get("name") or "—",
             f"{_fnum(r.get('qty_ha')):.2f} × {_fnum(r.get('price')):.0f}",
             r.get("unit") or "ц")
            for r in rows if r.get("name")]


def _extra_side_products(ed: dict) -> list[tuple]:
    rows = ed.get("side_products") or []
    return [(r.get("name") or "—",
             f"{_fnum(r.get('qty_ha')):.2f} × {_fnum(r.get('price')):.0f}",
             r.get("unit") or "ц")
            for r in rows if r.get("name")]


def _extra_fodder(ed: dict) -> list[tuple]:
    rows = ed.get("fodder") or []
    return [(r.get("name") or "—",
             f"{_fnum(r.get('area')):.1f} га / {_fnum(r.get('yield')):.1f} т/га",
             f"{_fnum(r.get('cost')):.0f} грн/т")
            for r in rows if r.get("name")]


def _extra_crop_rotation(ed: dict) -> list[tuple]:
    rows = ed.get("crop_rotation") or []
    return [(r.get("crop") or "—", r.get("prev") or "—", r.get("rotation") or "—")
            for r in rows if r.get("crop")]


def _extra_feeds(ed: dict) -> list[tuple]:
    rows = ed.get("feeds") or []
    return [(r.get("name") or "—",
             f"{_fnum(r.get('qty')):.1f} кг/гол.",
             r.get("src") or "")
            for r in rows if r.get("name")]


def _extra_bees_products(ed: dict) -> list[tuple]:
    rows = ed.get("products") or []
    return [(r.get("name") or "—",
             f"{_fnum(r.get('qty')):.1f}",
             f"{_fnum(r.get('price')):.0f} грн/кг")
            for r in rows if r.get("name")]


def _get_rows(module: str, data: dict[str, Any]) -> list[tuple[str, str, str]]:
    """Return (label, value, unit) rows for a given module."""
    g = data.get
    common_gm = [
        ("Виручка", _fmt(g("revenue")), "грн"),
        ("Змінні витрати", _fmt(g("variable_costs")), "грн"),
        ("МД (маржинальний дохід)", _fmt(g("gm")), "грн"),
        ("МД-І (після праці)", _fmt(g("gm1")), "грн"),
        ("МД-ІІ (після амортизації)", _fmt(g("gm2")), "грн"),
        ("МД-ІІІ (після оренди)", _fmt(g("gm3")), "грн"),
        ("Прибуток", _fmt(g("profit")), "грн"),
    ]
    if module == "crop":
        return [
            ("Культура", str(g("crop_name", "")), ""),
            ("Площа", _fmt(g("area_ha")), "га"),
            ("Врожайність (осн.)", _fmt(g("yield_main_qha")), "ц/га"),
            ("Ціна (осн.)", _fmt(g("price_main")), "грн/ц"),
            ("Виручка/га", _fmt(g("revenue_per_ha")), "грн/га"),
            ("Виручка", _fmt(g("revenue")), "грн"),
            ("Змінні витрати/га", _fmt(g("variable_costs_ha")), "грн/га"),
            ("МД/га", _fmt(g("gm_per_ha")), "грн/га"),
            ("МД", _fmt(g("gm")), "грн"),
            ("МД-І", _fmt(g("gm1")), "грн"),
            ("МД-ІІ", _fmt(g("gm2")), "грн"),
            ("МД-ІІІ", _fmt(g("gm3")), "грн"),
            ("Прибуток", _fmt(g("profit")), "грн"),
        ]
    elif module == "dairy":
        return [
            ("Корів", _fmt(g("cows_count")), "гол"),
            ("Удій/корова", _fmt(g("milk_yield_kg")), "кг/рік"),
            ("Жирність", _fmt(g("milk_fat_pct")), "%"),
            ("Ціна молока", _fmt(g("milk_price_kg")), "грн/кг"),
        ] + common_gm
    elif module == "bulls":
        return [
            ("Бичків", _fmt(g("bulls_count")), "гол"),
            ("Початкова вага", _fmt(g("avg_weight_start_kg")), "кг"),
            ("Кінцева вага", _fmt(g("avg_weight_end_kg")), "кг"),
            ("Днів на відгодівлі", str(g("days_on_feed", "")), ""),
            ("Ціна яловичини", _fmt(g("beef_price_kg")), "грн/кг"),
            ("Загальний приріст", _fmt(g("total_gain_kg")), "кг"),
        ] + common_gm
    elif module == "swine":
        return [
            ("Свиноматок", _fmt(g("sows_count")), "гол"),
            ("Поросят/свиноматка", _fmt(g("piglets_per_sow")), "гол"),
            ("Кінцева вага", _fmt(g("avg_weight_end_kg")), "кг"),
            ("Ціна свинини", _fmt(g("pork_price_kg")), "грн/кг"),
            ("Всього свиней", _fmt(g("total_pigs")), "гол"),
        ] + common_gm
    elif module == "poultry":
        return [
            ("Птиці", _fmt(g("birds_count")), "гол"),
            ("Цикл виробництва", str(g("production_cycle_days", "")), "днів"),
            ("Кінцева вага", _fmt(g("avg_weight_end_kg")), "кг"),
            ("Ціна м'яса", _fmt(g("meat_price_kg")), "грн/кг"),
        ] + common_gm
    elif module == "bees":
        return [
            ("Сімей (вуликів)", _fmt(g("colonies_count")), "шт"),
            ("Мед/вулик", _fmt(g("honey_yield_kg_colony")), "кг"),
            ("Ціна меду", _fmt(g("honey_price_kg")), "грн/кг"),
            ("Виручка від меду", _fmt(g("honey_revenue")), "грн"),
            ("Виручка від воску", _fmt(g("wax_revenue")), "грн"),
            ("Виручка від прополісу", _fmt(g("propolis_revenue")), "грн"),
            ("Виручка від роїв", _fmt(g("swarm_revenue")), "грн"),
        ] + common_gm
    return common_gm


_MODULE_NAMES = {
    "crop": "Рослинництво", "dairy": "Молочна ВРХ", "bulls": "Бички",
    "swine": "Свинарство", "poultry": "Птахівництво", "bees": "Бджільництво",
}


class PDFExportService:
    """Server-side PDF generation using reportlab."""

    def _register_fonts(self) -> None:
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        try:
            pdfmetrics.registerFont(TTFont("DejaVuSans", _FONT_REGULAR))
            pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", _FONT_BOLD))
        except Exception:
            pass  # Fall back to built-in fonts if TTF missing

    def export(self, module: str, data: dict[str, Any], form_name: str) -> bytes:
        try:
            from reportlab.lib import colors
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
            from reportlab.lib.units import cm
            from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
        except ImportError:
            raise RuntimeError("reportlab not installed")

        self._register_fonts()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm,
                                leftMargin=2 * cm, rightMargin=2 * cm)
        base = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "AgroTitle", parent=base["Title"],
            fontName="DejaVuSans-Bold", fontSize=14,
        )
        normal_style = ParagraphStyle(
            "AgroNormal", parent=base["Normal"],
            fontName="DejaVuSans", fontSize=10,
        )
        elements = []

        module_label = _MODULE_NAMES.get(module, module)
        elements.append(Paragraph(f"АгроФорма — {module_label}", title_style))
        elements.append(Paragraph(form_name, normal_style))
        elements.append(Spacer(1, 0.5 * cm))

        rows = [["Показник", "Значення", "Одиниця"]] + [list(r) for r in _get_rows(module, data)]
        table = Table(rows, colWidths=[9 * cm, 5 * cm, 3 * cm])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2D6A2D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONT", (0, 0), (-1, -1), "DejaVuSans", 10),
            ("FONT", (0, 0), (-1, 0), "DejaVuSans-Bold", 10),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f5")]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cccccc")),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(table)

        doc.build(elements)
        return buffer.getvalue()

    def export_crop(self, data: dict[str, Any], form_name: str = "Рослинництво") -> bytes:
        return self.export("crop", data, form_name)

    def export_farm_year(
        self,
        farm_name: str,
        year: int,
        active_modules: list[str],
        module_data: dict[str, dict[str, Any]],
    ) -> bytes:
        """Export a complete farm_year with all active modules into one PDF."""
        try:
            from reportlab.lib import colors
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
            from reportlab.lib.units import cm
            from reportlab.platypus import (
                HRFlowable,
                Paragraph,
                SimpleDocTemplate,
                Spacer,
                Table,
                TableStyle,
            )
        except ImportError:
            raise RuntimeError("reportlab not installed")

        self._register_fonts()

        import datetime
        GREEN       = colors.HexColor("#2D6A2D")
        LIGHT_GREEN = colors.HexColor("#EAF4EA")
        BLUE_BG     = colors.HexColor("#E8F0FE")
        AMBER_BG    = colors.HexColor("#FFF8E1")
        GRAY1       = colors.HexColor("#F5F5F5")
        GRAY2       = colors.white
        GRID_CLR    = colors.HexColor("#CCCCCC")

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer, pagesize=A4,
            topMargin=1.8 * cm, bottomMargin=1.8 * cm,
            leftMargin=1.8 * cm, rightMargin=1.8 * cm,
        )
        base = getSampleStyleSheet()

        def P(name, **kw):
            kw.setdefault("fontName", "DejaVuSans")
            return ParagraphStyle(name, parent=base["Normal"], **kw)

        S_TITLE   = P("T",  fontName="DejaVuSans-Bold", fontSize=16, spaceAfter=2)
        S_SUB     = P("Su", fontSize=9,  textColor=colors.HexColor("#555555"), spaceAfter=1)
        S_SECTION = P("Se", fontName="DejaVuSans-Bold", fontSize=11, spaceBefore=10, spaceAfter=3,
                      textColor=GREEN)
        S_SUBSEC  = P("SS", fontName="DejaVuSans-Bold", fontSize=9,  spaceBefore=5, spaceAfter=2,
                      textColor=colors.HexColor("#444444"))

        def make_table(rows, col_widths, header_bg=GREEN, zebra=True):
            t = Table(rows, colWidths=col_widths)
            cmds = [
                ("BACKGROUND",   (0, 0), (-1, 0),  header_bg),
                ("TEXTCOLOR",    (0, 0), (-1, 0),  colors.white),
                ("FONT",         (0, 0), (-1, -1), "DejaVuSans", 8),
                ("FONT",         (0, 0), (-1,  0), "DejaVuSans-Bold", 8),
                ("GRID",         (0, 0), (-1, -1), 0.4, GRID_CLR),
                ("ALIGN",        (1, 0), (-1, -1), "RIGHT"),
                ("LEFTPADDING",  (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING",   (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING",(0, 0), (-1, -1), 4),
                ("VALIGN",       (0, 0), (-1, -1), "MIDDLE"),
            ]
            if zebra:
                for i in range(1, len(rows)):
                    cmds.append(("BACKGROUND", (0, i), (-1, i), GRAY1 if i % 2 == 1 else GRAY2))
            t.setStyle(TableStyle(cmds))
            return t

        def highlight_last(table, bg=LIGHT_GREEN):
            table.setStyle(TableStyle([
                ("BACKGROUND", (0, -1), (-1, -1), bg),
                ("FONT",       (0, -1), (-1, -1), "DejaVuSans-Bold", 8),
            ]))
            return table

        W = 17.4 * cm  # usable width

        elements: list[Any] = []

        # ── Header ────────────────────────────────────────────────────────────
        elements.append(Paragraph(f"АгроФорма  |  {farm_name}  |  {year} рік", S_TITLE))
        elements.append(Paragraph(
            f"Звіт сформовано: {datetime.datetime.now().strftime('%d.%m.%Y %H:%M')}  |  "
            f"Методологія UFMD/DAAD 2024",
            S_SUB,
        ))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=GREEN, spaceAfter=6))

        # ── 1. Зведений маржинальний дохід ────────────────────────────────────
        elements.append(Paragraph("1. Зведений маржинальний дохід по господарству (тис. грн)", S_SECTION))

        sum_header = ["Галузь", "Виручка", "Змін. вит.", "МД", "МД-І", "МД-ІІ", "МД-ІІІ", "Прибуток"]
        sum_rows   = [sum_header]
        tot = {k: Decimal("0") for k in ("revenue", "variable_costs", "gm", "gm1", "gm2", "gm3", "profit")}
        for mod in active_modules:
            d   = module_data.get(mod, {})
            g   = d.get
            lbl = _MODULE_NAMES.get(mod, mod)
            # crop has no variable_costs column — derive from revenue − gm
            vc_raw = g("variable_costs")
            if vc_raw is None:
                vc_raw = _fnum(g("revenue")) - _fnum(g("gm"))
            row = [
                lbl,
                _fmt_k(g("revenue")),
                _fmt_k(vc_raw),
                _fmt_k(g("gm")),
                _fmt_k(g("gm1")),
                _fmt_k(g("gm2")),
                _fmt_k(g("gm3")),
                _fmt_k(g("profit")),
            ]
            sum_rows.append(row)
            for k in ("revenue", "gm", "gm1", "gm2", "gm3", "profit"):
                try:
                    tot[k] += Decimal(str(g(k) or 0))
                except Exception:
                    pass
            try:
                tot["variable_costs"] += Decimal(str(vc_raw or 0))
            except Exception:
                pass
        sum_rows.append([
            "РАЗОМ",
            _fmt_k(tot["revenue"]), _fmt_k(tot["variable_costs"]), _fmt_k(tot["gm"]),
            _fmt_k(tot["gm1"]),     _fmt_k(tot["gm2"]),            _fmt_k(tot["gm3"]),
            _fmt_k(tot["profit"]),
        ])
        # label col wider, 7 value cols share remaining space
        col_w = [3.8 * cm] + [(W - 3.8 * cm) / 7] * 7
        sum_table = make_table(sum_rows, col_w)
        sum_table.setStyle(TableStyle([
            ("BACKGROUND",   (0, -1), (-1, -1), LIGHT_GREEN),
            ("FONT",         (0, -1), (-1, -1), "DejaVuSans-Bold", 8),
            ("TEXTCOLOR",    (0, -1), (0,  -1), GREEN),
        ]))
        elements.append(sum_table)
        elements.append(Spacer(1, 0.4 * cm))

        # ── 2. По кожній галузі ────────────────────────────────────────────────
        elements.append(Paragraph("2. Детальний аналіз по галузях", S_SECTION))

        LW = 8.0 * cm   # label col
        VW = 5.4 * cm   # value col
        UW = 4.0 * cm   # unit col  (LW+VW+UW = 17.4cm = W)

        def simple_table(label_rows, header="Показник"):
            rows = [[header, "Значення", "Од."]] + [list(r) for r in label_rows]
            return make_table(rows, [LW, VW, UW])

        def costs_table(label_rows, unit_label="грн/од."):
            rows = [["Стаття витрат", "Значення", "Од."]] + [list(r) for r in label_rows]
            t = make_table(rows, [LW, VW, UW], header_bg=colors.HexColor("#5B4A8A"))
            return highlight_last(t)

        def gm_cascade_table(d):
            g = d.get
            rows = [
                ["Показник МД-каскаду", "грн"],
                ["(+) Виручка",                          _fmt(g("revenue"))],
                ["(−) Змінні витрати",                   _fmt(g("variable_costs"))],
                ["= МД практичний",                      _fmt(g("gm"))],
                ["(−) Оплата праці",                     "—"],
                ["= МД-І (після оплати праці)",           _fmt(g("gm1"))],
                ["(−) Амортизація техніки та будівель",  "—"],
                ["= МД-ІІ (після амортизації)",           _fmt(g("gm2"))],
                ["(−) Оренда землі та податки",          "—"],
                ["= МД-ІІІ (після оренди)",               _fmt(g("gm3"))],
                ["= Прибуток (після всіх відрахувань)",  _fmt(g("profit"))],
            ]
            t = Table(rows, colWidths=[LW + UW, VW])
            cmds = [
                ("BACKGROUND",   (0, 0), (-1, 0), colors.HexColor("#1A4D6E")),
                ("TEXTCOLOR",    (0, 0), (-1, 0), colors.white),
                ("FONT",         (0, 0), (-1, -1), "DejaVuSans", 8),
                ("FONT",         (0, 0), (-1, 0), "DejaVuSans-Bold", 8),
                ("GRID",         (0, 0), (-1, -1), 0.4, GRID_CLR),
                ("ALIGN",        (1, 0), (-1, -1), "RIGHT"),
                ("LEFTPADDING",  (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING",   (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING",(0, 0), (-1, -1), 4),
            ]
            # highlight МД rows
            for i, row in enumerate(rows[1:], 1):
                label = row[0]
                if label.startswith("= МД"):
                    cmds.append(("BACKGROUND", (0, i), (-1, i), BLUE_BG))
                    cmds.append(("FONT",       (0, i), (-1, i), "DejaVuSans-Bold", 8))
                elif label.startswith("= Прибуток"):
                    cmds.append(("BACKGROUND", (0, i), (-1, i), LIGHT_GREEN))
                    cmds.append(("FONT",       (0, i), (-1, i), "DejaVuSans-Bold", 8))
                elif label.startswith("(−)"):
                    cmds.append(("TEXTCOLOR",  (0, i), (0, i), colors.HexColor("#AA0000")))
                elif label.startswith("(+)"):
                    cmds.append(("TEXTCOLOR",  (0, i), (0, i), colors.HexColor("#1A6A1A")))
            t.setStyle(TableStyle(cmds))
            return t

        for mod in active_modules:
            d   = module_data.get(mod, {})
            g   = d.get
            lbl = _MODULE_NAMES.get(mod, mod)

            elements.append(HRFlowable(width="100%", thickness=1, color=GREEN, spaceBefore=6, spaceAfter=4))
            elements.append(Paragraph(f"2.{active_modules.index(mod)+1}  {lbl}", S_SECTION))

            # ── виробничі показники ──────────────────────────
            elements.append(Paragraph("Виробничі показники", S_SUBSEC))

            if mod == "crop":
                prod_rows = [
                    ("Основна культура",         str(g("crop_name") or "—"),     ""),
                    ("Площа",                    _fmt(g("area_ha")),              "га"),
                    ("Врожайність (осн. прод.)", _fmt(g("yield_main_qha")),       "ц/га"),
                    ("Ціна реалізації (осн.)",   _fmt(g("price_main")),           "грн/ц"),
                    ("Врожайність (побічна)",     _fmt(g("yield_by_product")),     "ц/га"),
                    ("Ціна (побічна)",            _fmt(g("price_by_product")),     "грн/ц"),
                    ("Субсидія",                 _fmt(g("subsidy_ha")),            "грн/га"),
                    ("Виручка/га",               _fmt(g("revenue_per_ha")),        "грн/га"),
                    ("Виручка загальна",         _fmt(g("revenue")),               "грн"),
                ]
                cost_rows = [
                    ("Насіння",                  _fmt(g("seed_cost_ha")),          "грн/га"),
                    ("Добрива N",                _fmt(g("fertilizer_n_cost_ha")), "грн/га"),
                    ("Добрива P",                _fmt(g("fertilizer_p_cost_ha")), "грн/га"),
                    ("Добрива K",                _fmt(g("fertilizer_k_cost_ha")), "грн/га"),
                    ("ЗЗР / пестициди",          _fmt(g("pesticide_cost_ha")),    "грн/га"),
                    ("Механізація",              _fmt(g("machinery_cost_ha")),    "грн/га"),
                    ("Сушіння / зберігання",     _fmt(g("drying_cost_ha")),       "грн/га"),
                    ("Інші прямі",               _fmt(g("other_variable_cost_ha")), "грн/га"),
                    ("Змінні витрати/га, всього",_fmt(g("variable_costs_ha")),   "грн/га"),
                ]
            elif mod == "dairy":
                prod_rows = [
                    ("Корів",                 _fmt(g("cows_count")),        "гол."),
                    ("Удій/корову",           _fmt(g("milk_yield_kg")),     "кг/рік"),
                    ("Жирність молока",       _fmt(g("milk_fat_pct")),      "%"),
                    ("Ціна молока",           _fmt(g("milk_price_kg")),     "грн/кг"),
                    ("Корів на вибій",        _fmt(g("culled_cows_count")), "гол."),
                    ("Ціна вибракованої кор.",_fmt(g("culled_cow_price")),  "грн/гол."),
                    ("Телят продано",         _fmt(g("calves_sold")),       "гол."),
                    ("Ціна теляти",           _fmt(g("calf_price")),        "грн/гол."),
                    ("Виручка загальна",      _fmt(g("revenue")),           "грн"),
                ]
                cost_rows = [
                    ("Корми",                _fmt(g("feed_cost_cow")),               "грн/кор."),
                    ("Ветеринарія",          _fmt(g("vet_cost_cow")),                "грн/кор."),
                    ("Осіменіння",           _fmt(g("insemination_cost_cow")),       "грн/кор."),
                    ("Інші прямі",           _fmt(g("other_variable_cost_cow")),     "грн/кор."),
                    ("Оплата праці",         _fmt(g("labor_cost_cow")),              "грн/кор."),
                    ("Амортизація",          _fmt(g("depreciation_cow")),            "грн/кор."),
                    ("Оренда землі",         _fmt(g("land_cost_cow")),               "грн/кор."),
                    ("Податки",              _fmt(g("tax_cow")),                     "грн/кор."),
                    ("Змінні витрати, всього",_fmt(g("variable_costs")),             "грн"),
                ]
            elif mod == "bulls":
                prod_rows = [
                    ("Бичків",              _fmt(g("bulls_count")),          "гол."),
                    ("Початкова вага",      _fmt(g("avg_weight_start_kg")),  "кг"),
                    ("Кінцева вага",        _fmt(g("avg_weight_end_kg")),    "кг"),
                    ("Приріст",             _fmt((g("avg_weight_end_kg") or 0) - (g("avg_weight_start_kg") or 0)), "кг"),
                    ("Днів на відгодівлі", str(g("days_on_feed") or "—"),   ""),
                    ("Ціна яловичини",      _fmt(g("beef_price_kg")),        "грн/кг"),
                    ("Виручка загальна",    _fmt(g("revenue")),              "грн"),
                ]
                cost_rows = [
                    ("Корми",                _fmt(g("feed_cost_head")),            "грн/гол."),
                    ("Ветеринарія",          _fmt(g("vet_cost_head")),             "грн/гол."),
                    ("Закупівля теляти",     _fmt(g("purchase_cost_head")),        "грн/гол."),
                    ("Інші прямі",           _fmt(g("other_variable_cost_head")),  "грн/гол."),
                    ("Оплата праці",         _fmt(g("labor_cost_head")),           "грн/гол."),
                    ("Амортизація",          _fmt(g("depreciation_head")),         "грн/гол."),
                    ("Оренда землі",         _fmt(g("land_cost_head")),            "грн/гол."),
                    ("Податки",              _fmt(g("tax_head")),                  "грн/гол."),
                    ("Змінні витрати, всього",_fmt(g("variable_costs")),           "грн"),
                ]
            elif mod == "swine":
                prod_rows = [
                    ("Свиноматок",         _fmt(g("sows_count")),        "гол."),
                    ("Поросят/свиноматку", _fmt(g("piglets_per_sow")),   "гол."),
                    ("Кінцева вага",       _fmt(g("avg_weight_end_kg")), "кг"),
                    ("Ціна свинини",       _fmt(g("pork_price_kg")),     "грн/кг"),
                    ("Виручка загальна",   _fmt(g("revenue")),           "грн"),
                ]
                cost_rows = [
                    ("Корми",                _fmt(g("feed_cost_sow")),              "грн/св."),
                    ("Ветеринарія",          _fmt(g("vet_cost_sow")),               "грн/св."),
                    ("Закупівля поросят",    _fmt(g("piglet_purchase_cost_sow")),   "грн/св."),
                    ("Інші прямі",           _fmt(g("other_variable_cost_sow")),    "грн/св."),
                    ("Оплата праці",         _fmt(g("labor_cost_sow")),             "грн/св."),
                    ("Амортизація",          _fmt(g("depreciation_sow")),           "грн/св."),
                    ("Оренда землі",         _fmt(g("land_cost_sow")),              "грн/св."),
                    ("Податки",              _fmt(g("tax_sow")),                    "грн/св."),
                    ("Змінні витрати, всього",_fmt(g("variable_costs")),            "грн"),
                ]
            elif mod == "poultry":
                prod_rows = [
                    ("Поголів'я птиці",      _fmt(g("birds_count")),           "гол."),
                    ("Цикл виробництва",     str(g("production_cycle_days") or "—"), "днів"),
                    ("Кінцева жива маса",    _fmt(g("avg_weight_end_kg")),      "кг"),
                    ("Ціна м'яса",           _fmt(g("meat_price_kg")),          "грн/кг"),
                    ("Виручка загальна",     _fmt(g("revenue")),                "грн"),
                ]
                cost_rows = [
                    ("Корми",                _fmt(g("feed_cost_bird")),              "грн/гол."),
                    ("Ветеринарія",          _fmt(g("vet_cost_bird")),               "грн/гол."),
                    ("Закупівля курчати",    _fmt(g("chick_cost_bird")),             "грн/гол."),
                    ("Інші прямі",           _fmt(g("other_variable_cost_bird")),    "грн/гол."),
                    ("Оплата праці",         _fmt(g("labor_cost_bird")),             "грн/гол."),
                    ("Амортизація",          _fmt(g("depreciation_bird")),           "грн/гол."),
                    ("Оренда землі",         _fmt(g("land_cost_bird")),              "грн/гол."),
                    ("Податки",              _fmt(g("tax_bird")),                    "грн/гол."),
                    ("Змінні витрати, всього",_fmt(g("variable_costs")),             "грн"),
                ]
            elif mod == "bees":
                prod_rows = [
                    ("Бджолосімей",           _fmt(g("colonies_count")),              "сімей"),
                    ("Мед/сім'ю",             _fmt(g("honey_yield_kg_colony")),       "кг"),
                    ("Ціна меду",             _fmt(g("honey_price_kg")),              "грн/кг"),
                    ("Віск/сім'ю",            _fmt(g("wax_yield_kg_colony")),         "кг"),
                    ("Ціна воску",            _fmt(g("wax_price_kg")),                "грн/кг"),
                    ("Прополіс/сім'ю",        _fmt(g("propolis_yield_g_colony")),     "г"),
                    ("Ціна прополісу",        _fmt(g("propolis_price_kg")),           "грн/кг"),
                    ("Роїв продано",          _fmt(g("swarms_sold")),                 "шт."),
                    ("Ціна рою",              _fmt(g("swarm_price")),                 "грн"),
                    ("Виручка загальна",      _fmt(g("revenue")),                     "грн"),
                ]
                cost_rows = [
                    ("Підгодівля (цукор)",    _fmt(g("sugar_cost_colony")),           "грн/сім."),
                    ("Ветеринарія",           _fmt(g("vet_cost_colony")),             "грн/сім."),
                    ("Тара / інвентар",       _fmt(g("packaging_cost_colony")),       "грн/сім."),
                    ("Інші прямі",            _fmt(g("other_variable_cost_colony")),  "грн/сім."),
                    ("Оплата праці",          _fmt(g("labor_cost_colony")),           "грн/сім."),
                    ("Амортизація",           _fmt(g("depreciation_colony")),         "грн/сім."),
                    ("Оренда землі",          _fmt(g("land_cost_colony")),            "грн/сім."),
                    ("Податки",               _fmt(g("tax_colony")),                  "грн/сім."),
                    ("Змінні витрати, всього", _fmt(g("variable_costs")),             "грн"),
                ]
            else:
                prod_rows = []
                cost_rows = []

            # layout: stacked vertically (full page width — side-by-side overflows A4)
            if prod_rows:
                elements.append(simple_table(prod_rows, header="Виробничі показники"))
                elements.append(Spacer(1, 0.2 * cm))
            if cost_rows:
                elements.append(Paragraph("Структура витрат", S_SUBSEC))
                elements.append(costs_table(cost_rows))
                elements.append(Spacer(1, 0.2 * cm))

            # ── extra_data: продукція, корми, культури ────────────────────────
            ed = d.get("extra_data") or {}
            if isinstance(ed, dict):
                def extra_table(title, rows, headers):
                    if not rows:
                        return
                    elements.append(Paragraph(title, S_SUBSEC))
                    trows = [list(headers)] + [list(r) for r in rows]
                    ncols = len(headers)
                    cw = [W / ncols] * ncols
                    elements.append(make_table(trows, cw,
                                               header_bg=colors.HexColor("#607D8B")))
                    elements.append(Spacer(1, 0.15 * cm))

                if mod == "crop":
                    extra_table("Структура посівних площ",
                                _extra_crop_plan(ed),
                                ("Культура", "Площа", "Од."))
                    extra_table("Основна продукція",
                                _extra_main_products(ed),
                                ("Вид продукції", "К-сть/га × Ціна", "Од."))
                    extra_table("Побічна продукція",
                                _extra_side_products(ed),
                                ("Вид продукції", "К-сть/га × Ціна", "Од."))
                    extra_table("Кормовиробництво",
                                _extra_fodder(ed),
                                ("Культура", "Площа / Врожайність", "Собів."))
                    extra_table("Сівозміна",
                                _extra_crop_rotation(ed),
                                ("Культура", "Попередник", "Позиція"))
                elif mod in ("dairy", "bulls", "swine", "poultry"):
                    extra_table("Кормовий раціон",
                                _extra_feeds(ed),
                                ("Корм", "Норма", "Джерело"))
                elif mod == "bees":
                    extra_table("Продукція пасіки",
                                _extra_bees_products(ed),
                                ("Продукт", "К-сть (кг)", "Ціна"))
                    bee_info = []
                    if ed.get("breed"):
                        bee_info.append(("Порода", ed["breed"], ""))
                    if ed.get("hive_type"):
                        bee_info.append(("Тип вуликів", ed["hive_type"], ""))
                    if ed.get("migration"):
                        bee_info.append(("Кочівка", ed["migration"], ""))
                    if ed.get("q_type"):
                        bee_info.append(("Тип меду", ed["q_type"], ""))
                    if bee_info:
                        extra_table("Параметри пасіки", bee_info,
                                    ("Параметр", "Значення", ""))

            # МД каскад
            elements.append(Paragraph("МД-каскад", S_SUBSEC))
            elements.append(gm_cascade_table(d))
            elements.append(Spacer(1, 0.3 * cm))

        doc.build(elements)
        return buffer.getvalue()


class ExcelExportService:
    """Excel export using openpyxl."""

    def export(self, module: str, data: dict[str, Any], form_name: str) -> bytes:
        try:
            import openpyxl
            from openpyxl.styles import Alignment, Font, PatternFill
        except ImportError:
            raise RuntimeError("openpyxl not installed")

        module_label = _MODULE_NAMES.get(module, module)
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = module_label  # type: ignore[union-attr]

        header_fill = PatternFill("solid", fgColor="2D6A2D")
        header_font = Font(color="FFFFFF", bold=True)

        ws["A1"] = f"АгроФорма — {module_label}"  # type: ignore[union-attr]
        ws["A1"].font = Font(size=14, bold=True)  # type: ignore[union-attr]
        ws["A2"] = form_name  # type: ignore[union-attr]

        col_rows = [("Показник", "Значення", "Одиниця")] + list(_get_rows(module, data))

        start_row = 4
        for i, row in enumerate(col_rows):
            for j, val in enumerate(row):
                cell = ws.cell(row=start_row + i, column=j + 1, value=val)  # type: ignore[union-attr]
                if i == 0:
                    cell.fill = header_fill
                    cell.font = header_font
                if j == 1 and i > 0:
                    cell.alignment = Alignment(horizontal="right")  # type: ignore[union-attr]

        ws.column_dimensions["A"].width = 38  # type: ignore[union-attr]
        ws.column_dimensions["B"].width = 16  # type: ignore[union-attr]
        ws.column_dimensions["C"].width = 10  # type: ignore[union-attr]

        buffer = io.BytesIO()
        wb.save(buffer)
        return buffer.getvalue()

    def export_crop(self, data: dict[str, Any], form_name: str = "Рослинництво") -> bytes:
        return self.export("crop", data, form_name)

    def export_farm_year(
        self,
        farm_name: str,
        year: int,
        active_modules: list[str],
        module_data: dict[str, dict[str, Any]],
    ) -> bytes:
        """Export a complete farm_year to Excel — one sheet per module + a summary sheet."""
        try:
            import openpyxl
            from openpyxl.styles import Alignment, Font, PatternFill
        except ImportError:
            raise RuntimeError("openpyxl not installed")

        wb = openpyxl.Workbook()
        wb.remove(wb.active)  # type: ignore[arg-type]

        header_fill = PatternFill("solid", fgColor="2D6A2D")
        header_font = Font(color="FFFFFF", bold=True)
        title_font = Font(size=13, bold=True)

        def _write_module_sheet(module: str, data: dict[str, Any]) -> None:
            module_label = _MODULE_NAMES.get(module, module)
            ws = wb.create_sheet(title=module_label)
            ws["A1"] = f"АгроФорма — {farm_name} ({year} рік)"
            ws["A1"].font = title_font  # type: ignore[union-attr]
            ws["A2"] = module_label
            ws["A2"].font = Font(bold=True)  # type: ignore[union-attr]

            col_rows = [("Показник", "Значення", "Одиниця")] + list(_get_rows(module, data))
            start_row = 4
            for i, row in enumerate(col_rows):
                for j, val in enumerate(row):
                    cell = ws.cell(row=start_row + i, column=j + 1, value=val)  # type: ignore[union-attr]
                    if i == 0:
                        cell.fill = header_fill
                        cell.font = header_font
                    if j == 1 and i > 0:
                        cell.alignment = Alignment(horizontal="right")  # type: ignore[union-attr]
            ws.column_dimensions["A"].width = 40  # type: ignore[union-attr]
            ws.column_dimensions["B"].width = 18  # type: ignore[union-attr]
            ws.column_dimensions["C"].width = 12  # type: ignore[union-attr]

        for module in active_modules:
            _write_module_sheet(module, module_data.get(module, {}))

        # Summary sheet
        ws_sum = wb.create_sheet(title="Зведений МД")
        ws_sum["A1"] = f"Зведений маржинальний дохід — {farm_name} ({year} рік)"  # type: ignore[union-attr]
        ws_sum["A1"].font = title_font  # type: ignore[union-attr]

        headers = ["Галузь", "Виручка", "Змінні витрати", "МД", "МД-І", "МД-ІІ", "МД-ІІІ", "Прибуток"]
        for j, h in enumerate(headers):
            cell = ws_sum.cell(row=3, column=j + 1, value=h)  # type: ignore[union-attr]
            cell.fill = header_fill
            cell.font = header_font

        for i, module in enumerate(active_modules):
            mdata = module_data.get(module, {})
            g = mdata.get
            module_label = _MODULE_NAMES.get(module, module)
            row_data = [
                module_label,
                _fmt(g("revenue")),
                _fmt(g("variable_costs")),
                _fmt(g("gm")),
                _fmt(g("gm1")),
                _fmt(g("gm2")),
                _fmt(g("gm3")),
                _fmt(g("profit")),
            ]
            for j, val in enumerate(row_data):
                ws_sum.cell(row=4 + i, column=j + 1, value=val)  # type: ignore[union-attr]

        ws_sum.column_dimensions["A"].width = 20  # type: ignore[union-attr]
        for col_letter in ["B", "C", "D", "E", "F", "G", "H"]:
            ws_sum.column_dimensions[col_letter].width = 16  # type: ignore[union-attr]

        buffer = io.BytesIO()
        wb.save(buffer)
        return buffer.getvalue()
