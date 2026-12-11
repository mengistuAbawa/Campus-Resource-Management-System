import { useEffect, useState } from 'react'
import {
  BarChart3, Building2, CalendarDays, ClipboardCheck, Package, Search,
  UserRound, Users, Wrench,
} from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import StatCard from '../../components/dashboard/StatCard'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

const display = (value) => value ? value.replaceAll('_', ' ') : '—'

export default function DepartmentHeadDashboard({ section = 'overview' }) {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [rows, setRows] = useState([])
  const [reports, setReports] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reload, setReload] = useState(0)
  const [draft, setDraft] = useState({})
  const [history, setHistory] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    const requests = {
      overview: api.get('/department-head/dashboard'),
      information: api.get('/department-head/dashboard'),
      staff: api.get('/department-head/members', { params: { role: 'lecturer', search: search || undefined, status: statusFilter || undefined } }),
      students: api.get('/department-head/members', { params: { role: 'student', search: search || undefined, status: statusFilter || undefined } }),
      resources: api.get('/department-head/resources', { params: { search: search || undefined, status: statusFilter || undefined } }),
      requests: api.get('/department-head/resource-requests', { params: { status: statusFilter || undefined } }),
      bookings: api.get('/department-head/bookings', { params: { status: statusFilter || undefined } }),
      rooms: api.get('/department-head/rooms', { params: { search: search || undefined } }),
      maintenance: api.get('/department-head/maintenance', { params: { status: statusFilter || undefined } }),
      reports: api.get('/department-head/reports'),
      notifications: api.get('/notifications'),
    }
    const request = requests[section]
    if (!request) { setLoading(false); return undefined }
    request.then(({ data }) => {
      if (!active) return
      if (section === 'overview' || section === 'information') setOverview(data.data.overview || data.data)
      else if (section === 'reports') setReports(data.data.reports)
      else if (section === 'staff' || section === 'students') setRows(data.data.members)
      else if (section === 'resources') setRows(data.data.resources)
      else if (section === 'requests') setRows(data.data.requests)
      else if (section === 'bookings') setRows(data.data.bookings)
      else if (section === 'rooms') setRows(data.data.rooms)
      else if (section === 'maintenance') setRows(data.data.maintenance)
      else if (section === 'notifications') setRows(data.data.notifications)
    }).catch((requestError) => {
      if (active) setError(getErrorMessage(requestError, 'Department data could not be loaded.'))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [section, search, roleFilter, statusFilter, reload])

  useEffect(() => {
    if (!['resources', 'bookings', 'maintenance', 'requests'].includes(section)) return
    api.get('/department-head/resources', { params: { limit: 100 } })
      .then(({ data }) => setDraft((current) => ({ ...current, resources: data.data.resources })))
      .catch(() => {})
  }, [section])

  useEffect(() => {
    if (section !== 'bookings') return
    api.get('/department-head/rooms', { params: { limit: 100 } })
      .then(({ data }) => setDraft((current) => ({ ...current, rooms: data.data.rooms })))
      .catch(() => {})
  }, [section])

  async function submitResourceRequest(event) {
    event.preventDefault()
    try {
      await api.post('/department-head/resource-requests', {
        resourceId: draft.resourceId || null,
        requestType: draft.requestType || 'ASSIGNMENT',
        quantity: Number(draft.quantity || 1),
        purpose: draft.purpose,
        neededFrom: draft.neededFrom || null,
        neededUntil: draft.neededUntil || null,
      })
      toast.success('Resource request submitted.')
      setDraft((current) => ({ ...current, resourceId: '', purpose: '', quantity: 1 }))
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource request could not be submitted.'))
    }
  }

  async function submitBooking(event) {
    event.preventDefault()
    try {
      await api.post('/department-head/bookings', {
        roomId: draft.roomId || null,
        resourceId: draft.resourceId || null,
        title: draft.title,
        purpose: draft.purpose,
        startAt: draft.startAt,
        endAt: draft.endAt,
      })
      toast.success('Booking request submitted.')
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Booking could not be submitted.'))
    }
  }

  async function submitMaintenance(event) {
    event.preventDefault()
    try {
      await api.post('/department-head/maintenance', {
        resourceId: draft.resourceId,
        title: draft.title,
        description: draft.description,
        priority: draft.priority || 'MEDIUM',
      })
      toast.success('Maintenance request submitted.')
      setDraft((current) => ({ ...current, resourceId: '', title: '', description: '' }))
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Maintenance request could not be submitted.'))
    }
  }

  async function cancelRequest(path, id) {
    try {
      await api.patch(`${path}/${id}/cancel`)
      toast.success('Request cancelled.')
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Request could not be cancelled.'))
    }

    async function openResourceHistory(resource) {
      try {
        const { data } = await api.get(`/department-head/resources/${resource.id}/history`)
        setHistory({ resource, ...data.data })
      } catch (requestError) {
        toast.error(getErrorMessage(requestError, 'Resource history could not be loaded.'))
      }
    }
  }

  if (loading && section !== 'requests' && section !== 'bookings' && section !== 'maintenance') return <LoadingScreen label="Loading department workspace" />

  const titles = {
    overview: ['DEPARTMENT WORKSPACE', 'Department overview', `Manage ${user.department || 'your department'} operations.`],
    information: ['DEPARTMENT INFORMATION', 'Department information', 'Assigned department and leadership details.'],
    staff: ['DEPARTMENT STAFF', 'Department lecturers', 'View lecturer profiles and account status.'],
    students: ['DEPARTMENT STUDENTS', 'Department students', 'Search and inspect student accounts.'],
    resources: ['DEPARTMENT RESOURCES', 'Department resources', 'Availability, condition, assignment, and history.'],
    requests: ['RESOURCE REQUESTS', 'Resource requests', 'Submit and monitor department resource requests.'],
    bookings: ['BOOKING MANAGEMENT', 'Booking management', 'Request rooms or equipment and track booking history.'],
    rooms: ['ROOMS AND LABORATORIES', 'Room and laboratory overview', 'Department room capacity and availability.'],
    maintenance: ['MAINTENANCE', 'Maintenance requests', 'Report affected resources and track repairs.'],
    reports: ['REPORTS AND ANALYTICS', 'Department reports', 'Department usage and operational activity.'],
    notifications: ['NOTIFICATIONS', 'Notifications', 'Department and account updates.'],
  }
  const [eyebrow, title, description] = titles[section] || titles.overview

  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      {error && <div className="inline-alert" role="alert">{error}</div>}

      {(section === 'overview' || section === 'information') && overview && (
        <>
          {section === 'overview' ? (
            <section className="stats-grid department-stats">
              <StatCard label="Department students" value={overview.statistics.totalStudents} icon={Users} tone="blue" />
              <StatCard label="Department lecturers" value={overview.statistics.totalLecturers} icon={UserRound} tone="violet" />
              <StatCard label="Department resources" value={overview.statistics.totalResources} icon={Package} tone="green" />
              <StatCard label="Available resources" value={overview.statistics.availableResources} icon={ClipboardCheck} tone="amber" />
              <StatCard label="Assigned resources" value={overview.statistics.assignedResources} icon={Package} tone="blue" />
              <StatCard label="Pending requests" value={overview.statistics.pendingResourceRequests} icon={ClipboardCheck} tone="amber" />
              <StatCard label="Active bookings" value={overview.statistics.activeBookings} icon={CalendarDays} tone="violet" />
              <StatCard label="Maintenance requests" value={overview.statistics.maintenanceRequests} icon={Wrench} tone="red" />
            </section>
          ) : (
            <section className="panel department-info-card">
              <div className="department-info-icon"><Building2 size={24} /></div>
              <div><p>Department</p><h2>{overview.department.name}</h2><small>{overview.department.code}</small></div>
              <dl>
                <div><dt>Campus</dt><dd>{overview.department.campusName}</dd></div>
                <div><dt>Department Head</dt><dd>{overview.department.departmentHeadName || 'Not assigned'}</dd></div>
                <div><dt>Email</dt><dd>{overview.department.departmentHeadEmail || '—'}</dd></div>
                <div><dt>Status</dt><dd>{overview.department.isActive ? 'ACTIVE' : 'INACTIVE'}</dd></div>
              </dl>
            </section>
          )}
          {section === 'overview' && (
            <section className="dashboard-panels department-overview-panels">
              <article className="panel"><div className="panel-heading"><div><h2>Department profile</h2><p>Assigned campus workspace</p></div></div><div className="quick-links"><div><strong>{overview.department.name}</strong><small>{overview.department.code} - {overview.department.campusName}</small></div><div><strong>{overview.department.departmentHeadName || 'Department head not assigned'}</strong><small>Department leadership</small></div></div></article>
              <article className="panel"><div className="panel-heading"><div><h2>Quick actions</h2><p>Department operations</p></div></div><div className="quick-links"><a href="/department/resources"><strong>Manage resources</strong><small>Review availability and assignments</small></a><a href="/department/requests"><strong>Submit requests</strong><small>Request department resources</small></a><a href="/department/maintenance"><strong>Report maintenance</strong><small>Track repairs and progress</small></a></div></article>
            </section>
          )}
        </>
      )}

      {['staff', 'students', 'resources', 'requests', 'bookings', 'rooms', 'maintenance', 'notifications'].includes(section) && (
        <section className="panel table-panel">
          {section !== 'notifications' && (
            <div className="table-toolbar">
              <form className="search-box" onSubmit={(event) => event.preventDefault()}><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${section}`} /></form>
              {['staff', 'students', 'resources', 'requests', 'bookings', 'maintenance'].includes(section) && (
                <select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="">All statuses</option>
                  {(section === 'staff' || section === 'students')
                    ? ['PENDING','APPROVED','REJECTED','SUSPENDED'].map((item) => <option key={item}>{item}</option>)
                    : ['PENDING','APPROVED','REJECTED','CANCELLED','IN_PROGRESS','COMPLETED','AVAILABLE','ASSIGNED','UNDER_MAINTENANCE','DAMAGED'].map((item) => <option key={item}>{item}</option>)}
                </select>
              )}
            </div>
          )}

          {(section === 'staff' || section === 'students') && (
            <div className="table-scroll"><table><thead><tr><th>Member</th><th>Role</th><th>Account status</th><th>Joined</th></tr></thead><tbody>{rows.map((member) => <tr key={member.id}><td><div className="person-cell"><span className="avatar avatar-small">{member.fullName?.slice(0, 2).toUpperCase()}</span><span><strong>{member.fullName}</strong><small>{member.email || 'Private email'}</small></span></div></td><td>{display(member.role)}</td><td><span className={`status-pill status-${member.accountStatus.toLowerCase()}`}>{member.accountStatus}</span></td><td>{new Date(member.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>
          )}
          {section === 'resources' && (
            <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Tag</th><th>Category</th><th>Location</th><th>Condition</th><th>Status</th><th>History</th></tr></thead><tbody>{rows.map((resource) => <tr key={resource.id}><td><strong>{resource.name}</strong></td><td>{resource.assetTag || '—'}</td><td>{resource.categoryName}</td><td>{resource.roomName || 'Department location'}</td><td>{resource.condition}</td><td><span className={`status-pill status-${resource.status.toLowerCase()}`}>{display(resource.status)}</span></td><td><button className="button button-secondary" onClick={() => openResourceHistory(resource)}>View history</button></td></tr>)}</tbody></table></div>
          )}
          {section === 'requests' && (
            <div className="table-scroll"><table><thead><tr><th>Request</th><th>Resource</th><th>Quantity</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td>{item.request_type || item.requestType || 'Resource request'}<small className="resource-subtext">{item.purpose}</small></td><td>{item.resourceName || 'General request'}</td><td>{item.quantity}</td><td><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span></td><td>{new Date(item.created_at || item.createdAt).toLocaleDateString()}</td><td>{item.status === 'PENDING' && <button className="button button-secondary" onClick={() => cancelRequest('/department-head/resource-requests', item.id)}>Cancel</button>}</td></tr>)}</tbody></table></div>
          )}
          {section === 'bookings' && (
            <div className="table-scroll"><table><thead><tr><th>Booking</th><th>Target</th><th>Time</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.title}</strong><small className="resource-subtext">{item.purpose}</small></td><td>{item.roomName || item.resourceName || '—'}</td><td>{new Date(item.start_at).toLocaleString()}<small className="resource-subtext">to {new Date(item.end_at).toLocaleString()}</small></td><td><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span></td><td>{['PENDING','APPROVED'].includes(item.status) && <button className="button button-secondary" onClick={() => cancelRequest('/department-head/bookings', item.id)}>Cancel</button>}</td></tr>)}</tbody></table></div>
          )}
          {section === 'rooms' && (
            <div className="table-scroll"><table><thead><tr><th>Room</th><th>Building</th><th>Type</th><th>Capacity</th><th>Availability</th><th>Status</th></tr></thead><tbody>{rows.map((room) => <tr key={room.id}><td><strong>{room.roomName || room.roomNumber}</strong><small className="resource-subtext">{room.roomNumber}</small></td><td>{room.buildingName}</td><td>{display(room.roomType)}</td><td>{room.capacity || '—'}</td><td>{room.availabilityStatus}</td><td><span className={`status-pill status-${room.status.toLowerCase()}`}>{room.status}</span></td></tr>)}</tbody></table></div>
          )}
          {section === 'maintenance' && (
            <div className="table-scroll"><table><thead><tr><th>Issue</th><th>Resource</th><th>Priority</th><th>Status</th><th>Progress</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.title}</strong><small className="resource-subtext">{item.description}</small></td><td>{item.resourceName}</td><td>{item.priority}</td><td><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span></td><td>{item.resolution_notes || 'Awaiting repair review'}</td></tr>)}</tbody></table></div>
          )}
          {section === 'notifications' && (
            <div className="department-notifications">{rows.map((item) => <article key={item.id}><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.createdAt).toLocaleString()}</small></article>)}</div>
          )}
          {!rows.length && <div className="empty-state table-empty"><strong>No records found</strong><p>There are no records for this department yet.</p></div>}
        </section>
      )}

      {section === 'requests' && (
        <section className="panel department-form-panel"><div className="panel-heading"><div><h2>Submit resource request</h2><p>No inventory records are modified by this request.</p></div></div><form className="department-form" onSubmit={submitResourceRequest}>
          <label className="form-field"><span>Request type</span><select value={draft.requestType || 'ASSIGNMENT'} onChange={(event) => setDraft({ ...draft, requestType: event.target.value })}><option>ASSIGNMENT</option><option>TRANSFER</option><option>PURCHASE</option></select></label>
          <label className="form-field"><span>Affected resource</span><select value={draft.resourceId || ''} onChange={(event) => setDraft({ ...draft, resourceId: event.target.value })}><option value="">General department request</option>{(draft.resources || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Quantity</span><input type="number" min="1" value={draft.quantity || 1} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} /></label>
          <label className="form-field department-form-wide"><span>Purpose</span><textarea required value={draft.purpose || ''} onChange={(event) => setDraft({ ...draft, purpose: event.target.value })} /></label>
          <label className="form-field"><span>Needed from</span><input type="datetime-local" value={draft.neededFrom || ''} onChange={(event) => setDraft({ ...draft, neededFrom: event.target.value })} /></label>
          <label className="form-field"><span>Needed until</span><input type="datetime-local" value={draft.neededUntil || ''} onChange={(event) => setDraft({ ...draft, neededUntil: event.target.value })} /></label>
          <div className="dialog-actions department-form-wide"><button className="button button-primary">Submit request</button></div>
        </form></section>
      )}

      {section === 'bookings' && (
        <section className="panel department-form-panel"><div className="panel-heading"><div><h2>Submit booking request</h2><p>Room and department resource reservations.</p></div></div><form className="department-form" onSubmit={submitBooking}>
          <label className="form-field"><span>Title</span><input required value={draft.title || ''} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label className="form-field"><span>Room</span><select value={draft.roomId || ''} onChange={(event) => setDraft({ ...draft, roomId: event.target.value })}><option value="">Select room</option>{(draft.rooms || []).map((item) => <option key={item.id} value={item.id}>{item.roomName || item.roomNumber}</option>)}</select></label>
          <label className="form-field"><span>Department resource</span><select value={draft.resourceId || ''} onChange={(event) => setDraft({ ...draft, resourceId: event.target.value })}><option value="">Optional equipment</option>{(draft.resources || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Start</span><input required type="datetime-local" value={draft.startAt || ''} onChange={(event) => setDraft({ ...draft, startAt: event.target.value })} /></label>
          <label className="form-field"><span>End</span><input required type="datetime-local" value={draft.endAt || ''} onChange={(event) => setDraft({ ...draft, endAt: event.target.value })} /></label>
          <label className="form-field department-form-wide"><span>Purpose</span><textarea value={draft.purpose || ''} onChange={(event) => setDraft({ ...draft, purpose: event.target.value })} /></label>
          <div className="dialog-actions department-form-wide"><button className="button button-primary">Submit booking</button></div>
        </form></section>
      )}

      {section === 'maintenance' && (
        <section className="panel department-form-panel"><div className="panel-heading"><div><h2>Submit maintenance request</h2><p>Describe the problem and expected repair priority.</p></div></div><form className="department-form" onSubmit={submitMaintenance}>
          <label className="form-field"><span>Affected resource</span><select required value={draft.resourceId || ''} onChange={(event) => setDraft({ ...draft, resourceId: event.target.value })}><option value="">Select resource</option>{(draft.resources || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Priority</span><select value={draft.priority || 'MEDIUM'} onChange={(event) => setDraft({ ...draft, priority: event.target.value })}><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>URGENT</option></select></label>
          <label className="form-field department-form-wide"><span>Issue title</span><input required value={draft.title || ''} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label className="form-field department-form-wide"><span>Problem description</span><textarea required value={draft.description || ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          <div className="dialog-actions department-form-wide"><button className="button button-primary">Submit maintenance request</button></div>
        </form></section>
      )}

      {section === 'reports' && reports && (
        <section className="department-report-grid">
          {[
            ['Resource usage', reports.resourceUsage],
            ['Booking activity', reports.bookingActivity],
            ['Resource requests', reports.resourceRequests],
            ['Department members', reports.memberStatistics],
            ['Maintenance activity', reports.maintenanceActivity],
          ].map(([label, data]) => (
            <article className="panel report-card" key={label}><div className="panel-heading"><div><h2>{label}</h2><p>Current department totals</p></div><BarChart3 size={18} /></div><div className="report-bars">{data.map((item) => <div key={item.name}><span>{display(item.name)}</span><strong>{item.count}</strong></div>)}</div></article>
          ))}
        </section>
      )}

      {history && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setHistory(null)}>
          <section className="dialog-card department-history-dialog" role="dialog" aria-modal="true">
            <h2>{history.resource.name} history</h2>
            <p>Assignment and movement history</p>
            <div className="department-history-list">
              <h3>Assignments</h3>
              {history.assignments?.length ? history.assignments.map((item) => (
                <div key={item.id}><strong>{item.assignedUserName || 'Department assignment'}</strong><small>{item.status} - {new Date(item.assignmentDate).toLocaleDateString()}</small></div>
              )) : <small>No assignment history.</small>}
              <h3>Movements</h3>
              {history.movements?.length ? history.movements.map((item) => (
                <div key={item.id}><strong>{item.reason}</strong><small>{new Date(item.transferDate).toLocaleDateString()}</small></div>
              )) : <small>No movement history.</small>}
            </div>
            <div className="dialog-actions"><button className="button button-secondary" onClick={() => setHistory(null)}>Close</button></div>
          </section>
        </div>
      )}
    </>
  )
}
