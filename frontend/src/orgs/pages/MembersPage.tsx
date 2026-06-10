import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apiClient from "../../api/client";

interface Member {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  joined_at: string;
}

export function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("editor");
  const [showInvite, setShowInvite] = useState(false);

  const { data } = useQuery({
    queryKey: ["org-members", orgId],
    queryFn: async () => (await apiClient.get<Member[]>(`/api/v1/orgs/${orgId}/members`)).data,
  });

  const invite = useMutation({
    mutationFn: (body: { email: string; role: string }) =>
      apiClient.post(`/api/v1/orgs/${orgId}/invite`, body),
    onSuccess: () => {
      setShowInvite(false);
      setInviteEmail("");
      void qc.invalidateQueries({ queryKey: ["org-members", orgId] });
    },
  });

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-agro-secondary">{t("members.title")}</h1>
        <button
          className="px-4 py-2 bg-agro-primary text-white rounded-md text-sm hover:bg-green-800"
          onClick={() => setShowInvite(true)}
        >
          {t("members.invite")}
        </button>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.name")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("user.email")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("members.role")}</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">{t("members.joined")}</th>
            </tr>
          </thead>
          <tbody>
            {data?.map((m) => (
              <tr key={m.user_id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{m.full_name}</td>
                <td className="px-4 py-3 text-gray-500">{m.email}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">{m.role}</span>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(m.joined_at).toLocaleDateString("uk-UA")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showInvite && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-bold mb-4">{t("members.inviteTitle")}</h2>
            <input
              type="email"
              placeholder={t("user.email")}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-agro-primary"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mb-4"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
            </select>
            <div className="flex gap-3 justify-end">
              <button
                className="px-4 py-2 text-sm text-gray-600 border rounded-md"
                onClick={() => setShowInvite(false)}
              >
                {t("common.cancel")}
              </button>
              <button
                className="px-4 py-2 text-sm bg-agro-primary text-white rounded-md"
                onClick={() => invite.mutate({ email: inviteEmail, role: inviteRole })}
              >
                {t("members.sendInvite")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
