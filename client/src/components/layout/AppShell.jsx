import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Building2, ClipboardCheck, LayoutDashboard, Package, PackageSearch, Boxes, UserRound, Users, ShieldCheck, CalendarDays, Wrench, ChartNoAxesCombined, ScrollText, Settings } from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '../../hooks/useAuth'
import { api, getErrorMessage } from '../../services/api'
import Sidebar from './Sidebar'
import Header from './Header'

const adminRoles = ['super_admin', 'campus_admin']

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    api.get('/notifications')
      .then(({ data }) => { if (active) setNotifications(data.data.notifications) })
      .catch((error) => { if (active) toast.error(getErrorMessage(error, 'Notifications could not be loaded.')) })
    return () => { active = false }
  }, [])

  async function markNotificationRead(notificationId) {
    try {
      await api.patch(`/notifications/${notificationId}/read`)
      setNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (error) {
      toast.error(getErrorMessage(error, 'Notification could not be updated.'))
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not revoke the current session.'))
    }
  }

  const superAdminNavigation = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/structure/manage', label: 'Campus Management', icon: Building2 },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/roles', label: 'Role and Permission Management', icon: ShieldCheck },
    { to: '/admin/approvals', label: 'Account Approvals', icon: ClipboardCheck },
    { to: '/resources', label: 'System-wide Resources', icon: Package },
    { to: '/admin/bookings', label: 'Booking Overview', icon: CalendarDays },
    { to: '/admin/maintenance', label: 'Maintenance Overview', icon: Wrench },
    { to: '/admin/reports', label: 'Reports and Analytics', icon: ChartNoAxesCombined },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
    { to: '/admin/settings', label: 'System Settings', icon: Settings },
    { to: '/profile', label: 'Profile', icon: UserRound },
  ]

  const departmentHeadNavigation = [
    { to: '/department/overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { to: '/department/information', label: 'Department Information', icon: Building2 },
    { to: '/department/staff', label: 'Department Staff', icon: Users },
    { to: '/department/students', label: 'Department Students', icon: UserRound },
    { to: '/department/resources', label: 'Department Resources', icon: Package },
    { to: '/department/requests', label: 'Resource Requests', icon: ClipboardCheck },
    { to: '/department/bookings', label: 'Booking Management', icon: CalendarDays },
    { to: '/department/rooms', label: 'Room and Laboratory Overview', icon: Building2 },
    { to: '/department/maintenance', label: 'Maintenance Requests', icon: Wrench },
    { to: '/department/reports', label: 'Reports', icon: ChartNoAxesCombined },
    { to: '/department/notifications', label: 'Notifications', icon: CalendarDays },
    { to: '/profile', label: 'Profile', icon: UserRound },
  ]

  const navigation = user.role === 'super_admin' ? superAdminNavigation : user.role === 'department_head' ? departmentHeadNavigation : [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/structure/explorer', label: 'Campus structure', icon: Building2 },
    ...(['campus_admin', 'resource_manager'].includes(user.role)
      ? [{ to: '/structure/manage', label: 'Structure management', icon: Building2 }]
      : []),
    ...(['campus_admin', 'resource_manager', 'department_head', 'lecturer', 'student', 'maintenance_technician', 'security_officer'].includes(user.role)
      ? [{ to: '/resources/dashboard', label: 'Resource dashboard', icon: PackageSearch }]
      : []),
    ...(['campus_admin', 'resource_manager', 'department_head', 'lecturer', 'student', 'maintenance_technician', 'security_officer'].includes(user.role)
      ? [{ to: '/resources', label: 'All resources', icon: Package }]
      : []),
    ...(['campus_admin', 'resource_manager', 'department_head'].includes(user.role)
      ? [
          { to: '/resource-categories', label: 'Resource categories', icon: Building2 },
          { to: '/resources/assignments', label: 'Assignments', icon: ClipboardCheck },
          { to: '/inventory', label: 'Inventory', icon: Boxes },
        ]
      : []),
    ...(adminRoles.includes(user.role)
      ? [
          { to: '/admin/approvals', label: 'Approvals', icon: ClipboardCheck },
          { to: '/admin/users', label: 'User management', icon: Users },
        ]
      : []),
    { to: '/profile', label: 'My profile', icon: UserRound },
  ]

  return (
    <div className="app-shell">
      <Sidebar navigation={navigation} menuOpen={menuOpen} onClose={() => setMenuOpen(false)} onSignOut={handleSignOut} />
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="main-column">
        <Header
          user={user}
          notifications={notifications}
          notificationsOpen={notificationsOpen}
          onToggleNotifications={() => setNotificationsOpen((open) => !open)}
          onMarkRead={markNotificationRead}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  )
}
