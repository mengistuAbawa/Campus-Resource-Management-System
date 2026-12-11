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
const ResourceDashboardPage = lazy(() => import('./pages/resources/ResourceDashboardPage'))
const ResourcesPage = lazy(() => import('./pages/resources/ResourcesPage'))
const ResourceCategoriesPage = lazy(() => import('./pages/resources/ResourceCategoriesPage'))
const ResourceAssignmentsPage = lazy(() => import('./pages/resources/ResourceAssignmentsPage'))
const InventoryPage = lazy(() => import('./pages/resources/InventoryPage'))
const AuditLogsPage = lazy(() => import('./pages/admin/AuditLogsPage'))
const RolesPermissionsPage = lazy(() => import('./pages/admin/RolesPermissionsPage'))
const SuperAdminReportsPage = lazy(() => import('./pages/admin/SuperAdminReportsPage'))
const SuperAdminOperationsPage = lazy(() => import('./pages/admin/SuperAdminOperationsPage'))
const SystemSettingsPage = lazy(() => import('./pages/admin/SystemSettingsPage'))
const DepartmentHeadDashboard = lazy(() => import('./pages/dashboards/DepartmentHeadDashboard'))
const ResourceManagerDashboard = lazy(() => import('./pages/dashboards/ResourceManagerDashboard'))
const StudentDashboard = lazy(() => import('./pages/dashboards/StudentDashboard'))
const MaintenanceDashboard = lazy(() => import('./pages/dashboards/MaintenanceDashboard'))
const SecurityDashboard = lazy(() => import('./pages/dashboards/SecurityDashboard'))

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
const resourceManagerRoles = [...adminRoles, 'resource_manager', 'department_head']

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
          <Route path="/department/overview" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="overview" /></RoleProtectedRoute>} />
          <Route path="/department/information" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="information" /></RoleProtectedRoute>} />
          <Route path="/department/staff" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="staff" /></RoleProtectedRoute>} />
          <Route path="/department/students" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="students" /></RoleProtectedRoute>} />
          <Route path="/department/resources" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="resources" /></RoleProtectedRoute>} />
          <Route path="/department/requests" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="requests" /></RoleProtectedRoute>} />
          <Route path="/department/bookings" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="bookings" /></RoleProtectedRoute>} />
          <Route path="/department/rooms" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="rooms" /></RoleProtectedRoute>} />
          <Route path="/department/maintenance" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="maintenance" /></RoleProtectedRoute>} />
          <Route path="/department/reports" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="reports" /></RoleProtectedRoute>} />
          <Route path="/department/notifications" element={<RoleProtectedRoute roles={['department_head']}><DepartmentHeadDashboard section="notifications" /></RoleProtectedRoute>} />
          <Route path="/student/overview" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="overview" /></RoleProtectedRoute>} />
          <Route path="/student/resources" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="resources" /></RoleProtectedRoute>} />
          <Route path="/student/rooms" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="rooms" /></RoleProtectedRoute>} />
          <Route path="/student/laboratories" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="laboratories" /></RoleProtectedRoute>} />
          <Route path="/student/facilities" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="facilities" /></RoleProtectedRoute>} />
          <Route path="/student/book-room" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="book-room" /></RoleProtectedRoute>} />
          <Route path="/student/equipment" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="equipment" /></RoleProtectedRoute>} />
          <Route path="/student/bookings" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="bookings" /></RoleProtectedRoute>} />
          <Route path="/student/assignments" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="assignments" /></RoleProtectedRoute>} />
          <Route path="/student/history" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="history" /></RoleProtectedRoute>} />
          <Route path="/student/notifications" element={<RoleProtectedRoute roles={['student']}><StudentDashboard section="notifications" /></RoleProtectedRoute>} />
          <Route path="/maintenance/overview" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="overview" /></RoleProtectedRoute>} />
          <Route path="/maintenance/assigned" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="assigned" /></RoleProtectedRoute>} />
          <Route path="/maintenance/requests" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="requests" /></RoleProtectedRoute>} />
          <Route path="/maintenance/report" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="report" /></RoleProtectedRoute>} />
          <Route path="/maintenance/progress" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="progress" /></RoleProtectedRoute>} />
          <Route path="/maintenance/completed" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="completed" /></RoleProtectedRoute>} />
          <Route path="/maintenance/history" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="history" /></RoleProtectedRoute>} />
          <Route path="/maintenance/schedule" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="schedule" /></RoleProtectedRoute>} />
          <Route path="/maintenance/notifications" element={<RoleProtectedRoute roles={['maintenance_technician']}><MaintenanceDashboard section="notifications" /></RoleProtectedRoute>} />
          <Route path="/security/overview" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="overview" /></RoleProtectedRoute>} />
          <Route path="/security/today" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="today" /></RoleProtectedRoute>} />
          <Route path="/security/verification" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="verification" /></RoleProtectedRoute>} />
          <Route path="/security/rooms" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="rooms" /></RoleProtectedRoute>} />
          <Route path="/security/logs" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="logs" /></RoleProtectedRoute>} />
          <Route path="/security/checkin" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="checkin" /></RoleProtectedRoute>} />
          <Route path="/security/checkout" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="checkout" /></RoleProtectedRoute>} />
          <Route path="/security/incidents" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="incidents" /></RoleProtectedRoute>} />
          <Route path="/security/notifications" element={<RoleProtectedRoute roles={['security_officer']}><SecurityDashboard section="notifications" /></RoleProtectedRoute>} />
          <Route path="/admin/approvals" element={<RoleProtectedRoute roles={adminRoles}><ApprovalsPage /></RoleProtectedRoute>} />
          <Route path="/admin/users" element={<RoleProtectedRoute roles={adminRoles}><UsersPage /></RoleProtectedRoute>} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/structure/explorer" element={<CampusStructureExplorerPage />} />
          <Route path="/structure/manage" element={<RoleProtectedRoute roles={structureManagerRoles}><StructureManagementPage /></RoleProtectedRoute>} />
          <Route path="/resources/dashboard" element={<ResourceDashboardPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/resource-categories" element={<RoleProtectedRoute roles={resourceManagerRoles}><ResourceCategoriesPage /></RoleProtectedRoute>} />
          <Route path="/resources/assignments" element={<RoleProtectedRoute roles={resourceManagerRoles}><ResourceAssignmentsPage /></RoleProtectedRoute>} />
          <Route path="/inventory" element={<RoleProtectedRoute roles={resourceManagerRoles}><InventoryPage /></RoleProtectedRoute>} />
          <Route path="/inventory/low-stock" element={<RoleProtectedRoute roles={resourceManagerRoles}><InventoryPage lowOnly /></RoleProtectedRoute>} />
          <Route path="/dashboard/resource-maintenance" element={<RoleProtectedRoute roles={['super_admin','campus_admin','resource_manager']}><ResourceManagerDashboard section="maintenance" /></RoleProtectedRoute>} />
          <Route path="/dashboard/resource-reports" element={<RoleProtectedRoute roles={['super_admin','campus_admin','resource_manager']}><ResourceManagerDashboard section="reports" /></RoleProtectedRoute>} />
          <Route path="/admin/roles" element={<RoleProtectedRoute roles={['super_admin']}><RolesPermissionsPage /></RoleProtectedRoute>} />
          <Route path="/admin/audit-logs" element={<RoleProtectedRoute roles={['super_admin']}><AuditLogsPage /></RoleProtectedRoute>} />
          <Route path="/admin/reports" element={<RoleProtectedRoute roles={['super_admin']}><SuperAdminReportsPage /></RoleProtectedRoute>} />
          <Route path="/admin/bookings" element={<RoleProtectedRoute roles={['super_admin']}><SuperAdminOperationsPage mode="booking" /></RoleProtectedRoute>} />
          <Route path="/admin/maintenance" element={<RoleProtectedRoute roles={['super_admin']}><SuperAdminOperationsPage mode="maintenance" /></RoleProtectedRoute>} />
          <Route path="/admin/settings" element={<RoleProtectedRoute roles={['super_admin']}><SystemSettingsPage /></RoleProtectedRoute>} />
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
