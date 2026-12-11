import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardCheck, Search, X } from 'lucide-react'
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

  useEffect(() => {
    let active = true
    api.get('/approvals/pending')
      .then(({ data }) => { if (active) setApprovals(data.data.approvals) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Pending requests could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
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
    return approvals.filter((item) => `${item.fullName} ${item.email} ${item.department || ''}`.toLowerCase().includes(search))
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
          <label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search applicants" aria-label="Search applicants" /></label>
        </div>
        {loading ? <LoadingSkeleton rows={5} columns={4} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={retryLoad}>Try again</button></div>
        ) : filteredApprovals.length === 0 ? (
          <div className="empty-state table-empty"><span className="empty-icon"><Check size={20} /></span><strong>{query ? 'No matching requests' : 'All caught up'}</strong><p>{query ? 'Try another name, email, or department.' : 'There are no registration requests waiting for review.'}</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Department</th><th>Submitted</th><th>Decision</th></tr></thead>
            <tbody>{filteredApprovals.map((item) => (
              <tr key={item.approvalId}>
                <td><div className="person-cell"><span className="avatar avatar-small">{item.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{item.fullName}</strong><small>{item.email}</small></span></div></td>
                <td>{item.department || <span className="muted">Not assigned</span>}</td>
                <td>{new Date(item.requestedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td><div className="table-actions"><button className="button button-approve" disabled={savingId === item.approvalId} onClick={() => decide(item, 'approve')}><Check size={15} /> Approve</button><button className="button button-reject" disabled={savingId === item.approvalId} onClick={() => { setRejecting(item); setReason('') }}><X size={15} /> Reject</button></div></td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>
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
