import { useEffect, useState } from 'react'
import { Archive, CircleDollarSign, PackageCheck, PackageX, Truck, Wrench } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import { api, getErrorMessage } from '../../services/api'

const chartColors = ['#315e91', '#4f8d73', '#d49a45', '#8b70b5', '#c66570', '#4f969c', '#8d7a68']

export default function ResourceDashboardPage() {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/dashboard/resources-overview')
      .then(({ data }) => { if (active) setOverview(data.data.overview) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Resource statistics could not be loaded.')) })
    return () => { active = false }
  }, [])

  const stats = overview ? [
    ['Total resources', overview.totalResources, PackageCheck, 'blue'],
    ['Available', overview.availableResources, PackageCheck, 'green'],
    ['Assigned', overview.assignedResources, Truck, 'violet'],
    ['Under maintenance', overview.maintenanceResources, Wrench, 'amber'],
    ['Damaged', overview.damagedResources, PackageX, 'red'],
    ['Retired', overview.retiredResources, Archive, 'gray'],
    ['Inventory value', overview.totalInventoryValue, CircleDollarSign, 'green'],
    ['Consumable stock', overview.totalConsumableStock, PackageCheck, 'blue'],
  ] : []

  return (
    <>
      <PageHeader eyebrow="RESOURCE OPERATIONS" title="Resource dashboard" description="Live inventory, assignment, condition, and campus resource statistics." />
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {!overview && !error ? <LoadingScreen label="Loading resource statistics" /> : overview && (
        <>
          <section className="stats-grid resource-stats">
            {stats.map(([label, value, Icon, tone]) => (
              <article className="stat-card" key={label}>
                <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={18} /></span></div>
                <strong className="stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</strong>
                <span className="stat-note">Current database records</span>
              </article>
            ))}
          </section>
          <section className="resource-chart-grid">
            {[
              ['Resources by category', overview.resourcesByCategory, 'category'],
              ['Resources by status', overview.resourcesByStatus, 'status'],
              ['Resources by campus', overview.resourcesByCampus, 'campus'],
              ['Resources by department', overview.resourcesByDepartment, 'department'],
              ['Resource conditions', overview.resourcesByCondition, 'condition'],
            ].map(([title, rows, key]) => (
              <article className="panel chart-panel" key={title}>
                <div className="panel-heading"><div><h2>{title}</h2><p>Live resource distribution</p></div></div>
                {rows?.length ? (
                  <ResponsiveContainer width="100%" height={250}>
                    {key === 'status' || key === 'condition' ? (
                      <PieChart><Pie data={rows} dataKey="count" nameKey="name" innerRadius={55} outerRadius={83} paddingAngle={3}>
                        {rows.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}
                      </Pie><Tooltip /></PieChart>
                    ) : (
                      <BarChart data={rows} margin={{ top: 10, right: 12, bottom: 5, left: -12 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#315e91" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                ) : <p className="chart-empty">No resource data is available yet.</p>}
              </article>
            ))}
          </section>
        </>
      )}
    </>
  )
}
