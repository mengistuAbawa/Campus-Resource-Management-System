import { useEffect, useState } from 'react'
import { Building2, ClipboardCheck, Package, Users } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function DepartmentHeadDashboard() {
  const { user } = useAuth()
  const [campus, setCampus] = useState(null)
  const [resources, setResources] = useState(null)
  const [assignments, setAssignments] = useState([])
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/dashboard/campus-overview'), api.get('/dashboard/resources-overview'), api.get('/assignments', { params: { limit: 100 } }), api.get('/notifications')])
      .then(([campusResult, resourceResult, assignmentResult, notificationResult]) => {
        if (!active) return
        setCampus(campusResult.data.data.overview)
        setResources(resourceResult.data.data.overview)
        setAssignments(assignmentResult.data.data.assignments)
        setActivities(notificationResult.data.data.notifications)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Department overview could not be loaded.')) })
    return () => { active = false }
  }, [])

  const departmentAssignments = assignments.filter((item) => item.departmentName === user.department)

  return (
    <DashboardLayout eyebrow="DEPARTMENT WORKSPACE" title={`Department overview, ${user.fullName.split(' ')[0]}`} description={`Manage resources and assignments for ${user.department || 'your department'}.`}>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Department" value={user.department || 'Not assigned'} note="Your campus department" icon={Building2} tone="blue" />
        <StatCard label="Department assignments" value={departmentAssignments.length} note="Active resource assignments" icon={ClipboardCheck} tone="amber" />
        <StatCard label="Campus resources" value={resources?.totalResources?.toLocaleString() || '—'} note="Visible campus assets" icon={Package} tone="green" />
        <StatCard label="Campus rooms" value={campus?.totalRooms?.toLocaleString() || '—'} note="Current room records" icon={Users} tone="violet" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Department actions</h2><p>Manage your assigned operations</p></div></div><div className="quick-links"><a href="/resources/assignments"><strong>View assignments</strong><small>Review department resource assignments</small></a><a href="/resources"><strong>View resources</strong><small>Browse permitted campus assets</small></a><a href="/structure/explorer"><strong>Explore structure</strong><small>Browse campus locations</small></a></div></article></section>
    </DashboardLayout>
  )
}
