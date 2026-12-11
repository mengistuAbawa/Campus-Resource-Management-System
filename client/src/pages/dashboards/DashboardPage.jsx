import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarDays, CheckCircle2, ClipboardList, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import { useAuth } from '../../hooks/useAuth'
import { api, getErrorMessage } from '../../services/api'

const isAdministrator = (role) => ['super_admin', 'campus_admin'].includes(role)
const chartColors = ['#396a9d', '#72a5cc', '#7aa88b', '#d2a35e', '#9778bd', '#cb7780', '#6e9a9c', '#9d8b72']

export default function DashboardPage() {
  const { user } = useAuth()
  const [approvals, setApprovals] = useState(null)
  const [error, setError] = useState('')
  const [overview, setOverview] = useState(null)
  const [overviewError, setOverviewError] = useState('')

  useEffect(() => {
    if (!isAdministrator(user.role)) return
    let active = true
    api.get('/approvals/pending')
      .then(({ data }) => { if (active) setApprovals(data.data.approvals) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Could not load pending approvals.')) })
    return () => { active = false }
  }, [user.role])

  useEffect(() => {
    let active = true
    api.get('/dashboard/campus-overview')
      .then(({ data }) => { if (active) setOverview(data.data.overview) })
      .catch((requestError) => { if (active) setOverviewError(getErrorMessage(requestError, 'Campus statistics could not be loaded.')) })
    return () => { active = false }
  }, [])

  const stats = [
    { label: 'Account status', value: user.accountStatus, note: 'Access is active', icon: CheckCircle2, tone: 'green' },
    { label: 'Your role', value: user.roleName, note: 'Campus access profile', icon: UsersRound, tone: 'blue' },
    { label: 'Department', value: user.department || 'Not assigned', note: 'Profile information', icon: CalendarDays, tone: 'violet' },
  ]
  if (isAdministrator(user.role)) {
    stats.unshift({
      label: 'Pending approvals',
      value: approvals ? approvals.length : '—',
      note: 'Registration requests',
      icon: ClipboardList,
      tone: 'amber',
    })
  }

  return (
    <>
      <PageHeader
        eyebrow="CAMPUS WORKSPACE"
        title={`Good day, ${user.fullName.split(' ')[0]}`}
        description="Here is an overview of your Campus Resource Management workspace."
      />
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {isAdministrator(user.role) && approvals === null && !error ? (
        <LoadingScreen label="Loading workspace overview" />
      ) : (
        <>
          <section className="stats-grid" aria-label="Account overview">
            {stats.map(({ label, value, note, icon: Icon, tone }) => (
              <article className="stat-card" key={label}>
                <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={18} /></span></div>
                <strong className="stat-value">{value}</strong>
                <span className="stat-note">{note}</span>
              </article>
            ))}
          </section>
          <section className="dashboard-panels">
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h2>Recent activity</h2><p>Updates related to your account</p></div><span className="panel-kicker">LATEST</span></div>
              <div className="empty-state">
                <span className="empty-icon"><CalendarDays size={20} /></span>
                <strong>No recent activity</strong>
                <p>Account and campus updates will appear here.</p>
              </div>
            </article>
            <article className="panel action-panel">
              <div className="panel-heading"><div><h2>Quick access</h2><p>Common workspace destinations</p></div></div>
              <div className="quick-links">
                {isAdministrator(user.role) && (
                  <>
                    <Link to="/admin/approvals"><span className="quick-icon amber"><ClipboardList size={17} /></span><span><strong>Review approvals</strong><small>Manage registration requests</small></span><ArrowUpRight size={16} /></Link>
                    <Link to="/admin/users"><span className="quick-icon blue"><UsersRound size={17} /></span><span><strong>Manage users</strong><small>View campus accounts</small></span><ArrowUpRight size={16} /></Link>
                  </>
                )}
                <Link to="/structure/explorer"><span className="quick-icon green"><UsersRound size={17} /></span><span><strong>Explore campus</strong><small>Browse buildings, floors, and rooms</small></span><ArrowUpRight size={16} /></Link>
                {['super_admin', 'campus_admin', 'resource_manager'].includes(user.role) && <Link to="/structure/manage"><span className="quick-icon blue"><ClipboardList size={17} /></span><span><strong>Manage structures</strong><small>Update campuses and locations</small></span><ArrowUpRight size={16} /></Link>}
                <Link to="/profile"><span className="quick-icon violet"><UsersRound size={17} /></span><span><strong>Update profile</strong><small>Keep your information current</small></span><ArrowUpRight size={16} /></Link>
              </div>
            </article>
          </section>
          <section className="campus-overview">
            <div className="panel-heading campus-overview-heading"><div><h2>Campus structure overview</h2><p>Live totals from the campus database</p></div><Link to="/structure/explorer">Explore locations <ArrowUpRight size={14} /></Link></div>
            {overviewError && <div className="inline-alert" role="alert">{overviewError}</div>}
            {!overview && !overviewError ? <LoadingScreen label="Loading campus statistics" /> : overview && <>
              <div className="stats-grid structure-stats">
                {[
                  ['Campuses', overview.totalCampuses],
                  ['Departments', overview.totalDepartments],
                  ['Buildings', overview.totalBuildings],
                  ['Floors', overview.totalFloors],
                  ['Rooms', overview.totalRooms],
                  ['Classrooms', overview.totalClassrooms],
                  ['Laboratories', overview.totalLaboratories],
                  ['Room capacity', overview.totalRoomCapacity],
                ].map(([label, value]) => <article className="stat-card" key={label}><div className="stat-top"><span>{label}</span></div><strong className="stat-value">{Number(value).toLocaleString()}</strong><span className="stat-note">Current campus records</span></article>)}
              </div>
              <div className="dashboard-charts">
                <article className="panel chart-panel"><div className="panel-heading"><div><h2>Buildings by campus</h2><p>Building distribution by location</p></div></div>
                  {overview.buildingsByCampus.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={overview.buildingsByCampus} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="count" fill="#396a9d" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <p className="chart-empty">Add buildings to see campus distribution.</p>}
                </article>
                <article className="panel chart-panel"><div className="panel-heading"><div><h2>Rooms by type</h2><p>Space usage categories</p></div></div>
                  {overview.roomsByType.length ? <ResponsiveContainer width="100%" height={240}><PieChart><Pie data={overview.roomsByType} dataKey="count" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>{overview.roomsByType.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}</Pie><Tooltip /><Legend formatter={(value) => value.replaceAll('_', ' ')} /></PieChart></ResponsiveContainer> : <p className="chart-empty">Add rooms to see room types.</p>}
                </article>
                <article className="panel chart-panel"><div className="panel-heading"><div><h2>Rooms by department</h2><p>Assigned room records</p></div></div>
                  {overview.roomsByDepartment.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={overview.roomsByDepartment} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}><XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="count" fill="#72a58a" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <p className="chart-empty">No department room assignments yet.</p>}
                </article>
                <article className="panel chart-panel"><div className="panel-heading"><div><h2>Room capacity</h2><p>Seat counts by room range</p></div></div>
                  {overview.capacityDistribution.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={overview.capacityDistribution} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="count" fill="#c9954e" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <p className="chart-empty">Add room capacities to see distribution.</p>}
                </article>
              </div>
              <div className="building-status-summary"><span>Active buildings <strong>{overview.activeBuildings}</strong></span><span>Inactive buildings <strong>{overview.inactiveBuildings}</strong></span></div>
            </>}
          </section>
        </>
      )}
    </>
  )
}
