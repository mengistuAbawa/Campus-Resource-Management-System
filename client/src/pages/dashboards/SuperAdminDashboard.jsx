import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Building2, CalendarDays, ClipboardCheck, Package, ShieldCheck, Users, Wrench } from 'lucide-react'
import { toast } from 'react-toastify'
import DashboardLayout from '../../components/layout/DashboardLayout'
import StatCard from '../../components/dashboard/StatCard'
import ChartCard from '../../components/dashboard/ChartCard'
import RecentActivities from '../../components/dashboard/RecentActivities'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

const chartColors = ['#315e91', '#4f8d73', '#d49a45', '#8b70b5', '#c66570', '#4f969c']

export default function SuperAdminDashboard() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [approvals, setApprovals] = useState([])
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      api.get('/dashboard/super-admin-overview'),
      api.get('/approvals/pending'),
    ]).then(([overviewResult, approvalResult]) => {
      if (!active) return
      setOverview(overviewResult.data.data.overview)
      setApprovals(approvalResult.data.data.approvals)
      setError('')
    }).catch((requestError) => {
      if (active) setError(getErrorMessage(requestError, 'System-wide statistics could not be loaded.'))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [reloadKey])

  async function decide(approval, decision) {
    setSavingId(approval.approvalId)
    try {
      await api.patch(`/approvals/${approval.approvalId}/${decision === 'approve' ? 'approve' : 'reject'}`, decision === 'reject' ? { reason } : {})
      setApprovals((current) => current.filter((item) => item.approvalId !== approval.approvalId))
      setOverview((current) => current ? { ...current, pendingApprovals: Math.max(0, current.pendingApprovals - 1) } : current)
      setRejecting(null)
      setReason('')
      toast.success(decision === 'approve' ? 'Account approved.' : 'Account rejected.')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'The approval decision could not be saved.'))
    } finally {
      setSavingId(null)
    }
  }

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  const currentDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())
  const activities = (overview?.recentAudit || []).map((item) => ({
    id: item.id,
    title: item.action,
    body: `${item.actorName || 'System'} · ${item.entityType || 'record'}${item.entityId ? ` · ${item.entityId}` : ''}`,
    createdAt: item.createdAt,
  }))

  return (
    <DashboardLayout
      eyebrow="SUPER ADMIN CONTROL CENTER"
      title={`Welcome, ${user.fullName.split(' ')[0]}`}
      description={currentDate}
      action={<div className="resource-actions"><a className="button button-primary" href="/admin/approvals"><ShieldCheck size={16} /> Review approvals</a><a className="button button-secondary" href="/admin/users"><Users size={16} /> Manage users</a></div>}
    >
      {error && <div className="inline-alert" role="alert">{error} <button className="button button-secondary" onClick={retry}>Try again</button></div>}
      {loading && !overview ? <div className="loading-screen">Loading system-wide statistics…</div> : overview && (
        <>
          <section className="stats-grid" aria-label="System-wide statistics">
            <StatCard label="Campuses" value={overview.totalCampuses.toLocaleString()} note="Registered campuses" icon={Building2} tone="blue" />
            <StatCard label="Departments" value={overview.totalDepartments.toLocaleString()} note="Campus departments" icon={Building2} tone="violet" />
            <StatCard label="Registered users" value={overview.totalUsers.toLocaleString()} note="All account states" icon={Users} tone="blue" />
            <StatCard label="Active users" value={overview.activeUsers.toLocaleString()} note="Approved accounts" icon={ShieldCheck} tone="green" />
            <StatCard label="Pending approvals" value={overview.pendingApprovals.toLocaleString()} note="Awaiting review" icon={ClipboardCheck} tone="amber" />
            <StatCard label="Total resources" value={overview.totalResources.toLocaleString()} note="Tracked resources" icon={Package} tone="green" />
            <StatCard label="Available resources" value={overview.availableResources.toLocaleString()} note="Ready for assignment" icon={Package} tone="blue" />
            <StatCard label="Active bookings" value={overview.activeBookings.toLocaleString()} note="No historical comparison" icon={CalendarDays} tone="violet" />
            <StatCard label="Pending maintenance" value={overview.pendingMaintenance.toLocaleString()} note="Needs review" icon={Wrench} tone="amber" />
          </section>

          <section className="dashboard-charts super-admin-charts">
            <ChartCard title="User registration trends" description="Users registered by month" empty={!overview.registrationTrends.length}>
              <BarChart data={overview.registrationTrends} margin={{ top: 10, right: 12, bottom: 5, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#315e91" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title="Users by campus" description="Registered users by campus scope" empty={!overview.campusUserDistribution.length}>
              <PieChart>
                <Pie data={overview.campusUserDistribution} dataKey="count" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {overview.campusUserDistribution.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ChartCard>
            <ChartCard title="Resource conditions" description="Current resource condition distribution" empty={!overview.resourceConditionStats.length}>
              <PieChart>
                <Pie data={overview.resourceConditionStats} dataKey="count" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {overview.resourceConditionStats.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ChartCard>
            <article className="panel chart-panel">
              <RecentActivities activities={activities} />
            </article>
          </section>

          <section className="panel table-panel super-admin-approvals">
            <div className="table-toolbar">
              <div className="table-title"><span className="table-title-icon"><ClipboardCheck size={18} /></span><div><h2>Pending account approvals</h2><p>{approvals.length} requests awaiting review</p></div></div>
              <a className="button button-secondary" href="/admin/approvals">Open approvals</a>
            </div>
            {approvals.length === 0 ? (
              <div className="empty-state table-empty"><strong>All caught up</strong><p>No account registrations are waiting for review.</p></div>
            ) : (
              <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Email</th><th>Requested</th><th>Decision</th></tr></thead><tbody>
                {approvals.slice(0, 8).map((approval) => (
                  <tr key={approval.approvalId}>
                    <td><strong>{approval.fullName}</strong></td><td>{approval.email}</td>
                    <td>{new Date(approval.requestedAt).toLocaleDateString()}</td>
                    <td><div className="table-actions">
                      <button className="button button-approve" disabled={savingId === approval.approvalId} onClick={() => decide(approval, 'approve')}>Approve</button>
                      <button className="button button-reject" disabled={savingId === approval.approvalId} onClick={() => { setRejecting(approval); setReason('') }}>Reject</button>
                    </div></td>
                  </tr>
                ))}
              </tbody></table></div>
            )}
          </section>
        </>
      )}
      {rejecting && (
        <div className="modal-backdrop"><section className="dialog-card" role="dialog" aria-modal="true">
          <h2>Reject this application?</h2>
          <p>{rejecting.fullName} will be notified that the request was not approved.</p>
          <label className="form-field"><span>Reason <small className="optional-label">Required</small></span><textarea required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <div className="dialog-actions"><button className="button button-secondary" onClick={() => setRejecting(null)}>Cancel</button><button className="button button-danger" disabled={!reason.trim() || savingId === rejecting.approvalId} onClick={() => decide(rejecting, 'reject')}>Reject application</button></div>
        </section></div>
      )}
    </DashboardLayout>
  )
}
