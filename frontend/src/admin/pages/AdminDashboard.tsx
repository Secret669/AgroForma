import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface Metrics {
  total_users: number;
  total_orgs: number;
  total_forms: number;
  mau_30d: number;
  dau_1d: number;
}

export function AdminDashboard() {
  const { t } = useTranslation();
  const { data } = useQuery({
    queryKey: ["admin-metrics"],
    queryFn: async () => (await apiClient.get<Metrics>("/api/v1/admin/metrics")).data,
  });

  const cards = [
    { label: t("admin.totalUsers"), value: data?.total_users ?? "—" },
    { label: t("admin.totalOrgs"), value: data?.total_orgs ?? "—" },
    { label: t("admin.totalForms"), value: data?.total_forms ?? "—" },
    { label: t("admin.mau"), value: data?.mau_30d ?? "—" },
    { label: t("admin.dau"), value: data?.dau_1d ?? "—" },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-agro-secondary mb-6">{t("admin.title")}</h1>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <p className="text-3xl font-bold text-agro-primary">{c.value}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
