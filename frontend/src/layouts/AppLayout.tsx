import { Link, useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/useAuth";
import { OfflineIndicator } from "../components/OfflineIndicator";
import { useOrgRole } from "../orgs/hooks/useOrgRole";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { t } = useTranslation();
  const { orgId } = useParams<{ orgId: string }>();
  const { user, logout } = useAuth();
  const orgRole = useOrgRole(orgId);
  const canSeeAudit = orgRole === "owner" || orgRole === "admin" || orgRole === "platform_admin";
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <OfflineIndicator />

      {/* Sidebar */}
      <aside className="w-64 bg-agro-secondary text-white flex flex-col shrink-0">
        <div className="p-4 border-b border-white/10">
          <Link to="/dashboard" className="text-xl font-bold tracking-tight">
            АгроФорма
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <Link
            to={orgId ? `/orgs/${orgId}/dashboard` : "/dashboard"}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
          >
            📊 {t("nav.dashboard")}
          </Link>

          {/* Farms accordion */}
          {orgId && (
            <Link
              to={`/orgs/${orgId}/farms`}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
            >
              🌱 Господарства
            </Link>
          )}

          {orgId && (
            <>
              <div className="pt-3 pb-1">
                <p className="px-3 text-xs font-semibold text-white/50 uppercase tracking-wider">
                  {t("nav.settings")}
                </p>
              </div>
              <Link
                to={`/orgs/${orgId}/members`}
                className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
              >
                👥 {t("members.title")}
              </Link>
              <Link
                to={`/orgs/${orgId}/settings`}
                className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
              >
                ⚙️ Налаштування
              </Link>
              {canSeeAudit && (
                <Link
                  to={`/orgs/${orgId}/audit`}
                  className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
                >
                  📋 {t("nav.auditLog")}
                </Link>
              )}
            </>
          )}
        </nav>

        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-2 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-agro-primary flex items-center justify-center text-sm font-bold">
              {user?.email?.[0]?.toUpperCase() ?? "?"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.email}</p>
            </div>
            <button onClick={handleLogout} className="text-white/60 hover:text-white text-xs">
              {t("auth.logout")}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
