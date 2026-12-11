import { useEffect, useState } from 'react'
import { Building2, Package, Route } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function SecurityDashboard() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [movements, setMovements] = useState([])
  const [activities, setActivities] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/dashboard/resources-overview'), api.get('/resource-movements', { params: { limit: 50 } }), api.get('/notifications')])
      .then(([resourceResult, movementResult, notificationResult]) => {
        if (!active) return
        setOverview(resourceResult.data.data.overview)
        setMovements(movementResult.data.data.movements)
        setActivities(notificationResult.data.data.notifications)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Security overview could not be loaded.')) })
    return () => { active = false }
  }, [])

  return (
    <DashboardLayout eyebrow="SECURITY WORKSPACE" title={`Security overview, ${user.fullName.split(' ')[0]}`} description="Review permitted resource locations and movement records.">
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Tracked resources" value={overview?.totalResources?.toLocaleString() || '—'} note="Permitted campus assets" icon={Package} tone="blue" />
        <StatCard label="Recent movements" value={movements.length} note="Recorded transfers" icon={Route} tone="amber" />
        <StatCard label="Lost resources" value={overview?.lostResources?.toLocaleString() || '—'} note="Requires security review" icon={Package} tone="red" />
        <StatCard label="Campus scope" value={user.campusId ? 'Assigned' : 'Global'} note="Authorized location scope" icon={Building2} tone="violet" />
      </section>
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Security actions</h2><p>Permitted review destinations</p></div></div><div className="quick-links"><a href="/resources"><strong>View resources</strong><small>Review permitted asset records</small></a><a href="/structure/explorer"><strong>Campus locations</strong><small>Explore buildings and rooms</small></a></div></article></section>
    </DashboardLayout>
  )
}
