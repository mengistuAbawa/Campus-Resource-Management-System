import { useEffect, useState } from 'react'
import { ClipboardCheck, Package, UserRound } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/assignments', { params: { limit: 100 } }), api.get('/notifications')])
      .then(([assignmentResult, notificationResult]) => {
        if (!active) return
        setAssignments(assignmentResult.data.data.assignments)
        setActivities(notificationResult.data.data.notifications)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Student assignments could not be loaded.')) })
    return () => { active = false }
  }, [])

  const ownAssignments = assignments.filter((item) => item.assignedUserName === user.fullName)

  return (
    <DashboardLayout eyebrow="STUDENT WORKSPACE" title={`Good day, ${user.fullName.split(' ')[0]}`} description="View your department and resource assignments.">
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="My assignments" value={ownAssignments.length} note="Resources currently assigned" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Department" value={user.department || 'Not assigned'} note="Student department" icon={UserRound} tone="violet" />
        <StatCard label="Available resources" value="Browse" note="View permitted assets" icon={Package} tone="green" />
        <StatCard label="Campus" value="Explore" note="View campus locations" icon={Package} tone="blue" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Quick access</h2><p>Your common destinations</p></div></div><div className="quick-links"><a href="/resources/assignments"><strong>My assignments</strong><small>Review assigned resources</small></a><a href="/resources"><strong>Browse resources</strong><small>View permitted campus assets</small></a><a href="/structure/explorer"><strong>Campus structure</strong><small>Explore buildings and rooms</small></a></div></article></section>
    </DashboardLayout>
  )
}
