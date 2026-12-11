import { useEffect, useState } from 'react'
import { Building2, ClipboardList, Package, Users } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function CampusAdminDashboard() {
  const { user } = useAuth()
  const [campus, setCampus] = useState(null)
  const [resources, setResources] = useState(null)
  const [approvals, setApprovals] = useState([])
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/dashboard/campus-overview'), api.get('/dashboard/resources-overview'), api.get('/approvals/pending'), api.get('/notifications')])
      .then(([campusResult, resourceResult, approvalResult, notificationResult]) => {
        if (!active) return
        setCampus(campusResult.data.data.overview)
        setResources(resourceResult.data.data.overview)
        setApprovals(approvalResult.data.data.approvals)
        setActivities(notificationResult.data.data.notifications)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Campus overview could not be loaded.')) })
    return () => { active = false }
  }, [])

  return (
    <DashboardLayout eyebrow="CAMPUS ADMINISTRATION" title={`Campus overview, ${user.fullName.split(' ')[0]}`} description="Manage your campus operations, users, structures, and resources.">
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Pending approvals" value={approvals.length} note="Account requests" icon={ClipboardList} tone="amber" />
        <StatCard label="Buildings" value={campus?.totalBuildings?.toLocaleString() || '—'} note="Active campus locations" icon={Building2} tone="blue" />
        <StatCard label="Resources" value={resources?.totalResources?.toLocaleString() || '—'} note="Campus assets" icon={Package} tone="green" />
        <StatCard label="User directory" value="—" note="View assigned accounts" icon={Users} tone="violet" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Campus actions</h2><p>Common administration destinations</p></div></div><div className="quick-links"><a href="/admin/approvals"><strong>Review approvals</strong><small>Manage account requests</small></a><a href="/admin/users"><strong>Manage users</strong><small>Update campus account access</small></a><a href="/structure/manage"><strong>Campus structure</strong><small>Manage buildings and rooms</small></a><a href="/resources"><strong>Resources</strong><small>Open asset management</small></a></div></article></section>
    </DashboardLayout>
  )
}
