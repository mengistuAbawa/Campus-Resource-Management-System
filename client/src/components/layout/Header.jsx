import { Bell, Check, Menu } from 'lucide-react'

export default function Header({
  user,
  notifications,
  notificationsOpen,
  onToggleNotifications,
  onMarkRead,
  onOpenMenu,
}) {
  const unreadCount = notifications.filter((item) => !item.readAt).length
  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <header className="topbar">
      <button className="icon-button mobile-menu" onClick={onOpenMenu} aria-label="Open menu"><Menu size={21} /></button>
      <div className="breadcrumb">Campus <span>/</span> <strong>Workspace</strong></div>
      <div className="topbar-actions">
        <div className="notification-wrap">
          <button
            className="icon-button notification-button"
            aria-label={`Notifications${unreadCount ? ', unread items' : ''}`}
            aria-expanded={notificationsOpen}
            onClick={onToggleNotifications}
          >
            <Bell size={19} />{unreadCount > 0 && <i />}
          </button>
          {notificationsOpen && (
            <div className="notification-popover">
              <div className="notification-heading"><strong>Notifications</strong><small>{unreadCount} unread</small></div>
              {notifications.length === 0 ? (
                <p className="notification-empty">You are all caught up.</p>
              ) : notifications.map((item) => (
                <article className={`notification-item ${item.readAt ? '' : 'notification-unread'}`} key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                    <small>{new Date(item.createdAt).toLocaleDateString()}</small>
                  </div>
                  {!item.readAt && (
                    <button className="notification-read" onClick={() => onMarkRead(item.id)} aria-label={`Mark ${item.title} as read`}>
                      <Check size={14} />
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="topbar-user">
          <span className="avatar">{initials}</span>
          <span className="topbar-user-copy"><strong>{user.fullName}</strong><small>{user.roleName}</small></span>
        </div>
      </div>
    </header>
  )
}
