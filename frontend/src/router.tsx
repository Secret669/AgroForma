import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { RequireAdmin } from './auth/RequireAdmin'

const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })))
const LoginPage = lazy(() => import('./auth/pages/LoginPage').then(m => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('./auth/pages/RegisterPage').then(m => ({ default: m.RegisterPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })))
const CreateOrgPage = lazy(() => import('./orgs/pages/CreateOrgPage').then(m => ({ default: m.CreateOrgPage })))
const MembersPage = lazy(() => import('./orgs/pages/MembersPage').then(m => ({ default: m.MembersPage })))
const AuditLogPage = lazy(() => import('./orgs/pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })))
const AcceptInvitationPage = lazy(() => import('./orgs/pages/AcceptInvitationPage').then(m => ({ default: m.AcceptInvitationPage })))
const FormsListPage = lazy(() => import('./forms/pages/FormsListPage').then(m => ({ default: m.FormsListPage })))
const FormPage = lazy(() => import('./forms/FormPage').then(m => ({ default: m.FormPage })))
const AdminDashboard = lazy(() => import('./admin/pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })))
const AdminOrgsPage = lazy(() => import('./admin/pages/AdminOrgsPage').then(m => ({ default: m.AdminOrgsPage })))
const AdminUsersPage = lazy(() => import('./admin/pages/AdminUsersPage').then(m => ({ default: m.AdminUsersPage })))
const OrgSettingsPage = lazy(() => import('./orgs/pages/OrgSettingsPage').then(m => ({ default: m.OrgSettingsPage })))
const HoneyQualityPage = lazy(() => import('./forms/bees/HoneyQualityPage').then(m => ({ default: m.HoneyQualityPage })))
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })))
const ForgotPasswordPage = lazy(() => import('./auth/pages/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./auth/pages/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })))
const VerifyEmailPage = lazy(() => import('./auth/pages/VerifyEmailPage').then(m => ({ default: m.VerifyEmailPage })))

// New farm/workspace routes
const FarmsListPage = lazy(() => import('./farms/pages/FarmsListPage').then(m => ({ default: m.FarmsListPage })))
const WorkspacePage = lazy(() => import('./farm-years/pages/WorkspacePage').then(m => ({ default: m.WorkspacePage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })))

const Loading = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-agro-primary" />
  </div>
)

const S = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>
const auth = (el: React.ReactNode) => <RequireAuth>{S(el)}</RequireAuth>
const admin = (el: React.ReactNode) => <RequireAdmin>{S(el)}</RequireAdmin>

export const router = createBrowserRouter([
  { path: '/', element: S(<HomePage />) },
  { path: '/login', element: S(<LoginPage />) },
  { path: '/register', element: S(<RegisterPage />) },
  { path: '/invitations/accept', element: S(<AcceptInvitationPage />) },
  { path: '/forgot-password', element: S(<ForgotPasswordPage />) },
  { path: '/reset-password', element: S(<ResetPasswordPage />) },
  { path: '/verify-email', element: S(<VerifyEmailPage />) },
  { path: '/legal/:page', element: S(<LegalPage />) },
  { path: '/orgs/new', element: auth(<CreateOrgPage />) },
  { path: '/dashboard', element: auth(<DashboardPage />) },
  { path: '/orgs/:orgId/dashboard', element: auth(<DashboardPage />) },
  { path: '/orgs/:orgId/members', element: auth(<MembersPage />) },
  { path: '/orgs/:orgId/audit', element: auth(<AuditLogPage />) },
  { path: '/orgs/:orgId/forms', element: auth(<FormsListPage />) },
  { path: '/orgs/:orgId/forms/:formId', element: auth(<FormPage />) },
  { path: '/orgs/:orgId/settings', element: auth(<OrgSettingsPage />) },
  { path: '/orgs/:orgId/honey-quality', element: auth(<HoneyQualityPage />) },
  // Farm/workspace routes
  { path: '/orgs/:orgId/farms', element: auth(<FarmsListPage />) },
  { path: '/farms/:farmId/years/:yearId', element: auth(<WorkspacePage />) },
  { path: '/forms/:formId', element: auth(<WorkspacePage />) },
  { path: '/profile', element: auth(<ProfilePage />) },
  { path: '/admin', element: admin(<AdminDashboard />) },
  { path: '/admin/orgs', element: admin(<AdminOrgsPage />) },
  { path: '/admin/users', element: admin(<AdminUsersPage />) },
  { path: '*', element: S(<NotFoundPage />) },
])
