import { useEffect, useState } from 'react'
import { MapPin, Search, UsersRound } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'

const statusClass = (status) => `status-pill status-${status.toLowerCase()}`

export default function UsersPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [confirmingUser, setConfirmingUser] = useState(null)
  const [reason, setReason] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [scopeOptions, setScopeOptions] = useState({ campuses: [], departments: [], departmentHeads: [] })
  const [scopeUser, setScopeUser] = useState(null)
  const [scopeForm, setScopeForm] = useState({ campusId: '', departmentId: '', role: '' })
  const [savingScope, setSavingScope] = useState(false)

  useEffect(() => {
    let active = true
    const params = { limit: 100, offset: 0 }
    if (search) params.search = search
    if (status) params.status = status
    api.get('/users', { params })
      .then(({ data }) => { if (active) setUsers(data.data.users) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'User records could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [search, status, reloadKey])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/campuses', { params: { limit: 100 } }),
      api.get('/departments', { params: { limit: 100 } }),
    ]).then(([campuses, departments]) => {
      if (active) setScopeOptions({
        campuses: campuses.data.data.campuses,
        departments: departments.data.data.departments,
        departmentHeads: [],
      })
    }).catch((requestError) => {
      if (active) toast.error(getErrorMessage(requestError, 'Campus and department scopes could not be loaded.'))
    })
    return () => { active = false }
  }, [])

  function submitSearch(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    const nextSearch = searchText.trim()
    if (nextSearch === search) setReloadKey((current) => current + 1)
    else setSearch(nextSearch)
  }

  function retryLoad() {
    setError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  function changeStatus(value) {
    setLoading(true)
    setError('')
    setStatus(value)
  }

  async function changeAccountStatus(user) {
    const status = user.accountStatus === 'APPROVED' ? 'SUSPENDED' : 'APPROVED'
    setSavingId(user.id)
    try {
      const { data } = await api.patch(`/users/${user.id}/status`, { status, reason })
      setUsers((current) => status && status !== data.data.user.accountStatus
        ? current.filter((item) => item.id !== user.id)
        : current.map((item) => item.id === user.id ? data.data.user : item))
      toast.success(status === 'SUSPENDED' ? 'Account suspended.' : 'Account reactivated.')
      setConfirmingUser(null)
      setReason('')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Account status could not be changed.'))
    } finally {
      setSavingId(null)
    }
  }

  async function saveScope() {
    setSavingScope(true)
    try {
      const { data } = await api.put(`/users/${scopeUser.id}`, {
        campusId: scopeForm.campusId || null,
        departmentId: scopeForm.departmentId || null,
        role: scopeForm.role,
      })
      setUsers((current) => current.map((item) => item.id === scopeUser.id ? data.data.user : item))
      setScopeUser(null)
      toast.success('User campus scope updated.')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'User campus scope could not be updated.'))
    } finally {
      setSavingScope(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="DIRECTORY" title="User management" description="Search campus accounts and review their access status." />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="table-title"><span className="table-title-icon"><UsersRound size={18} /></span><div><h2>Campus users</h2><p>{users.length} accounts shown</p></div></div>
          <div className="directory-filters">
            <form className="search-box" onSubmit={submitSearch}><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search users" aria-label="Search users" /><button className="search-submit" aria-label="Apply search">Search</button></form>
            <select className="filter-select" value={status} onChange={(event) => changeStatus(event.target.value)} aria-label="Filter by account status"><option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="SUSPENDED">Suspended</option></select>
          </div>
        </div>
        {loading ? <LoadingSkeleton rows={6} columns={5} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={retryLoad}>Try again</button></div>
        ) : users.length === 0 ? (
          <div className="empty-state table-empty"><span className="empty-icon"><UsersRound size={20} /></span><strong>No accounts found</strong><p>Change your search or status filter to see more results.</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>User</th><th>Role</th><th>Campus</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{users.map((user) => (
              <tr key={user.id}>
                <td><div className="person-cell"><span className="avatar avatar-small">{user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{user.fullName}</strong><small>{user.email}</small></span></div></td>
                <td>{user.roleName}</td><td>{user.campusName || <span className="muted">Not assigned</span>}</td><td>{user.department || <span className="muted">Not assigned</span>}</td>
                <td><span className={statusClass(user.accountStatus)}>{user.accountStatus}</span></td>
                <td><div className="table-actions">
                  {(user.id !== currentUser.id || currentUser.role === 'super_admin') && <button className="button button-secondary scope-action" onClick={() => { setScopeUser(user); setScopeForm({ campusId: user.campusId || '', departmentId: user.departmentId || '', role: user.role }) }}><MapPin size={13} /> Scope</button>}
                  {user.id !== currentUser.id && ['APPROVED', 'SUSPENDED'].includes(user.accountStatus) && (
                    <button className={`button ${user.accountStatus === 'APPROVED' ? 'button-reject' : 'button-approve'}`} disabled={savingId === user.id} onClick={() => { setConfirmingUser(user); setReason('') }}>
                      {savingId === user.id ? 'Saving...' : user.accountStatus === 'APPROVED' ? 'Suspend' : 'Reactivate'}
                    </button>
                  )}
                </div></td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>
      {confirmingUser && <div className="modal-backdrop" role="presentation">
        <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="status-dialog-heading">
            <div className={`dialog-icon ${confirmingUser.accountStatus === 'APPROVED' ? 'reject' : ''}`}><UsersRound size={18} /></div>
            <h2 id="status-dialog-heading">{confirmingUser.accountStatus === 'APPROVED' ? 'Suspend this account?' : 'Reactivate this account?'}</h2>
            <p>{confirmingUser.accountStatus === 'APPROVED'
              ? `${confirmingUser.fullName} will lose access and active refresh sessions will be revoked.`
              : `${confirmingUser.fullName} will be able to sign in again.`}</p>
            <label className="form-field" htmlFor="status-reason"><span>Reason <small className="optional-label">Optional</small></span><textarea id="status-reason" maxLength={500} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add a note for the user" /></label>
            <div className="dialog-actions">
              <button className="button button-secondary" onClick={() => setConfirmingUser(null)}>Cancel</button>
              <button className={confirmingUser.accountStatus === 'APPROVED' ? 'button button-danger' : 'button button-primary'} disabled={savingId === confirmingUser.id} onClick={() => changeAccountStatus(confirmingUser)}>
                {savingId === confirmingUser.id ? 'Saving...' : confirmingUser.accountStatus === 'APPROVED' ? 'Suspend account' : 'Reactivate account'}
              </button>
            </div>
        </section>
      </div>}
      {scopeUser && <div className="modal-backdrop" role="presentation">
        <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="scope-dialog-heading">
          <div className="dialog-icon"><MapPin size={18} /></div>
          <h2 id="scope-dialog-heading">Assign campus scope</h2>
          <p>Set which campus and department this account can access.</p>
          <label className="form-field" htmlFor="scope-campus"><span>Campus</span><select id="scope-campus" value={scopeForm.campusId} onChange={(event) => setScopeForm({ campusId: event.target.value, departmentId: '' })}>{currentUser.role === 'super_admin' && <option value="">No campus assigned</option>}{scopeOptions.campuses.map((campus) => <option value={campus.id} key={campus.id}>{campus.name}</option>)}</select></label>
          <label className="form-field" htmlFor="scope-department"><span>Department</span><select id="scope-department" value={scopeForm.departmentId} onChange={(event) => setScopeForm((current) => ({ ...current, departmentId: event.target.value }))}><option value="">No department assigned</option>{scopeOptions.departments.filter((department) => !scopeForm.campusId || !department.campusId || department.campusId === scopeForm.campusId).map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}</select></label>
          <label className="form-field" htmlFor="scope-role"><span>Role</span><select id="scope-role" disabled={scopeUser.id === currentUser.id} value={scopeForm.role} onChange={(event) => setScopeForm((current) => ({ ...current, role: event.target.value }))}>
            {Array.from(new Set(['department_head', 'resource_manager', 'lecturer', 'student', 'maintenance_technician', 'security_officer', ...(currentUser.role === 'super_admin' ? ['campus_admin', 'super_admin'] : ['campus_admin', 'super_admin'].includes(scopeUser.role) ? [scopeUser.role] : [])])).map((role) => <option value={role} key={role}>{role.replaceAll('_', ' ')}</option>)}
          </select></label>
          <div className="dialog-actions"><button className="button button-secondary" onClick={() => setScopeUser(null)}>Cancel</button><button className="button button-primary" disabled={savingScope} onClick={saveScope}>{savingScope ? 'Saving…' : 'Save scope'}</button></div>
        </section>
      </div>}
    </>
  )
}
