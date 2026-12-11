import { useEffect, useState } from 'react'
import { ClipboardCheck, Plus, Search } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'
import { useSearchParams } from 'react-router-dom'

const emptyDraft = { resourceId: '', assignedUserId: '', departmentId: '', expectedReturnDate: '', purpose: '', notes: '' }

export default function ResourceAssignmentsPage() {
  const [searchParams] = useSearchParams()
  const [assignments, setAssignments] = useState([])
  const [resources, setResources] = useState([])
  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [saving, setSaving] = useState(false)
  const [returning, setReturning] = useState(null)
  const [returnCondition, setReturnCondition] = useState('GOOD')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (searchParams.get('action') === 'assign') setAssigning(true)
  }, [searchParams])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/assignments', { params: { limit: 100, search: search || undefined } }),
      api.get('/resources', { params: { limit: 100, status: 'AVAILABLE' } }),
      api.get('/users', { params: { limit: 100 } }),
      api.get('/departments', { params: { limit: 100 } }),
    ]).then(([assignmentsResponse, resourcesResponse, usersResponse, departmentsResponse]) => {
      if (active) {
        setAssignments(assignmentsResponse.data.data.assignments)
        setResources(resourcesResponse.data.data.resources)
        setUsers(usersResponse.data.data.users)
        setDepartments(departmentsResponse.data.data.departments)
      }
    }).catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Assignments could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [search, reloadKey])

  async function assignResource(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await api.post(`/resources/${draft.resourceId}/assign`, {
        assignedUserId: draft.assignedUserId || null,
        departmentId: draft.departmentId || null,
        expectedReturnDate: draft.expectedReturnDate || null,
        purpose: draft.purpose,
        notes: draft.notes,
      })
      toast.success('Resource assigned.')
      setAssigning(false)
      setDraft(emptyDraft)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource could not be assigned.'))
    } finally {
      setSaving(false)
    }
  }

  async function returnResource() {
    setSaving(true)
    try {
      await api.post(`/assignments/${returning.id}/return`, { condition: returnCondition })
      toast.success('Resource returned.')
      setReturning(null)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource could not be returned.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="RESOURCE OPERATIONS" title="Resource assignments" description="Assign resources, review active assignments, and record returns." action={<button className="button button-primary" onClick={() => setAssigning(true)}><Plus size={16} /> Assign resource</button>} />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="table-title"><span className="table-title-icon"><ClipboardCheck size={18} /></span><div><h2>Assignment history</h2><p>{assignments.length} records</p></div></div>
          <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search assignments" /></label>
        </div>
        {loading ? <LoadingSkeleton rows={5} columns={5} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Assigned to</th><th>Department</th><th>Assigned</th><th>Return due</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{assignments.map((assignment) => (
              <tr key={assignment.id}>
                <td><strong>{assignment.resourceName}</strong><small className="resource-subtext">{assignment.assetTag}</small></td>
                <td>{assignment.assignedUserName || 'Department assignment'}</td><td>{assignment.departmentName || '—'}</td>
                <td>{new Date(assignment.assignmentDate).toLocaleDateString()}</td>
                <td>{assignment.expectedReturnDate ? new Date(assignment.expectedReturnDate).toLocaleDateString() : '—'}</td>
                <td><span className={`status-pill ${assignment.isOverdue ? 'status-inactive' : `status-${assignment.status.toLowerCase()}`}`}>{assignment.isOverdue ? 'OVERDUE' : assignment.status}</span></td>
                <td>{assignment.status === 'ACTIVE' ? <button className="button button-secondary" onClick={() => { setReturning(assignment); setReturnCondition('GOOD') }}>Return</button> : '—'}</td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>

      {assigning && <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
        <h2>Assign resource</h2>
        <form className="resource-form" onSubmit={assignResource}>
          <label className="form-field resource-wide"><span>Resource</span><select required value={draft.resourceId} onChange={(event) => setDraft({ ...draft, resourceId: event.target.value })}><option value="">Select available resource</option>{resources.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.assetTag || 'stock item'}</option>)}</select></label>
          <label className="form-field"><span>Assigned user</span><select value={draft.assignedUserId} onChange={(event) => setDraft({ ...draft, assignedUserId: event.target.value })}><option value="">Department assignment</option>{users.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</select></label>
          <label className="form-field"><span>Department</span><select value={draft.departmentId} onChange={(event) => setDraft({ ...draft, departmentId: event.target.value })}><option value="">No department</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Expected return date</span><input type="date" value={draft.expectedReturnDate} onChange={(event) => setDraft({ ...draft, expectedReturnDate: event.target.value })} /></label>
          <label className="form-field resource-wide"><span>Purpose</span><input required value={draft.purpose} onChange={(event) => setDraft({ ...draft, purpose: event.target.value })} /></label>
          <label className="form-field resource-wide"><span>Notes</span><textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
          <div className="dialog-actions resource-wide"><button type="button" className="button button-secondary" onClick={() => setAssigning(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Assign resource'}</button></div>
        </form>
      </section></div>}

      {returning && <div className="modal-backdrop"><section className="dialog-card" role="dialog" aria-modal="true">
        <h2>Return {returning.resourceName}</h2><p>Record the resource condition when it is returned.</p>
        <label className="form-field"><span>Return condition</span><select value={returnCondition} onChange={(event) => setReturnCondition(event.target.value)}>{['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <div className="dialog-actions"><button className="button button-secondary" onClick={() => setReturning(null)}>Cancel</button><button className="button button-primary" disabled={saving} onClick={returnResource}>{saving ? 'Saving…' : 'Confirm return'}</button></div>
      </section></div>}
    </>
  )
}
