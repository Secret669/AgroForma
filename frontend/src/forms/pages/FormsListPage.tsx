import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface FormRow {
  id: string;
  name: string;
  module: string;
  status: string;
  year: number;
}

const MODULES = ["crop", "dairy", "bulls", "swine", "poultry", "bees"] as const;

export function FormsListPage() {
  const { orgId, module } = useParams<{ orgId: string; module?: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newModule, setNewModule] = useState(module ?? "crop");
  const [newYear, setNewYear] = useState(new Date().getFullYear());

  const { data, isLoading } = useQuery({
    queryKey: ["forms", orgId, module],
    queryFn: async () => {
      const params: Record<string, string> = { org_id: orgId! };
      if (module) params.module = module;
      return (await apiClient.get<FormRow[]>("/api/v1/forms", { params })).data;
    },
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.post<FormRow>("/api/v1/forms", { org_id: orgId, module: newModule, name: newName, year: newYear }),
    onSuccess: (res) => {
      setShowCreate(false);
      void qc.invalidateQueries({ queryKey: ["forms", orgId] });
      navigate(`/orgs/${orgId}/forms/${res.data.id}`);
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/forms/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["forms", orgId] }),
  });

  const statusColor: Record<string, string> = {
    draft: "bg-yellow-100 text-yellow-700",
    final: "bg-green-100 text-green-700",
    archived: "bg-gray-100 text-gray-500",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-agro-secondary">{t("forms.title")}</h1>
        <button
          className="px-4 py-2 bg-agro-primary text-white rounded-md text-sm hover:bg-green-800"
          onClick={() => setShowCreate(true)}
        >
          + {t("forms.create")}
        </button>
      </div>

      {isLoading ? (
        <div className="text-gray-500">{t("common.loading")}</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("forms.name")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("forms.module")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("forms.year")}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">{t("forms.status")}</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {data?.map((f) => (
                <tr
                  key={f.id}
                  className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                  onClick={() => navigate(`/orgs/${orgId}/forms/${f.id}`)}
                >
                  <td className="px-4 py-3 font-medium">{f.name}</td>
                  <td className="px-4 py-3 text-gray-500 capitalize">{f.module}</td>
                  <td className="px-4 py-3 text-gray-500">{f.year}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusColor[f.status] ?? ""}`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="text-red-500 text-xs hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(t("forms.deleteConfirm"))) del.mutate(f.id);
                      }}
                    >
                      {t("common.delete")}
                    </button>
                  </td>
                </tr>
              ))}
              {data?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">{t("forms.empty")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-bold mb-4">{t("forms.createTitle")}</h2>
            <input
              placeholder={t("forms.namePlaceholder")}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-agro-primary"
            />
            <select
              value={newModule}
              onChange={(e) => setNewModule(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mb-3"
            >
              {MODULES.map((m) => (
                <option key={m} value={m}>{t(`modules.${m}`)}</option>
              ))}
            </select>
            <input
              type="number"
              value={newYear}
              onChange={(e) => setNewYear(Number(e.target.value))}
              className="w-full border rounded-md px-3 py-2 text-sm mb-4"
              min={2020}
              max={2035}
            />
            <div className="flex gap-3 justify-end">
              <button className="px-4 py-2 text-sm text-gray-600 border rounded-md" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </button>
              <button
                className="px-4 py-2 text-sm bg-agro-primary text-white rounded-md disabled:opacity-50"
                disabled={!newName || create.isPending}
                onClick={() => create.mutate()}
              >
                {t("common.create")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
