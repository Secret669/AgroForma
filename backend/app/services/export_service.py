"""PDF and Excel export service for АгроФорма forms."""
from __future__ import annotations

import io
from decimal import Decimal
from typing import Any


def _fmt(v: Any) -> str:
    if isinstance(v, Decimal):
        return f"{v:,.2f}"
    return str(v)


class PDFExportService:
    """Server-side PDF generation using reportlab."""

    def export_crop(self, data: dict[str, Any], form_name: str = "Рослинництво") -> bytes:
        try:
            from reportlab.lib import colors
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet
            from reportlab.lib.units import cm
            from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
        except ImportError:
            raise RuntimeError("reportlab not installed")

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
        styles = getSampleStyleSheet()
        elements = []

        # Title
        elements.append(Paragraph(f"<b>АгроФорма 2.0 — {form_name}</b>", styles["Title"]))
        elements.append(Paragraph(f"Культура: {data.get('crop_name', '')}", styles["Normal"]))
        elements.append(Spacer(1, 0.5 * cm))

        # Data table
        rows = [
            ["Показник", "Значення", "Одиниця"],
            ["Площа", _fmt(data.get("area_ha", 0)), "га"],
            ["Врожайність", _fmt(data.get("yield_main_qha", 0)), "ц/га"],
            ["Ціна", _fmt(data.get("price_main", 0)), "грн/ц"],
            ["Виручка", _fmt(data.get("revenue", 0)), "грн"],
            ["МД", _fmt(data.get("gm", 0)), "грн"],
            ["МД-І", _fmt(data.get("gm1", 0)), "грн"],
            ["МД-ІІ", _fmt(data.get("gm2", 0)), "грн"],
            ["МД-ІІІ", _fmt(data.get("gm3", 0)), "грн"],
            ["Прибуток", _fmt(data.get("profit", 0)), "грн"],
        ]

        table = Table(rows, colWidths=[8 * cm, 5 * cm, 3 * cm])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2D6A2D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f5")]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cccccc")),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ]))
        elements.append(table)

        doc.build(elements)
        return buffer.getvalue()


class ExcelExportService:
    """Excel export using openpyxl."""

    def export_crop(self, data: dict[str, Any], form_name: str = "Рослинництво") -> bytes:
        try:
            import openpyxl
            from openpyxl.styles import Alignment, Font, PatternFill
        except ImportError:
            raise RuntimeError("openpyxl not installed")

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Рослинництво"  # type: ignore[union-attr]

        header_fill = PatternFill("solid", fgColor="2D6A2D")
        header_font = Font(color="FFFFFF", bold=True)

        # Header
        ws["A1"] = "АгроФорма 2.0 — Маржинальний дохід"  # type: ignore[union-attr]
        ws["A1"].font = Font(size=14, bold=True)  # type: ignore[union-attr]
        ws["A2"] = f"Культура: {data.get('crop_name', '')}"  # type: ignore[union-attr]

        # Data
        rows = [
            ("Показник", "Значення", "Одиниця"),
            ("Площа, га", data.get("area_ha"), "га"),
            ("Врожайність, ц/га", data.get("yield_main_qha"), "ц/га"),
            ("Ціна, грн/ц", data.get("price_main"), "грн/ц"),
            ("Виручка, грн", data.get("revenue"), "грн"),
            ("Змінні витрати/га", data.get("variable_costs_ha"), "грн/га"),
            ("МД (Валовий маржинальний дохід)", data.get("gm"), "грн"),
            ("МД-І (мінус праця)", data.get("gm1"), "грн"),
            ("МД-ІІ (мінус амортизація)", data.get("gm2"), "грн"),
            ("МД-ІІІ (мінус оренда)", data.get("gm3"), "грн"),
            ("Прибуток", data.get("profit"), "грн"),
        ]

        start_row = 4
        for i, row in enumerate(rows):
            for j, val in enumerate(row):
                cell = ws.cell(row=start_row + i, column=j + 1, value=val)  # type: ignore[union-attr]
                if i == 0:
                    cell.fill = header_fill
                    cell.font = header_font
                if j == 1 and i > 0:
                    cell.number_format = "#,##0.00"
                    cell.alignment = Alignment(horizontal="right")

        # Column widths
        ws.column_dimensions["A"].width = 35  # type: ignore[union-attr]
        ws.column_dimensions["B"].width = 15  # type: ignore[union-attr]
        ws.column_dimensions["C"].width = 10  # type: ignore[union-attr]

        buffer = io.BytesIO()
        wb.save(buffer)
        return buffer.getvalue()
