import { CalendarDays } from 'lucide-react'

export default function RecentActivities({ activities = [] }) {
  return (
    <article className="panel activity-panel">
      <div className="panel-heading">
        <div><h2>Recent activity</h2><p>Updates from your campus workspace</p></div>
        <span className="panel-kicker">LATEST</span>
      </div>
      {activities.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><CalendarDays size={20} /></span>
          <strong>No recent activity</strong>
          <p>New campus updates will appear here.</p>
        </div>
      ) : (
        <div className="quick-links">
          {activities.map((activity) => (
            <div key={activity.id || `${activity.title}-${activity.createdAt}`}>
              <strong>{activity.title}</strong>
              {activity.body && <small>{activity.body}</small>}
              {activity.createdAt && <small>{new Date(activity.createdAt).toLocaleDateString()}</small>}
            </div>
          ))}
        </div>
      )}
    </article>
  )
}
