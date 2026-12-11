import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardCheck, Eye, Search, X } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState([])
  const [query, setQuery] = useState('')
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [details, setDetails] = useState(null)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/approvals/pending')
      .then(({ data }) => { if (active) setApprovals(data.data.approvals) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Pending requests could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reloadKey])

  useEffect(() => {
    let active = true
    api.get('/approvals/history')
      .then(({ data }) => { if (active) setHistory(data.data.history || []) })
      .catch(() => {})
    return () => { active = false }
  }, [reloadKey])

  function retryLoad() {
    setError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  const filteredApprovals = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return approvals
    return approvals.filter((item) =>
      `${item.fullName} ${item.email} ${item.department || ''} ${item.roleName || ''} ${item.campusName || ''}`
        .toLowerCase()
        .includes(search),
    )
  }, [approvals, query])

  async function decide(item, decision, decisionReason) {
    setSavingId(item.approvalId)
    try {
      const path = decision === 'approve' ? 'approve' : 'reject'
      await api.patch(`/approvals/${item.approvalId}/${path}`, decisionReason ? { reason: decisionReason } : {})
      setApprovals((current) => current.filter((approval) => approval.approvalId !== item.approvalId))
      toast.success(decision === 'approve' ? 'Account approved.' : 'Application rejected.')
      setRejecting(null)
      setReason('')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'The approval decision could not be saved.'))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <>
      <PageHeader eyebrow="ACCESS CONTROL" title="Account approvals" description="Review new campus account requests before granting access." />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="table-title"><span className="table-title-icon"><ClipboardCheck size={18} /></span><div><h2>Pending requests</h2><p>{approvals.length} {approvals.length === 1 ? 'request' : 'requests'} awaiting review</p></div></div>
          <div className="directory-filters"><label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search applicants" aria-label="Search applicants" /></label><button className="button button-secondary" onClick={() => setShowHistory((current) => !current)}>{showHistory ? 'Hide history' : 'Approval history'}</button></div>
        </div>
        {loading ? <LoadingSkeleton rows={5} columns={4} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={retryLoad}>Try again</button></div>
        ) : filteredApprovals.length === 0 ? (
          <div className="empty-state table-empty"><span className="empty-icon"><Check size={20} /></span><strong>{query ? 'No matching requests' : 'All caught up'}</strong><p>{query ? 'Try another name, email, or department.' : 'There are no registration requests waiting for review.'}</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Role / Department</th><th>Submitted</th><th>Decision</th></tr></thead>
            <tbody>{filteredApprovals.map((item) => (
              <tr key={item.approvalId}>
                <td><div className="person-cell"><span className="avatar avatar-small">{item.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{item.fullName}</strong><small>{item.email}</small></span></div></td>
                <td><strong>{item.roleName || item.role}</strong><small className="resource-subtext">{item.department || item.campusName || 'No department assigned'}</small></td>
                <td>{new Date(item.requestedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td><div className="table-actions"><button className="button button-secondary" onClick={() => setDetails(item)}><Eye size={15} /> Details</button><button className="button button-approve" disabled={savingId === item.approvalId} onClick={() => decide(item, 'approve')}><Check size={15} /> Approve</button><button className="button button-reject" disabled={savingId === item.approvalId} onClick={() => { setRejecting(item); setReason('') }}><X size={15} /> Reject</button></div></td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>
      {showHistory && (
        <section className="panel table-panel approval-history">
          <div className="table-toolbar"><div className="table-title"><div><h2>Approval history</h2><p>{history.length} decisions</p></div></div></div>
          <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Role</th><th>Decision</th><th>Decided by</th><th>Date</th><th>Reason</th></tr></thead><tbody>{history.map((item) => <tr key={item.approvalId}><td><strong>{item.fullName}</strong><small className="resource-subtext">{item.email}</small></td><td>{item.roleName}</td><td><span className={`status-pill status-${item.decision.toLowerCase()}`}>{item.decision}</span></td><td>{item.decidedByName || '—'}</td><td>{item.decidedAt ? new Date(item.decidedAt).toLocaleString() : '—'}</td><td>{item.reason || '—'}</td></tr>)}</tbody></table></div>
        </section>
      )}
      {details && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDetails(null)}>
          <section className="dialog-card registration-details" role="dialog" aria-modal="true">
            <h2>Registration details</h2>
            <div className="registration-review-list">
              <p><span>Applicant</span><strong>{details.fullName}</strong></p>
              <p><span>Email</span><strong>{details.email}</strong></p>
              <p><span>Phone</span><strong>{details.phone || '—'}</strong></p>
              <p><span>Requested role</span><strong>{details.roleName}</strong></p>
              <p><span>Campus</span><strong>{details.campusName || '—'}</strong></p>
              <p><span>Department</span><strong>{details.department || '—'}</strong></p>
              {details.studentId && <p><span>Student ID</span><strong>{details.studentId}</strong></p>}
              {details.employeeId && <p><span>Employee ID</span><strong>{details.employeeId}</strong></p>}
              {details.faculty && <p><span>Faculty</span><strong>{details.faculty}</strong></p>}
              {details.program && <p><span>Program</span><strong>{details.program}</strong></p>}
              {details.studyLevel && <p><span>Study level</span><strong>{details.studyLevel}</strong></p>}
              {details.academicYear && <p><span>Academic year</span><strong>{details.academicYear}</strong></p>}
              {details.semester && <p><span>Semester</span><strong>{details.semester}</strong></p>}
              {details.academicPosition && <p><span>Academic position</span><strong>{details.academicPosition}</strong></p>}
              {details.specialization && <p><span>Specialization</span><strong>{details.specialization}</strong></p>}
              {details.qualification && <p><span>Qualification</span><strong>{details.qualification}</strong></p>}
              {details.officeNumber && <p><span>Office number</span><strong>{details.officeNumber}</strong></p>}
              {details.technicalSpecialization && <p><span>Technical specialization</span><strong>{details.technicalSpecialization}</strong></p>}
              {details.yearsOfExperience !== null && details.yearsOfExperience !== undefined && <p><span>Experience</span><strong>{details.yearsOfExperience} years</strong></p>}
              {details.securityUnit && <p><span>Security unit</span><strong>{details.securityUnit}</strong></p>}
              {details.shiftPreference && <p><span>Shift</span><strong>{details.shiftPreference}</strong></p>}
              {details.supervisor && <p><span>Supervisor</span><strong>{details.supervisor}</strong></p>}
              <p><span>Submitted</span><strong>{new Date(details.requestedAt).toLocaleString()}</strong></p>
            </div>
            <div className="dialog-actions"><button className="button button-secondary" onClick={() => setDetails(null)}>Close</button></div>
          </section>
        </div>
      )}
      {rejecting && <div className="modal-backdrop" role="presentation">
        <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="reject-heading">
          <div className="dialog-icon reject"><X size={19} /></div><h2 id="reject-heading">Reject this application?</h2>
          <p>{rejecting.fullName} will be notified that the request was not approved.</p>
          <label className="form-field" htmlFor="reject-reason"><span>Reason <small className="optional-label">Optional</small></span><textarea id="reject-reason" maxLength={500} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add a note for the applicant" /></label>
          <div className="dialog-actions"><button className="button button-secondary" onClick={() => setRejecting(null)}>Cancel</button><button className="button button-danger" disabled={savingId === rejecting.approvalId} onClick={() => decide(rejecting, 'reject', reason)}>{savingId === rejecting.approvalId ? 'Saving…' : 'Reject application'}</button></div>
        </section>
      </div>}
    </>
  )
}
