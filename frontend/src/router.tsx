import { createBrowserRouter } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { LoginPage } from './auth/pages/LoginPage'
import { RegisterPage } from './auth/pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { CreateOrgPage } from './orgs/pages/CreateOrgPage'
import { MembersPage } from './orgs/pages/MembersPage'
import { AuditLogPage } from './orgs/pages/AuditLogPage'
import { AcceptInvitationPage } from './orgs/pages/AcceptInvitationPage'
import { FormsListPage } from './forms/pages/FormsListPage'
import { CropFormPage } from './forms/crop/CropFormPage'
import { AdminDashboard } from './admin/pages/AdminDashboard'
import { AdminOrgsPage } from './admin/pages/AdminOrgsPage'
import { AdminUsersPage } from './admin/pages/AdminUsersPage'
import { OrgSettingsPage } from './orgs/pages/OrgSettingsPage'

const auth = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/invitations/accept', element: <AcceptInvitationPage /> },
  { path: '/orgs/new', element: auth(<CreateOrgPage />) },
  {
    path: '/dashboard',
    element: auth(<DashboardPage />),
  },
  {
    path: '/orgs/:orgId/dashboard',
    element: auth(<DashboardPage />),
  },
  {
    path: '/orgs/:orgId/members',
    element: auth(<MembersPage />),
  },
  {
    path: '/orgs/:orgId/audit',
    element: auth(<AuditLogPage />),
  },
  {
    path: '/orgs/:orgId/forms',
    element: auth(<FormsListPage />),
  },
  {
    path: '/orgs/:orgId/forms/:formId',
    element: auth(<CropFormPage />),
  },
  {
    path: '/orgs/:orgId/settings',
    element: auth(<OrgSettingsPage />),
  },
  {
    path: '/admin',
    element: auth(<AdminDashboard />),
  },
  {
    path: '/admin/orgs',
    element: auth(<AdminOrgsPage />),
  },
  {
    path: '/admin/users',
    element: auth(<AdminUsersPage />),
  },
  { path: '*', element: <NotFoundPage /> },
])
