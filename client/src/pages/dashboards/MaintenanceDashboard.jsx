import { useEffect, useState } from 'react'
import { Package, Wrench } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function MaintenanceDashboard() {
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
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Maintenance overview could not be loaded.')) })
    return () => { active = false }
  }, [])

  return (
    <DashboardLayout eyebrow="MAINTENANCE WORKSPACE" title={`Maintenance overview, ${user.fullName.split(' ')[0]}`} description="Review resources requiring maintenance and damaged assets.">
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Under maintenance" value={overview?.maintenanceResources?.toLocaleString() || '—'} note="Active maintenance records" icon={Wrench} tone="amber" />
        <StatCard label="Damaged" value={overview?.damagedResources?.toLocaleString() || '—'} note="Assets needing review" icon={Wrench} tone="red" />
        <StatCard label="All resources" value={overview?.totalResources?.toLocaleString() || '—'} note="Permitted resource records" icon={Package} tone="blue" />
        <StatCard label="Department" value={user.department || 'Not assigned'} note="Maintenance scope" icon={Package} tone="violet" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Maintenance actions</h2><p>Permitted resource operations</p></div></div><div className="quick-links"><a href="/resources"><strong>View resources</strong><small>Review maintenance status and condition</small></a><a href="/structure/explorer"><strong>Campus locations</strong><small>Locate buildings and rooms</small></a></div></article></section>
    </DashboardLayout>
  )
}
