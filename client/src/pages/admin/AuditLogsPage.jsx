import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    api.get('/audit-logs', { params: { page: pagination.page, limit: 25, search: search || undefined, action: action || undefined } })
      .then(({ data }) => {
        if (active) {
          setLogs(data.data.auditLogs)
          setPagination(data.data.pagination)
        }
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Audit logs could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [pagination.page, search, action, reloadKey])

  function submitSearch(event) {
    event.preventDefault()
    setPagination((current) => ({ ...current, page: 1 }))
    setSearch(searchText.trim())
  }

  return (
    <>
      <PageHeader eyebrow="SECURITY" title="Audit logs" description="Review administrative actions recorded in the system." />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <form className="search-box" onSubmit={submitSearch}><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search actor or action" /><button className="search-submit">Search</button></form>
          <select className="filter-select" value={action} onChange={(event) => { setAction(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }}>
            <option value="">All actions</option>
            <option value="user">User actions</option>
            <option value="campus">Campus actions</option>
            <option value="resource">Resource actions</option>
            <option value="role">Role actions</option>
            <option value="approval">Approval actions</option>
          </select>
        </div>
        {loading ? <LoadingSkeleton rows={8} columns={5} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
        ) : logs.length === 0 ? (
          <div className="empty-state table-empty"><strong>No audit records found</strong><p>Try another search or action filter.</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Actor</th><th>Action</th><th>Affected record</th><th>Date and time</th><th>Metadata</th></tr></thead>
            <tbody>{logs.map((log) => (
              <tr key={log.id}>
                <td><strong>{log.actorName || 'System'}</strong><small className="resource-subtext">{log.actorEmail || 'Automated action'}</small></td>
                <td>{log.action}</td><td>{log.entityType || '—'}<small className="resource-subtext">{log.entityId || '—'}</small></td>
                <td>{new Date(log.createdAt).toLocaleString()}</td><td>{Object.keys(log.metadata || {}).length ? JSON.stringify(log.metadata) : '—'}</td>
              </tr>
            ))}</tbody></table></div>
        )}
        {pagination.pages > 1 && <div className="pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button button-secondary" disabled={pagination.page === 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button className="button button-secondary" disabled={pagination.page === pagination.pages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></div>}
      </section>
    </>
  )
}
