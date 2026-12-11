import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, Building2, Check, ClipboardCheck, LayoutDashboard, LogOut, Menu, UserRound, Users, X } from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '../../hooks/useAuth'
import { api, getErrorMessage } from '../../services/api'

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

  const navigation = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/structure/explorer', label: 'Campus structure', icon: Building2 },
    ...(['super_admin', 'campus_admin', 'resource_manager'].includes(user.role)
      ? [{ to: '/structure/manage', label: 'Structure management', icon: Building2 }]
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
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark"><Building2 size={20} /></span>
          <span><strong>Campus</strong><small>Resource Management</small></span>
          <button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/dashboard'} onClick={() => setMenuOpen(false)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {to === '/admin/approvals' && <span className="nav-indicator" aria-hidden="true" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="status-dot" />
            <span><strong>Account active</strong><small>Approved access</small></span>
          </div>
          <button className="logout-button" onClick={handleSignOut}><LogOut size={17} />Sign out</button>
        </div>
      </aside>
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <div className="breadcrumb">Campus <span>/</span> <strong>Workspace</strong></div>
          <div className="topbar-actions">
            <div className="notification-wrap">
              <button className="icon-button notification-button" aria-label={`Notifications${notifications.some((item) => !item.readAt) ? ', unread items' : ''}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={19} />{notifications.some((item) => !item.readAt) && <i />}</button>
              {notificationsOpen && <div className="notification-popover">
                <div className="notification-heading"><strong>Notifications</strong><small>{notifications.filter((item) => !item.readAt).length} unread</small></div>
                {notifications.length === 0 ? <p className="notification-empty">You are all caught up.</p> : notifications.map((item) => (
                  <article className={`notification-item ${item.readAt ? '' : 'notification-unread'}`} key={item.id}>
                    <div><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.createdAt).toLocaleDateString()}</small></div>
                    {!item.readAt && <button className="notification-read" onClick={() => markNotificationRead(item.id)} aria-label={`Mark ${item.title} as read`}><Check size={14} /></button>}
                  </article>
                ))}
              </div>}
            </div>
            <div className="topbar-user">
              <span className="avatar">{user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
              <span className="topbar-user-copy"><strong>{user.fullName}</strong><small>{user.roleName}</small></span>
            </div>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  )
}
