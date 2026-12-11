import { useEffect, useState } from 'react'
import {
  Bell, Building2, CalendarDays, ClipboardCheck, FlaskConical,
  Package, PackageCheck, Search, UserRound, Wrench,
} from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import StatCard from '../../components/dashboard/StatCard'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

const display = (value) => value ? value.replaceAll('_', ' ').replaceAll('-', ' ') : '—'

export default function StudentDashboard({ section = 'overview' }) {
  const { user } = useAuth()
  const [statistics, setStatistics] = useState(null)
  const [rows, setRows] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [roomType, setRoomType] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reload, setReload] = useState(0)
  const [bookingDraft, setBookingDraft] = useState({ roomId: '', resourceId: '', title: '', purpose: '', startAt: '', endAt: '' })
  const [details, setDetails] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = { page: pagination.page, limit: 20, search: search || undefined }

    let request
    if (section === 'overview') request = api.get('/student/dashboard')
    else if (section === 'resources') request = api.get('/student/resources', { params: { ...params, categoryId: categoryId || undefined } })
    else if (section === 'rooms') request = api.get('/student/rooms', { params: { ...params, roomType: roomType || undefined, availabilityStatus: 'AVAILABLE' } })
    else if (section === 'laboratories') request = api.get('/student/rooms', { params: { ...params, roomType: 'laboratory', availabilityStatus: 'AVAILABLE' } })
    else if (section === 'facilities') request = api.get('/student/facilities', { params })
    else if (section === 'book-room' || section === 'equipment') request = api.get(section === 'equipment' ? '/student/resources' : '/student/rooms', { params: { limit: 100, availabilityStatus: section === 'equipment' ? undefined : 'AVAILABLE' } })
    else if (section === 'bookings' || section === 'history') request = api.get('/student/bookings', { params: { status: status || undefined, from: from || undefined, to: to || undefined, page: pagination.page, limit: 20 } })
    else if (section === 'assignments') request = api.get('/student/assignments')
    else if (section === 'notifications') request = api.get('/student/notifications', { params: { limit: 100 } })
    else request = api.get('/student/dashboard')

    request.then(({ data }) => {
      if (!active) return
      if (section === 'overview') setStatistics(data.data.statistics)
      else if (section === 'notifications') setRows(data.data.notifications)
      else if (section === 'assignments') setRows(data.data.assignments)
      else if (section === 'bookings' || section === 'history') {
        setRows(data.data.bookings)
        setPagination(data.data.pagination)
      } else {
        const key = section === 'resources' || section === 'equipment' ? 'resources'
          : section === 'facilities' ? 'facilities'
            : 'rooms'
        setRows(data.data[key])
        setPagination(data.data.pagination)
      }
    }).catch((requestError) => {
      if (active) setError(getErrorMessage(requestError, 'Student information could not be loaded.'))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [section, pagination.page, search, categoryId, roomType, status, from, to, reload])

  useEffect(() => {
    if (!['resources', 'equipment', 'book-room'].includes(section)) return
    api.get('/student/resources/categories')
      .then(({ data }) => setCategories(data.data.categories))
      .catch(() => {})
  }, [section])

  async function submitBooking(event) {
    event.preventDefault()
    try {
      await api.post('/student/bookings', {
        roomId: bookingDraft.roomId || null,
        resourceId: bookingDraft.resourceId || null,
        title: bookingDraft.title,
        purpose: bookingDraft.purpose,
        startAt: bookingDraft.startAt,
        endAt: bookingDraft.endAt,
      })
      toast.success('Booking request submitted.')
      setBookingDraft({ roomId: '', resourceId: '', title: '', purpose: '', startAt: '', endAt: '' })
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Booking request could not be submitted.'))
    }
  }

  async function cancelBooking(id) {
    if (!window.confirm('Cancel this booking request?')) return
    try {
      await api.patch(`/student/bookings/${id}/cancel`)
      toast.success('Booking cancelled.')
      setReload((value) => value + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Booking could not be cancelled.'))
    }
  }

  async function openResource(resource) {
    try {
      const { data } = await api.get(`/resources/${resource.id}`)
      setDetails(data.data.resource)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource details could not be loaded.'))
    }
  }

  async function markRead(notificationId) {
    try {
      await api.patch(`/notifications/${notificationId}/read`)
      setRows((current) => current.map((item) => item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Notification could not be updated.'))
    }
  }

  const titles = {
    overview: ['STUDENT WORKSPACE', 'Dashboard Overview', `Welcome, ${user.fullName}`],
    resources: ['RESOURCE DISCOVERY', 'Browse Campus Resources', 'Search available resources and review their locations.'],
    rooms: ['ROOM DISCOVERY', 'Browse Rooms', 'Find bookable rooms across campus.'],
    laboratories: ['LABORATORY DISCOVERY', 'Browse Laboratories', 'Find available laboratory facilities.'],
    facilities: ['FACILITY DISCOVERY', 'Browse Facilities', 'Explore campus buildings and facilities.'],
    'book-room': ['ROOM REQUEST', 'Book a Room', 'Submit a room reservation request.'],
    equipment: ['EQUIPMENT REQUEST', 'Request Equipment', 'Request available campus equipment.'],
    bookings: ['MY BOOKINGS', 'My Bookings', 'Track pending and approved reservations.'],
    history: ['BOOKING HISTORY', 'Booking History', 'Review all your reservation activity.'],
    assignments: ['ASSIGNED RESOURCES', 'My Assigned Resources', 'Track resources assigned to you and return reminders.'],
    notifications: ['NOTIFICATIONS', 'Notifications', 'Booking updates, reminders, and system announcements.'],
  }
  const [eyebrow, title, description] = titles[section] || titles.overview

  if (section === 'overview' && loading) return <LoadingScreen label="Loading your student workspace" />

  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      {error && <div className="inline-alert" role="alert">{error}</div>}

      {section === 'overview' && statistics && (
        <>
          <section className="stats-grid student-stats">
            <StatCard label="Active bookings" value={statistics.activeBookings} icon={CalendarDays} tone="green" />
            <StatCard label="Pending requests" value={statistics.pendingBookings} icon={ClipboardCheck} tone="amber" />
            <StatCard label="Approved bookings" value={statistics.approvedBookings} icon={PackageCheck} tone="blue" />
            <StatCard label="Assigned resources" value={statistics.assignedResources} icon={Package} tone="violet" />
            <StatCard label="Upcoming reservations" value={statistics.upcomingReservations} icon={CalendarDays} tone="blue" />
            <StatCard label="Overdue resources" value={statistics.overdueResources} icon={Wrench} tone="red" />
            <StatCard label="Unread notifications" value={statistics.unreadNotifications} icon={Bell} tone="amber" />
          </section>
          <section className="dashboard-panels student-overview-panels">
            <article className="panel"><div className="panel-heading"><div><h2>Campus discovery</h2><p>Find a room or resource</p></div></div><div className="quick-links"><a href="/student/resources"><strong>Browse resources</strong><small>Search equipment and assets</small></a><a href="/student/rooms"><strong>Browse rooms</strong><small>Find an available location</small></a><a href="/student/laboratories"><strong>Browse laboratories</strong><small>View laboratory facilities</small></a></div></article>
            <article className="panel"><div className="panel-heading"><div><h2>My activity</h2><p>Recent student operations</p></div></div><div className="quick-links"><a href="/student/book-room"><strong>Book a room</strong><small>Submit a reservation request</small></a><a href="/student/equipment"><strong>Request equipment</strong><small>Find eligible equipment</small></a><a href="/student/assignments"><strong>Assigned resources</strong><small>Review due dates and returns</small></a></div></article>
          </section>
        </>
      )}

      {['resources', 'rooms', 'laboratories', 'facilities', 'equipment', 'book-room'].includes(section) && (
        <section className="panel table-panel">
          <div className="table-toolbar">
            <form className="search-box" onSubmit={(event) => event.preventDefault()}><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }} placeholder={`Search ${section === 'facilities' ? 'facilities' : section}`} /></form>
            {section === 'resources' && <select className="filter-select" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
            {section === 'rooms' && <select className="filter-select" value={roomType} onChange={(event) => { setRoomType(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }}><option value="">All room types</option>{['classroom','laboratory','office','meeting_room','conference_room','library','storage','auditorium','other'].map((item) => <option key={item}>{item}</option>)}</select>}
          </div>
          {loading ? <LoadingScreen label="Loading campus results" /> : (
            <>
              {section === 'resources' || section === 'equipment' ? (
                <div className="student-resource-grid">
                  {rows.map((resource) => <article className="student-resource-card" key={resource.id}><div className="student-resource-icon"><Package size={22} /></div><div><h3>{resource.name}</h3><p>{resource.description || 'No description provided.'}</p><div className="student-card-meta"><span>{resource.categoryName}</span><span>{resource.buildingName}</span><span>{resource.roomName || resource.roomNumber || 'Location not specified'}</span></div><span className="status-pill status-available">{display(resource.status)}</span></div><button className="button button-secondary" onClick={() => openResource(resource)}>View details</button></article>)}
                </div>
              ) : section === 'facilities' ? (
                <div className="student-resource-grid">
                  {rows.map((facility) => <article className="student-resource-card student-facility-card" key={facility.id}>{facility.imageUrl ? <img src={facility.imageUrl} alt={facility.imageAlt || facility.buildingName} /> : <div className="student-resource-icon"><Building2 size={22} /></div>}<div><h3>{facility.buildingName}</h3><p>{facility.description || 'Campus facility'}</p><div className="student-card-meta"><span>{display(facility.buildingType)}</span><span>{facility.address || 'Campus location'}</span></div></div></article>)}
                </div>
              ) : (
                <div className="table-scroll"><table><thead><tr><th>Room</th><th>Building</th><th>Type</th><th>Floor</th><th>Capacity</th><th>Availability</th></tr></thead><tbody>{rows.map((room) => <tr key={room.id}><td><strong>{room.roomName || room.roomNumber}</strong><small className="resource-subtext">{room.roomNumber}</small></td><td>{room.buildingName}</td><td>{display(room.roomType)}</td><td>{room.floorNumber}</td><td>{room.capacity || '—'}</td><td><span className="status-pill status-available">{display(room.availabilityStatus)}</span></td></tr>)}</tbody></table></div>
              )}
              {!rows.length && <div className="empty-state table-empty"><strong>No results found</strong><p>Try changing your search or filters.</p></div>}
            </>
          )}
          {pagination.pages > 1 && <div className="pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button button-secondary" disabled={pagination.page <= 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button className="button button-secondary" disabled={pagination.page >= pagination.pages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></div>}
        </section>
      )}

      {['book-room', 'equipment'].includes(section) && (
        <section className="panel department-form-panel"><div className="panel-heading"><div><h2>{section === 'equipment' ? 'Equipment request' : 'Room booking request'}</h2><p>Requests are checked for availability and double bookings.</p></div></div><form className="department-form" onSubmit={submitBooking}>
          <label className="form-field"><span>Request title</span><input required value={bookingDraft.title} onChange={(event) => setBookingDraft({ ...bookingDraft, title: event.target.value })} /></label>
          {section === 'book-room' ? <label className="form-field"><span>Room</span><select required value={bookingDraft.roomId} onChange={(event) => setBookingDraft({ ...bookingDraft, roomId: event.target.value, resourceId: '' })}><option value="">Select room</option>{rows.map((room) => <option key={room.id} value={room.id}>{room.roomName || room.roomNumber} - {room.buildingName}</option>)}</select></label> : <label className="form-field"><span>Equipment</span><select required value={bookingDraft.resourceId} onChange={(event) => setBookingDraft({ ...bookingDraft, resourceId: event.target.value, roomId: '' })}><option value="">Select equipment</option>{rows.map((resource) => <option key={resource.id} value={resource.id}>{resource.name} - {resource.assetTag || 'No tag'}</option>)}</select></label>}
          <label className="form-field"><span>Start date and time</span><input required type="datetime-local" value={bookingDraft.startAt} onChange={(event) => setBookingDraft({ ...bookingDraft, startAt: event.target.value })} /></label>
          <label className="form-field"><span>End date and time</span><input required type="datetime-local" value={bookingDraft.endAt} onChange={(event) => setBookingDraft({ ...bookingDraft, endAt: event.target.value })} /></label>
          <label className="form-field department-form-wide"><span>Purpose</span><textarea required value={bookingDraft.purpose} onChange={(event) => setBookingDraft({ ...bookingDraft, purpose: event.target.value })} /></label>
          <div className="dialog-actions department-form-wide"><button className="button button-primary">Submit request</button></div>
        </form></section>
      )}

      {['bookings', 'history'].includes(section) && (
        <section className="panel table-panel">
          {section === 'history' && <div className="table-toolbar"><select className="filter-select" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['PENDING','APPROVED','REJECTED','COMPLETED','CANCELLED'].map((item) => <option key={item}>{item}</option>)}</select><input className="filter-select" type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Start date" /><input className="filter-select" type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="End date" /></div>}
          {loading ? <LoadingScreen label="Loading bookings" /> : <div className="table-scroll"><table><thead><tr><th>Booking</th><th>Target</th><th>Time</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.title}</strong><small className="resource-subtext">{item.purpose}</small></td><td>{item.roomName || item.resourceName || '—'}{item.assetTag ? ` - ${item.assetTag}` : ''}</td><td>{new Date(item.startAt).toLocaleString()}<small className="resource-subtext">to {new Date(item.endAt).toLocaleString()}</small></td><td><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span></td><td>{['PENDING','APPROVED'].includes(item.status) ? <button className="button button-secondary" onClick={() => cancelBooking(item.id)}>Cancel</button> : '—'}</td></tr>)}</tbody></table></div>}
          {!loading && !rows.length && <div className="empty-state table-empty"><strong>No bookings found</strong><p>Submit a room or equipment request to get started.</p></div>}
        </section>
      )}

      {section === 'assignments' && (
        <section className="panel table-panel">{loading ? <LoadingScreen label="Loading assigned resources" /> : <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Asset tag</th><th>Assigned</th><th>Return due</th><th>Condition</th><th>Return status</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.resourceName}</strong></td><td>{item.assetTag || '—'}</td><td>{new Date(item.assignmentDate).toLocaleDateString()}</td><td>{item.expectedReturnDate ? new Date(item.expectedReturnDate).toLocaleDateString() : '—'}</td><td>{item.condition}</td><td>{item.isOverdue ? <span className="status-pill status-inactive">OVERDUE</span> : <span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span>}</td></tr>)}</tbody></table></div>}{!loading && !rows.length && <div className="empty-state table-empty"><strong>No assigned resources</strong><p>Resources assigned to you will appear here.</p></div>}</section>
      )}

      {section === 'notifications' && (
        <section className="panel"><div className="department-notifications">{rows.map((item) => <article key={item.id}><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.createdAt).toLocaleString()}</small>{!item.readAt && <button className="button button-secondary" onClick={() => markRead(item.id)}>Mark read</button>}</article>)}</div>{!rows.length && <div className="empty-state table-empty"><strong>No notifications</strong><p>Updates and reminders will appear here.</p></div>}</section>
      )}

      {details && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDetails(null)}><section className="dialog-card department-history-dialog" role="dialog" aria-modal="true"><h2>{details.name}</h2><p>{details.description || 'No description provided.'}</p><div className="student-card-meta"><span>Asset tag: {details.assetTag || '—'}</span><span>Condition: {details.condition}</span><span>Status: {display(details.status)}</span><span>Location: {details.roomName || details.buildingName || '—'}</span></div>{details.images?.length > 0 && <div className="student-detail-images">{details.images.map((image) => <img key={image.id} src={image.filePath} alt={image.fileName} />)}</div>}<div className="dialog-actions"><button className="button button-secondary" onClick={() => setDetails(null)}>Close</button></div></section></div>}
    </>
  )
}
