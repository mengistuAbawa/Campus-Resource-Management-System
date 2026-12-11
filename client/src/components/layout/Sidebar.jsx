import { Building2, LogOut, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'

export default function Sidebar({ navigation, menuOpen, onClose, onSignOut }) {
  return (
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <span className="brand-mark"><Building2 size={20} /></span>
        <span><strong>Campus</strong><small>Resource Management</small></span>
        <button className="icon-button mobile-close" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
      </div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/dashboard'} onClick={onClose}>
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
        <button className="logout-button" onClick={onSignOut}><LogOut size={17} />Sign out</button>
      </div>
    </aside>
  )
}
