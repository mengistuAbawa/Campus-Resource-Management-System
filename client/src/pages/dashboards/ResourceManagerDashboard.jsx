import { useEffect, useState } from 'react'
import { AlertTriangle, Archive, ClipboardCheck, Package, PackageCheck, Wrench, CalendarClock, Ban, Boxes, RotateCcw } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import ChartCard from '../../components/dashboard/ChartCard'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

export default function ResourceManagerDashboard({ section = 'overview' }) {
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
    <DashboardLayout eyebrow="RESOURCE OPERATIONS" title={section === 'reports' ? 'Resource reports' : section === 'maintenance' ? 'Maintenance overview' : `Resource overview, ${user.fullName.split(' ')[0]}`} description={section === 'reports' ? 'Distribution, condition, utilization, and inventory reporting.' : section === 'maintenance' ? 'Live resource maintenance and damaged asset overview.' : 'Register, assign, transfer, and track university resources.'}>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="stats-grid">
        <StatCard label="Total resources" value={overview?.totalResources?.toLocaleString() || '—'} note="All permitted assets" icon={Package} tone="blue" />
        <StatCard label="Available" value={overview?.availableResources?.toLocaleString() || '—'} note="Ready for assignment" icon={PackageCheck} tone="green" />
        <StatCard label="Assigned" value={overview?.assignedResources?.toLocaleString() || '—'} note="Active assignments" icon={ClipboardCheck} tone="violet" />
        <StatCard label="Reserved" value={overview?.reservedResources?.toLocaleString() || '—'} note="Reserved assets" icon={CalendarClock} tone="blue" />
        <StatCard label="Maintenance" value={overview?.maintenanceResources?.toLocaleString() || '—'} note="Under maintenance" icon={Wrench} tone="amber" />
        <StatCard label="Damaged" value={overview?.damagedResources?.toLocaleString() || '—'} note="Damaged assets" icon={Ban} tone="red" />
        <StatCard label="Lost" value={overview?.lostResources?.toLocaleString() || '—'} note="Lost assets" icon={AlertTriangle} tone="red" />
        <StatCard label="Retired" value={overview?.retiredResources?.toLocaleString() || '—'} note="Retired assets" icon={Archive} tone="gray" />
        <StatCard label="Consumable stock" value={overview?.totalConsumableStock?.toLocaleString() || '—'} note="Quantity-based inventory" icon={Boxes} tone="green" />
        <StatCard label="Low-stock alerts" value={overview?.lowStockAlerts?.toLocaleString() || '0'} note="At or below minimum" icon={AlertTriangle} tone="amber" />
        <StatCard label="Overdue returns" value={overview?.overdueReturns?.toLocaleString() || '0'} note="Past return date" icon={RotateCcw} tone="red" />
      </section>
      {section === 'reports' && overview && (
        <section className="dashboard-panels super-admin-charts">
          <ChartCard title="Resources by condition" data={overview.resourcesByCondition || []} />
          <ChartCard title="Resources by department" data={overview.resourcesByDepartment || []} />
          <ChartCard title="Resources by status" data={overview.resourcesByStatus || []} />
          <ChartCard title="Resources by category" data={overview.resourcesByCategory || []} />
        </section>
      )}
      {section === 'maintenance' && overview && (
        <section className="panel"><div className="panel-heading"><div><h2>Maintenance and damaged resources</h2><p>Live status totals</p></div></div><div className="quick-links"><div><strong>{overview.maintenanceResources || 0}</strong><small>Under maintenance</small></div><div><strong>{overview.damagedResources || 0}</strong><small>Damaged resources</small></div><div><strong>{overview.lostResources || 0}</strong><small>Lost resources</small></div></div></section>
      )}
      <section className="dashboard-panels"><RecentActivities activities={activities} /><article className="panel action-panel"><div className="panel-heading"><div><h2>Resource actions</h2><p>Common inventory operations</p></div></div><div className="quick-links"><a href="/resources"><strong>Manage resources</strong><small>Register and update assets</small></a><a href="/resources/assignments"><strong>Assign resources</strong><small>Review assignments and returns</small></a><a href="/inventory"><strong>Inventory</strong><small>Record stock transactions</small></a><a href="/resource-categories"><strong>Categories</strong><small>Manage resource classification</small></a></div></article></section>
    </DashboardLayout>
  )
}
