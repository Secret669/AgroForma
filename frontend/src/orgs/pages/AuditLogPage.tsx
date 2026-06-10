import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface AuditEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string;
  user_id: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown>;
  ip: string | null;
  created_at: string;
}

export function AuditLogPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const limit = 50;

  const { data, isLoading } = useQuery({
    queryKey: ["audit-log", orgId, offset],
    queryFn: async () => {
      const res = await apiClient.get<AuditEntry[]>(`/api/v1/orgs/${orgId}/audit-log`, {
        params: { limit, offset },
      });
      return res.data;
    },
  });

  if (isLoading) {
    return <div className="p-8 text-gray-500">{t("common.loading")}</div>;
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-agro-secondary mb-6">{t("audit.title")}</h1>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("audit.timestamp")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("audit.action")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("audit.entity")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("audit.user")}</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {data?.map((entry) => (
              <>
                <tr
                  key={entry.id}
                  className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}
                >
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(entry.created_at).toLocaleString("uk-UA")}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {entry.entity_type} <span className="text-gray-400 text-xs">{entry.entity_id?.slice(0, 8)}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{entry.user_id?.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{expanded === entry.id ? "▲" : "▼"}</td>
                </tr>
                {expanded === entry.id && (
                  <tr key={`${entry.id}-detail`} className="bg-gray-50">
                    <td colSpan={5} className="px-4 py-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-semibold text-gray-500 mb-1">Before</p>
                          <pre className="text-xs bg-white p-2 rounded border overflow-auto max-h-32">
                            {JSON.stringify(entry.before, null, 2) ?? "—"}
                          </pre>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-gray-500 mb-1">After</p>
                          <pre className="text-xs bg-white p-2 rounded border overflow-auto max-h-32">
                            {JSON.stringify(entry.after, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex gap-3 mt-4 justify-end">
        <button
          className="px-3 py-1.5 text-sm border rounded disabled:opacity-50"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - limit))}
        >
          ← {t("common.prev")}
        </button>
        <button
          className="px-3 py-1.5 text-sm border rounded disabled:opacity-50"
          disabled={(data?.length ?? 0) < limit}
          onClick={() => setOffset(offset + limit)}
        >
          {t("common.next")} →
        </button>
      </div>
    </div>
  );
}
