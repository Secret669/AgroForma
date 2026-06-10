import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

const schema = z.object({
  name: z.string().min(2),
  region: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function OrgSettingsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: org } = useQuery({
    queryKey: ["org", orgId],
    queryFn: async () => (await apiClient.get<{ id: string; name: string; region: string }>(`/api/v1/orgs/${orgId}`)).data,
  });

  const { register, handleSubmit } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: org ? { name: org.name, region: org.region ?? "" } : undefined,
  });

  const update = useMutation({
    mutationFn: (data: FormValues) => apiClient.patch(`/api/v1/orgs/${orgId}`, data),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["org", orgId] }),
  });

  const del = useMutation({
    mutationFn: () => apiClient.delete(`/api/v1/orgs/${orgId}`),
    onSuccess: () => navigate("/dashboard"),
  });

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-agro-secondary mb-6">{t("nav.settings")}</h1>

      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">{t("org.name")}</h2>
        <form onSubmit={handleSubmit((v) => update.mutate(v as FormValues))} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("org.name")}</label>
            <input
              {...register("name")}
              className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("org.region")}</label>
            <input
              {...register("region")}
              className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
            />
          </div>
          <button
            type="submit"
            disabled={update.isPending}
            className="px-4 py-2 bg-agro-primary text-white rounded-md text-sm hover:bg-green-800 disabled:opacity-50"
          >
            {update.isPending ? t("common.loading") : t("common.confirm")}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-lg border border-red-200 p-6">
        <h2 className="text-lg font-semibold text-red-700 mb-2">{t("org.dangerZone")}</h2>
        <p className="text-sm text-gray-500 mb-4">{t("org.deleteWarning")}</p>
        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700"
          >
            {t("org.delete")}
          </button>
        ) : (
          <div className="flex gap-3">
            <button
              onClick={() => del.mutate()}
              disabled={del.isPending}
              className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700 disabled:opacity-50"
            >
              {t("org.confirmDelete")}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="px-4 py-2 border rounded-md text-sm">
              {t("common.cancel")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
