import { Link, useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/useAuth";
import { OfflineIndicator } from "../components/OfflineIndicator";

const MODULE_ICONS: Record<string, string> = {
  crop: "🌾",
  dairy: "🐄",
  bulls: "🐂",
  swine: "🐖",
  poultry: "🐔",
  bees: "🐝",
};

const MODULES = ["crop", "dairy", "bulls", "swine", "poultry", "bees"];

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { t } = useTranslation();
  const { orgId } = useParams<{ orgId: string }>();
  const { user, logout } = useAuth();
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
            АгроФорма 2.0
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <Link
            to={orgId ? `/orgs/${orgId}/dashboard` : "/dashboard"}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
          >
            📊 {t("nav.dashboard")}
          </Link>

          <div className="pt-3 pb-1">
            <p className="px-3 text-xs font-semibold text-white/50 uppercase tracking-wider">{t("nav.forms")}</p>
          </div>
          {MODULES.map((mod) => (
            <Link
              key={mod}
              to={orgId ? `/orgs/${orgId}/forms?module=${mod}` : "#"}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
            >
              {MODULE_ICONS[mod]} {t(`modules.${mod}`)}
            </Link>
          ))}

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
                to={`/orgs/${orgId}/audit`}
                className="flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-white/10"
              >
                📋 {t("nav.auditLog")}
              </Link>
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
