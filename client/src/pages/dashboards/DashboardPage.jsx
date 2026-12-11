import { useAuth } from '../../hooks/useAuth'
import SuperAdminDashboard from './SuperAdminDashboard'
import CampusAdminDashboard from './CampusAdminDashboard'
import DepartmentHeadDashboard from './DepartmentHeadDashboard'
import ResourceManagerDashboard from './ResourceManagerDashboard'
import LecturerDashboard from './LecturerDashboard'
import StudentDashboard from './StudentDashboard'
import MaintenanceDashboard from './MaintenanceDashboard'
import SecurityDashboard from './SecurityDashboard'

const dashboards = {
  super_admin: SuperAdminDashboard,
  campus_admin: CampusAdminDashboard,
  department_head: DepartmentHeadDashboard,
  resource_manager: ResourceManagerDashboard,
  lecturer: LecturerDashboard,
  student: StudentDashboard,
  maintenance_technician: MaintenanceDashboard,
  security_officer: SecurityDashboard,
}

export default function DashboardPage() {
  const { user } = useAuth()
  const Dashboard = dashboards[user.role] || StudentDashboard
  return <Dashboard />
}
