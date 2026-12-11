import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './hooks/useAuth'
import AppShell from './components/layout/AppShell'
import LoadingScreen from './components/common/LoadingScreen'
import ProtectedRoute from './routes/ProtectedRoute'
import RoleProtectedRoute from './routes/RoleProtectedRoute'
import './App.css'

const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))
const AccountStatusPage = lazy(() => import('./pages/auth/AccountStatusPage'))
const DashboardPage = lazy(() => import('./pages/dashboards/DashboardPage'))
const ApprovalsPage = lazy(() => import('./pages/admin/ApprovalsPage'))
const UsersPage = lazy(() => import('./pages/admin/UsersPage'))
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'))
const CampusStructureExplorerPage = lazy(() => import('./pages/structure/CampusStructureExplorerPage'))
const StructureManagementPage = lazy(() => import('./pages/structure/StructureManagementPage'))

const roles = [
  'super_admin',
  'campus_admin',
  'department_head',
  'resource_manager',
  'lecturer',
  'student',
  'maintenance_technician',
  'security_officer',
]
const adminRoles = ['super_admin', 'campus_admin']
const structureManagerRoles = [...adminRoles, 'resource_manager']

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen label="Loading your campus workspace" />
  return <Navigate to={user ? `/dashboard/${user.role}` : '/login'} replace />
}

function DashboardRoute() {
  const { role } = useParams()
  return (
    <RoleProtectedRoute roles={roles.includes(role) ? [role] : []}>
      <DashboardPage />
    </RoleProtectedRoute>
  )
}

function UnauthorizedPage() {
  return (
    <section className="panel message-panel">
      <p className="page-eyebrow">ACCESS RESTRICTED</p>
      <h1>You do not have access to this page.</h1>
      <p>Your current campus role does not allow this action.</p>
    </section>
  )
}

function NotFoundPage() {
  return (
    <section className="panel message-panel">
      <p className="page-eyebrow">404 - PAGE NOT FOUND</p>
      <h1>This page is not available.</h1>
      <p>Check the address or return to your campus dashboard.</p>
    </section>
  )
}

function WorkspaceRoutes() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading your campus workspace" />}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/account/pending" element={<AccountStatusPage pending />} />
        <Route path="/account/status" element={<AccountStatusPage />} />
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/dashboard" element={<HomeRedirect />} />
          <Route path="/dashboard/:role" element={<DashboardRoute />} />
          <Route path="/admin/approvals" element={<RoleProtectedRoute roles={adminRoles}><ApprovalsPage /></RoleProtectedRoute>} />
          <Route path="/admin/users" element={<RoleProtectedRoute roles={adminRoles}><UsersPage /></RoleProtectedRoute>} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/structure/explorer" element={<CampusStructureExplorerPage />} />
          <Route path="/structure/manage" element={<RoleProtectedRoute roles={structureManagerRoles}><StructureManagementPage /></RoleProtectedRoute>} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <WorkspaceRoutes />
        <ToastContainer position="bottom-right" autoClose={3500} newestOnTop closeOnClick theme="light" />
      </BrowserRouter>
    </AuthProvider>
  )
}
