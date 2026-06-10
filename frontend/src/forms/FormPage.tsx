import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../api/client";
import { CropFormPage } from "./crop/CropFormPage";
import { DairyFormPage } from "./dairy/DairyFormPage";
import { BullsFormPage } from "./bulls/BullsFormPage";
import { SwineFormPage } from "./swine/SwineFormPage";
import { PoultryFormPage } from "./poultry/PoultryFormPage";
import { BeesFormPage } from "./bees/BeesFormPage";

interface FormMeta {
  id: string;
  name: string;
  module: string;
  status: string;
  year: number;
}

export function FormPage() {
  const { formId } = useParams<{ formId: string }>();
  const { t } = useTranslation();

  const { data: form, isLoading } = useQuery({
    queryKey: ["form-meta", formId],
    queryFn: async () => (await apiClient.get<FormMeta>(`/api/v1/forms/${formId}`)).data,
    enabled: !!formId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-500">{t("common.loading")}</p>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-500">{t("errors.notFound")}</p>
      </div>
    );
  }

  switch (form.module) {
    case "crop":    return <CropFormPage />;
    case "dairy":   return <DairyFormPage />;
    case "bulls":   return <BullsFormPage />;
    case "swine":   return <SwineFormPage />;
    case "poultry": return <PoultryFormPage />;
    case "bees":    return <BeesFormPage />;
    default:
      return (
        <div className="flex items-center justify-center min-h-screen">
          <p className="text-gray-500">{t("errors.notFound")}</p>
        </div>
      );
  }
}
