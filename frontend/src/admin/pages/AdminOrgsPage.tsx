import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  type: string;
  created_at: string;
}

export function AdminOrgsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-orgs"],
    queryFn: async () => (await apiClient.get<OrgRow[]>("/api/v1/admin/orgs")).data,
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-agro-secondary mb-6">{t("admin.orgs")}</h1>
      {isLoading ? (
        <div className="text-gray-500">{t("common.loading")}</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">ID</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("org.name")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("org.type")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("common.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((o) => (
                <tr key={o.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 text-xs font-mono">{o.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 font-medium">{o.name}</td>
                  <td className="px-4 py-3 text-gray-500">{o.type}</td>
                  <td className="px-4 py-3 text-gray-500">{new Date(o.created_at).toLocaleDateString("uk-UA")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
