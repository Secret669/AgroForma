import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  email_verified: boolean;
  last_login_at: string | null;
  created_at: string;
}

export function AdminUsersPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await apiClient.get<UserRow[]>("/api/v1/admin/users")).data,
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-agro-secondary mb-6">{t("admin.users")}</h1>
      {isLoading ? (
        <div className="text-gray-500">{t("common.loading")}</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.name")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.email")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.verified")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.lastLogin")}</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((u) => (
                <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{u.full_name}</td>
                  <td className="px-4 py-3 text-gray-500">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${u.email_verified ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                    >
                      {u.email_verified ? t("common.yes") : t("common.no")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString("uk-UA") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
