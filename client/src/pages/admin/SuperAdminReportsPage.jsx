import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import { api, getErrorMessage } from '../../services/api'
import ChartCard from '../../components/dashboard/ChartCard'

export default function SuperAdminReportsPage() {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/dashboard/super-admin-overview')
      .then(({ data }) => { if (active) setOverview(data.data.overview) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Reports could not be loaded.')) })
    return () => { active = false }
  }, [])

  return (
    <>
      <PageHeader eyebrow="ANALYTICS" title="Reports and analytics" description="System-wide reporting sourced from current database records." />
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {!overview && !error ? <LoadingScreen label="Loading reports" /> : overview && (
        <section className="dashboard-charts">
          <ChartCard title="User registration trends" description="Monthly registrations" empty={!overview.registrationTrends.length}>
            <BarChart data={overview.registrationTrends}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#315e91" radius={[6, 6, 0, 0]} /></BarChart>
          </ChartCard>
          <ChartCard title="Users by campus" description="Current campus distribution" empty={!overview.campusUserDistribution.length}>
            <BarChart data={overview.campusUserDistribution}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#4f8d73" radius={[6, 6, 0, 0]} /></BarChart>
          </ChartCard>
          <ChartCard title="Resource condition" description="Current resource conditions" empty={!overview.resourceConditionStats.length}>
            <BarChart data={overview.resourceConditionStats}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#d49a45" radius={[6, 6, 0, 0]} /></BarChart>
          </ChartCard>
          <article className="panel chart-panel"><div className="panel-heading"><div><h2>Operational totals</h2><p>Live system counts</p></div></div><div className="building-status-summary"><span>Active bookings <strong>{overview.activeBookings}</strong></span><span>Pending maintenance <strong>{overview.pendingMaintenance}</strong></span></div></article>
        </section>
      )}
    </>
  )
}
