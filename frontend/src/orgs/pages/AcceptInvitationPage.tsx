import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/useAuth";
import apiClient from "../../api/client";

export function AcceptInvitationPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const token = params.get("token") ?? "";
  const [accepted, setAccepted] = useState(false);

  const accept = useMutation({
    mutationFn: () => apiClient.post("/api/v1/orgs/invitations/accept", { token }),
    onSuccess: () => {
      setAccepted(true);
      setTimeout(() => navigate("/dashboard"), 2000);
    },
  });

  useEffect(() => {
    if (!token) navigate("/");
  }, [token, navigate]);

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md text-center">
          <h2 className="text-xl font-bold mb-4">{t("invite.loginRequired")}</h2>
          <p className="text-gray-500 mb-6">{t("invite.loginToAccept")}</p>
          <button
            onClick={() => navigate(`/login?redirect=/invitations/accept?token=${token}`)}
            className="w-full bg-agro-primary text-white py-2.5 rounded-md font-semibold text-sm"
          >
            {t("auth.login")}
          </button>
        </div>
      </div>
    );
  }

  if (accepted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <div className="text-5xl mb-4">✓</div>
          <h2 className="text-xl font-bold text-agro-primary">{t("invite.accepted")}</h2>
          <p className="text-gray-500 mt-2">{t("invite.redirecting")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md text-center">
        <h2 className="text-xl font-bold mb-4">{t("invite.title")}</h2>
        <p className="text-gray-500 mb-6">{t("invite.description")}</p>
        {accept.isError && (
          <p className="text-red-600 text-sm mb-4">{t("invite.error")}</p>
        )}
        <button
          onClick={() => accept.mutate()}
          disabled={accept.isPending}
          className="w-full bg-agro-primary text-white py-2.5 rounded-md font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
        >
          {accept.isPending ? t("common.loading") : t("invite.accept")}
        </button>
      </div>
    </div>
  );
}
