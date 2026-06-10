import { useState } from "react";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface ExportMenuProps {
  formId: string;
}

export function ExportMenu({ formId }: ExportMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<"pdf" | "xlsx" | null>(null);

  const downloadFile = async (format: "pdf" | "xlsx") => {
    setLoading(format);
    setOpen(false);
    try {
      const res = await apiClient.get(`/api/v1/forms/${formId}/export/${format}`, {
        responseType: "blob",
      });
      const mimeType =
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const blob = new Blob([res.data as BlobPart], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `agroforma_${formId}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="px-4 py-2 text-sm font-medium bg-agro-primary text-white rounded-md hover:bg-green-800 disabled:opacity-50"
        disabled={loading !== null}
      >
        {loading ? t("export.loading") : t("export.button")} ▾
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-40 bg-white border border-gray-200 rounded-md shadow-lg z-10">
          <button
            className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
            onClick={() => downloadFile("pdf")}
          >
            PDF
          </button>
          <button
            className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
            onClick={() => downloadFile("xlsx")}
          >
            Excel (.xlsx)
          </button>
        </div>
      )}
    </div>
  );
}
