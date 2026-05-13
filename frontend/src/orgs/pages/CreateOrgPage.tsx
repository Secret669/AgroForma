import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

const schema = z.object({
  name: z.string().min(2, "Мінімум 2 символи"),
  type: z.string().min(1, "Оберіть тип"),
  region: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function CreateOrgPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const create = useMutation({
    mutationFn: (data: FormValues) => apiClient.post<{ id: string; slug: string }>("/orgs", data),
    onSuccess: (res) => {
      navigate(`/orgs/${res.data.id}/dashboard`);
    },
  });

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-agro-secondary mb-2">{t("org.create")}</h1>
        <p className="text-gray-500 text-sm mb-6">{t("org.createSubtitle")}</p>

        <form onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("org.name")}</label>
            <input
              {...register("name")}
              className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              placeholder={t("org.namePlaceholder")}
            />
            {errors.name && <p className="text-red-600 text-xs mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("org.type")}</label>
            <select {...register("type")} className="w-full border rounded-md px-3 py-2 text-sm">
              <option value="">{t("org.typeSelect")}</option>
              <option value="farm">{t("org.typeFarm")}</option>
              <option value="cooperative">{t("org.typeCooperative")}</option>
              <option value="enterprise">{t("org.typeEnterprise")}</option>
              <option value="education">{t("org.typeEducation")}</option>
            </select>
            {errors.type && <p className="text-red-600 text-xs mt-1">{errors.type.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("org.region")}</label>
            <input
              {...register("region")}
              className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
              placeholder={t("org.regionPlaceholder")}
            />
          </div>

          <button
            type="submit"
            disabled={create.isPending}
            className="w-full bg-agro-primary text-white py-2.5 rounded-md font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
          >
            {create.isPending ? t("common.loading") : t("org.createButton")}
          </button>
        </form>
      </div>
    </div>
  );
}
