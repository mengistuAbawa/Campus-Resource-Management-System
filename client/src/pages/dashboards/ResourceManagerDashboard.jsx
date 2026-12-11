import { useEffect, useState } from 'react'
import { ClipboardCheck, Package, PackageCheck, Wrench } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function ResourceManagerDashboard() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/dashboard/resources-overview'), api.get('/notifications')])
      .then(([resourceResult, notificationResult]) => {
        if (!active) return
        setOverview(resourceResult.data.data.overview)
        setActivities(notificationResult.data.data.notifications)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Resource operations could not be loaded.')) })
    return () => { active = false }
  }, [])

  return (
    <DashboardLayout eyebrow="RESOURCE OPERATIONS" title={`Resource overview, ${user.fullName.split(' ')[0]}`} description="Register, assign, transfer, and track university resources.">
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Total resources" value={overview?.totalResources?.toLocaleString() || '—'} note="All permitted assets" icon={Package} tone="blue" />
        <StatCard label="Available" value={overview?.availableResources?.toLocaleString() || '—'} note="Ready for assignment" icon={PackageCheck} tone="green" />
        <StatCard label="Assigned" value={overview?.assignedResources?.toLocaleString() || '—'} note="Active assignments" icon={ClipboardCheck} tone="violet" />
        <StatCard label="Maintenance" value={overview?.maintenanceResources?.toLocaleString() || '—'} note="Under maintenance" icon={Wrench} tone="amber" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Resource actions</h2><p>Common inventory operations</p></div></div><div className="quick-links"><a href="/resources"><strong>Manage resources</strong><small>Register and update assets</small></a><a href="/resources/assignments"><strong>Assign resources</strong><small>Review assignments and returns</small></a><a href="/inventory"><strong>Inventory</strong><small>Record stock transactions</small></a><a href="/resource-categories"><strong>Categories</strong><small>Manage resource classification</small></a></div></article></section>
    </DashboardLayout>
  )
}
