import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRightLeft, Eye, PackagePlus, Search } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

const statuses = ['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']
const conditions = ['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']
const emptyDraft = {
  name: '', categoryId: '', resourceType: 'INDIVIDUAL', trackingMode: 'INDIVIDUAL', quantity: 1,
  campusId: '', buildingId: '', floorId: '', roomId: '', departmentId: '', condition: 'NEW',
  status: 'AVAILABLE', manufacturer: '', model: '', serialNumber: '', purchaseDate: '',
  purchasePrice: '', supplier: '', warrantyExpirationDate: '', description: '',
}

const display = (value) => value ? value.replaceAll('_', ' ') : '—'

export default function ResourcesPage() {
  const [searchParams] = useSearchParams()
  const [resources, setResources] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ status: '', condition: '', categoryId: '', campusId: '' })
  const [options, setOptions] = useState({ categories: [], campuses: [], buildings: [], floors: [], rooms: [], departments: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState(null)
  const [transfer, setTransfer] = useState(null)
  const [transferDraft, setTransferDraft] = useState({ roomId: '', departmentId: '', reason: '', notes: '' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (searchParams.get('action') === 'add') setEditing({})
  }, [searchParams])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/resource-categories', { params: { limit: 100 } }),
      api.get('/campuses', { params: { limit: 100 } }),
      api.get('/buildings', { params: { limit: 100 } }),
      api.get('/departments', { params: { limit: 100 } }),
      api.get('/rooms', { params: { limit: 100 } }),
    ]).then(([categories, campuses, buildings, departments, rooms]) => {
      if (active) setOptions((current) => ({
        ...current,
        categories: categories.data.data.categories,
        campuses: campuses.data.data.campuses,
        buildings: buildings.data.data.buildings,
        departments: departments.data.data.departments,
        rooms: rooms.data.data.rooms,
      }))
    }).catch((requestError) => {
      if (active) toast.error(getErrorMessage(requestError, 'Resource selectors could not be loaded.'))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const params = { page: pagination.page, limit: 20, search: search || undefined, ...filters }
    api.get('/resources', { params })
      .then(({ data }) => {
        if (active) {
          setResources(data.data.resources)
          setPagination(data.data.pagination)
        }
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Resources could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [pagination.page, search, filters, reloadKey])

  useEffect(() => {
    if (!draft.buildingId) return undefined
    let active = true
    api.get(`/buildings/${draft.buildingId}/floors`, { params: { limit: 100 } })
      .then(({ data }) => { if (active) setOptions((current) => ({ ...current, floors: data.data.floors })) })
      .catch((requestError) => { if (active) toast.error(getErrorMessage(requestError, 'Floors could not be loaded.')) })
    return () => { active = false }
  }, [draft.buildingId])

  useEffect(() => {
    if (!draft.floorId) return undefined
    let active = true
    api.get('/rooms', { params: { floorId: draft.floorId, limit: 100 } })
      .then(({ data }) => { if (active) setOptions((current) => ({ ...current, rooms: data.data.rooms })) })
      .catch((requestError) => { if (active) toast.error(getErrorMessage(requestError, 'Rooms could not be loaded.')) })
    return () => { active = false }
  }, [draft.floorId])

  const filteredBuildings = useMemo(() => options.buildings.filter((item) => !draft.campusId || item.campusId === draft.campusId), [options.buildings, draft.campusId])

  function submitSearch(event) {
    event.preventDefault()
    setPagination((current) => ({ ...current, page: 1 }))
    setSearch(searchText.trim())
  }

  function openForm(resource = null) {
    setEditing(resource)
    setDraft(resource ? {
      ...emptyDraft,
      ...Object.fromEntries(Object.keys(emptyDraft).map((key) => [key, resource[key] ?? emptyDraft[key]])),
    } : emptyDraft)
  }

  async function saveResource(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...draft,
        quantity: Number(draft.quantity),
        purchasePrice: draft.purchasePrice === '' ? null : Number(draft.purchasePrice),
        roomId: draft.roomId || null,
        departmentId: draft.departmentId || null,
        serialNumber: draft.serialNumber || null,
        purchaseDate: draft.purchaseDate || null,
        warrantyExpirationDate: draft.warrantyExpirationDate || null,
      }
      if (editing) await api.put(`/resources/${editing.id}`, payload)
      else await api.post('/resources', payload)
      toast.success(editing ? 'Resource updated.' : 'Resource registered.')
      setEditing(null)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function openDetails(resource) {
    try {
      const { data } = await api.get(`/resources/${resource.id}`)
      setDetails(data.data.resource)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource details could not be loaded.'))
    }
  }

  async function submitTransfer(event) {
    event.preventDefault()
    try {
      await api.post(`/resources/${transfer.id}/movements`, {
        roomId: transferDraft.roomId || null,
        departmentId: transferDraft.departmentId || null,
        reason: transferDraft.reason,
        notes: transferDraft.notes,
      })
      toast.success('Resource transfer recorded.')
      setTransfer(null)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Resource transfer could not be recorded.'))
    }
  }

  return (
    <>
      <PageHeader eyebrow="RESOURCE OPERATIONS" title="All resources" description="Register, search, filter, inspect, edit, and transfer campus assets." action={<button className="button button-primary" onClick={() => openForm()}><PackagePlus size={16} /> Add resource</button>} />
      <section className="panel table-panel">
        <div className="table-toolbar resource-toolbar">
          <form className="search-box" onSubmit={submitSearch}><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search name, tag, or serial" /><button className="search-submit">Search</button></form>
          <div className="directory-filters">
            <select className="filter-select" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select>
            <select className="filter-select" value={filters.condition} onChange={(event) => setFilters({ ...filters, condition: event.target.value })}><option value="">All conditions</option>{conditions.map((item) => <option key={item}>{item}</option>)}</select>
            <select className="filter-select" value={filters.categoryId} onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}><option value="">All categories</option>{options.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </div>
        </div>
        {loading ? <LoadingSkeleton rows={6} columns={6} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
        ) : resources.length === 0 ? (
          <div className="empty-state table-empty"><PackagePlus size={24} /><strong>No resources found</strong><p>Register a resource or change the filters.</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Asset tag</th><th>Category</th><th>Location</th><th>Condition</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{resources.map((resource) => (
              <tr key={resource.id}>
                <td><strong>{resource.name}</strong><small className="resource-subtext">{resource.manufacturer ? `${resource.manufacturer} ${resource.model || ''}` : display(resource.resourceType)}</small></td>
                <td>{resource.assetTag || '—'}</td><td>{resource.categoryName}</td><td>{resource.roomName || resource.buildingName || resource.campusName || '—'}</td>
                <td><span className={`status-pill status-${resource.condition.toLowerCase()}`}>{resource.condition}</span></td>
                <td><span className={`status-pill status-${resource.status.toLowerCase()}`}>{display(resource.status)}</span></td>
                <td><div className="table-actions"><button className="button button-secondary" onClick={() => openDetails(resource)}><Eye size={14} /> View</button><button className="button button-secondary" onClick={() => openForm(resource)}>Edit</button><button className="button button-secondary" onClick={() => { setTransfer(resource); setTransferDraft({ roomId: resource.roomId || '', departmentId: resource.departmentId || '', reason: '', notes: '' }) }}><ArrowRightLeft size={14} /> Transfer</button></div></td>
              </tr>
            ))}</tbody></table></div>
        )}
        {pagination.pages > 1 && <div className="pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button button-secondary" disabled={pagination.page === 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button className="button button-secondary" disabled={pagination.page === pagination.pages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></div>}
      </section>

      {editing !== null && <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
        <h2>{editing ? 'Edit resource' : 'Register resource'}</h2>
        <form className="resource-form" onSubmit={saveResource}>
          <label className="form-field"><span>Resource name</span><input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label className="form-field"><span>Category</span><select required value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}><option value="">Select category</option>{options.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Tracking mode</span><select value={draft.trackingMode} onChange={(event) => setDraft({ ...draft, trackingMode: event.target.value, resourceType: event.target.value })}><option value="INDIVIDUAL">Individually tracked</option><option value="CONSUMABLE">Quantity based</option></select></label>
          <label className="form-field"><span>Quantity</span><input type="number" min="1" required value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} /></label>
          <label className="form-field"><span>Campus</span><select required value={draft.campusId} onChange={(event) => setDraft({ ...draft, campusId: event.target.value, buildingId: '', floorId: '', roomId: '' })}><option value="">Select campus</option>{options.campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Building</span><select required value={draft.buildingId} onChange={(event) => setDraft({ ...draft, buildingId: event.target.value, floorId: '', roomId: '' })}><option value="">Select building</option>{filteredBuildings.map((item) => <option key={item.id} value={item.id}>{item.buildingName}</option>)}</select></label>
          <label className="form-field"><span>Floor</span><select required value={draft.floorId} onChange={(event) => setDraft({ ...draft, floorId: event.target.value, roomId: '' })}><option value="">Select floor</option>{options.floors.map((item) => <option key={item.id} value={item.id}>{item.floorName || `Floor ${item.floorNumber}`}</option>)}</select></label>
          <label className="form-field"><span>Room</span><select value={draft.roomId} onChange={(event) => setDraft({ ...draft, roomId: event.target.value })}><option value="">No specific room</option>{options.rooms.map((item) => <option key={item.id} value={item.id}>{item.roomName || item.roomNumber}</option>)}</select></label>
          <label className="form-field"><span>Department</span><select value={draft.departmentId} onChange={(event) => setDraft({ ...draft, departmentId: event.target.value })}><option value="">No department</option>{options.departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field"><span>Condition</span><select value={draft.condition} onChange={(event) => setDraft({ ...draft, condition: event.target.value })}>{conditions.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Manufacturer</span><input value={draft.manufacturer} onChange={(event) => setDraft({ ...draft, manufacturer: event.target.value })} /></label>
          <label className="form-field"><span>Model</span><input value={draft.model} onChange={(event) => setDraft({ ...draft, model: event.target.value })} /></label>
          <label className="form-field"><span>Serial number</span><input value={draft.serialNumber} onChange={(event) => setDraft({ ...draft, serialNumber: event.target.value })} /></label>
          <label className="form-field"><span>Purchase date</span><input type="date" value={draft.purchaseDate} onChange={(event) => setDraft({ ...draft, purchaseDate: event.target.value })} /></label>
          <label className="form-field"><span>Purchase price</span><input type="number" min="0" step="0.01" value={draft.purchasePrice} onChange={(event) => setDraft({ ...draft, purchasePrice: event.target.value })} /></label>
          <label className="form-field"><span>Supplier</span><input value={draft.supplier} onChange={(event) => setDraft({ ...draft, supplier: event.target.value })} /></label>
          <label className="form-field"><span>Warranty expiration</span><input type="date" value={draft.warrantyExpirationDate} onChange={(event) => setDraft({ ...draft, warrantyExpirationDate: event.target.value })} /></label>
          <label className="form-field resource-wide"><span>Description</span><textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          <div className="dialog-actions resource-wide"><button type="button" className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save resource'}</button></div>
        </form>
      </section></div>}

      {details && <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
        <h2>{details.name}</h2><p className="resource-detail-code">{details.assetTag || 'No asset tag'}</p>
        <div className="resource-detail-grid">
          <span>Category<strong>{details.categoryName}</strong></span><span>Status<strong>{display(details.status)}</strong></span>
          <span>Condition<strong>{details.condition}</strong></span><span>Campus<strong>{details.campusName}</strong></span>
          <span>Location<strong>{details.roomName || details.buildingName || '—'}</strong></span><span>Department<strong>{details.departmentName || '—'}</strong></span>
          <span>Manufacturer<strong>{details.manufacturer || '—'}</strong></span><span>Serial number<strong>{details.serialNumber || '—'}</strong></span>
          <span>Purchase price<strong>{details.purchasePrice ? Number(details.purchasePrice).toLocaleString() : '—'}</strong></span><span>Warranty<strong>{details.warrantyExpirationDate ? new Date(details.warrantyExpirationDate).toLocaleDateString() : '—'}</strong></span>
        </div>
        <div className="dialog-actions"><button className="button button-secondary" onClick={() => setDetails(null)}>Close</button></div>
      </section></div>}

      {transfer && <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
        <h2>Transfer {transfer.name}</h2><p>Record a movement to a new room or department.</p>
        <form className="resource-form" onSubmit={submitTransfer}>
          <label className="form-field"><span>New room</span><select value={transferDraft.roomId} onChange={(event) => setTransferDraft({ ...transferDraft, roomId: event.target.value })}><option value="">No room change</option>{options.rooms.map((item) => <option key={item.id} value={item.id}>{item.roomName || item.roomNumber}</option>)}</select></label>
          <label className="form-field"><span>New department</span><select value={transferDraft.departmentId} onChange={(event) => setTransferDraft({ ...transferDraft, departmentId: event.target.value })}><option value="">No department change</option>{options.departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="form-field resource-wide"><span>Reason</span><input required value={transferDraft.reason} onChange={(event) => setTransferDraft({ ...transferDraft, reason: event.target.value })} /></label>
          <label className="form-field resource-wide"><span>Notes</span><textarea value={transferDraft.notes} onChange={(event) => setTransferDraft({ ...transferDraft, notes: event.target.value })} /></label>
          <div className="dialog-actions resource-wide"><button type="button" className="button button-secondary" onClick={() => setTransfer(null)}>Cancel</button><button className="button button-primary">Record transfer</button></div>
        </form>
      </section></div>}
    </>
  )
}
