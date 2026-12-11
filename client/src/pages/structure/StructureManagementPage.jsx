import { useEffect, useMemo, useState } from 'react'
import { Building2, Edit3, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { useAuth } from '../../hooks/useAuth'
import { api, getErrorMessage } from '../../services/api'

const entityConfig = {
  campuses: {
    label: 'Campuses',
    singular: 'campus',
    collection: 'campuses',
    columns: ['name', 'campusCode', 'city', 'status'],
    fields: [
      { name: 'name', label: 'Campus name', required: true },
      { name: 'campusCode', label: 'Campus code', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'address', label: 'Address' },
      { name: 'city', label: 'City' },
      { name: 'region', label: 'Region' },
      { name: 'country', label: 'Country' },
      { name: 'latitude', label: 'Latitude', type: 'number' },
      { name: 'longitude', label: 'Longitude', type: 'number' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'] },
    ],
  },
  departments: {
    label: 'Departments',
    singular: 'department',
    collection: 'departments',
    columns: ['name', 'code', 'campusName', 'departmentHeadName', 'status'],
    fields: [
      { name: 'name', label: 'Department name', required: true },
      { name: 'code', label: 'Department code', required: true },
      { name: 'campusId', label: 'Campus', type: 'select', source: 'campuses' },
      { name: 'departmentHeadId', label: 'Department head', type: 'select', source: 'departmentHeads' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'] },
    ],
  },
  buildings: {
    label: 'Buildings',
    singular: 'building',
    collection: 'buildings',
    columns: ['buildingName', 'buildingCode', 'campusName', 'buildingType', 'totalFloors', 'imageUrl', 'status'],
    fields: [
      { name: 'buildingName', label: 'Building name', required: true },
      { name: 'buildingCode', label: 'Building code', required: true },
      { name: 'campusId', label: 'Campus', type: 'select', source: 'campuses', required: true },
      { name: 'departmentId', label: 'Department', type: 'select', source: 'departments' },
      { name: 'buildingType', label: 'Building type', type: 'select', options: ['academic', 'administration', 'library', 'laboratory', 'student_services', 'sports', 'residential', 'other'] },
      { name: 'address', label: 'Address' },
      { name: 'latitude', label: 'Latitude', type: 'number' },
      { name: 'longitude', label: 'Longitude', type: 'number' },
      { name: 'totalFloors', label: 'Total floors', type: 'number' },
      { name: 'imageUrl', label: 'Building image URL', type: 'url' },
      { name: 'imageAlt', label: 'Building image description' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'] },
    ],
  },
  floors: {
    label: 'Floors',
    singular: 'floor',
    collection: 'floors',
    columns: ['floorNumber', 'floorName', 'buildingName', 'status'],
    fields: [
      { name: 'buildingId', label: 'Building', type: 'select', source: 'buildings', required: true, clientOnly: true },
      { name: 'floorNumber', label: 'Floor number (basement levels may be negative; ground is 0)', type: 'number', required: true },
      { name: 'floorName', label: 'Floor name' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'] },
    ],
  },
  rooms: {
    label: 'Rooms',
    singular: 'room',
    collection: 'rooms',
    columns: ['roomNumber', 'roomName', 'roomType', 'buildingName', 'floorNumber', 'departmentName', 'capacity', 'availabilityStatus'],
    fields: [
      { name: 'buildingId', label: 'Building', type: 'select', source: 'buildings', required: true, clientOnly: true },
      { name: 'floorId', label: 'Floor', type: 'select', source: 'floors', required: true },
      { name: 'roomNumber', label: 'Room number', required: true },
      { name: 'roomName', label: 'Room name' },
      { name: 'roomType', label: 'Room type', type: 'select', options: ['classroom', 'laboratory', 'office', 'meeting_room', 'conference_room', 'library', 'storage', 'auditorium', 'other'] },
      { name: 'departmentId', label: 'Department', type: 'select', source: 'departments' },
      { name: 'capacity', label: 'Capacity', type: 'number' },
      { name: 'area', label: 'Area (m²)', type: 'number' },
      { name: 'availabilityStatus', label: 'Availability', type: 'select', options: ['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'RESERVED'] },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'] },
    ],
  },
}

const collectionPath = {
  campuses: '/campuses',
  departments: '/departments',
  buildings: '/buildings',
  rooms: '/rooms',
}

const listKey = {
  campuses: 'campuses',
  departments: 'departments',
  buildings: 'buildings',
  floors: 'floors',
  rooms: 'rooms',
}
const sortOptions = {
  campuses: [['name', 'Campus name'], ['code', 'Code'], ['createdAt', 'Created date']],
  departments: [['name', 'Department name'], ['code', 'Code'], ['createdAt', 'Created date']],
  buildings: [['name', 'Building name'], ['code', 'Code'], ['createdAt', 'Created date']],
  floors: [['number', 'Floor number'], ['name', 'Floor name'], ['createdAt', 'Created date']],
  rooms: [['number', 'Room number'], ['name', 'Room name'], ['capacity', 'Capacity'], ['createdAt', 'Created date']],
}

const displayValue = (value) => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string' && value.includes('_')) return value.replaceAll('_', ' ')
  return value
}

export default function StructureManagementPage() {
  const { user } = useAuth()
  const isAdministrator = ['super_admin', 'campus_admin'].includes(user.role)
  const entities = useMemo(() => isAdministrator
    ? ['campuses', 'departments', 'buildings', 'floors', 'rooms']
    : ['rooms'], [isAdministrator])
  const [selectedEntity, setEntity] = useState(entities[0])
  const entity = entities.includes(selectedEntity) ? selectedEntity : entities[0]
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ campusId: '', buildingId: '', floorId: '', departmentId: '', roomType: '', availabilityStatus: '', status: '' })
  const [sortBy, setSortBy] = useState('name')
  const [options, setOptions] = useState({ campuses: [], departments: [], buildings: [], floors: [], floorsBuildingId: '', departmentHeads: [] })
  const [loadedRequestKey, setLoadedRequestKey] = useState('')
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveFieldErrors, setSaveFieldErrors] = useState({})
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const requests = [
      api.get('/campuses', { params: { limit: 100 } }),
      api.get('/departments', { params: { limit: 100 } }),
      api.get('/buildings', { params: { limit: 100 } }),
    ]
    if (isAdministrator) requests.push(api.get('/users', { params: { role: 'department_head', limit: 100 } }))
    Promise.all(requests).then(([campuses, departments, buildings, heads]) => {
      if (active) setOptions((current) => ({
        ...current,
        campuses: campuses.data.data.campuses,
        departments: departments.data.data.departments,
        buildings: buildings.data.data.buildings,
        departmentHeads: heads?.data.data.users || [],
      }))
    }).catch((requestError) => {
      if (active) toast.error(getErrorMessage(requestError, 'Structure selectors could not be loaded.'))
    })
    return () => { active = false }
  }, [isAdministrator])

  useEffect(() => {
    const buildingId = entity === 'floors' ? filters.buildingId : (entity === 'rooms' ? draft.buildingId || filters.buildingId : '')
    if (!buildingId) return undefined
    let active = true
    api.get(`/buildings/${buildingId}/floors`, { params: { limit: 100 } })
      .then(({ data }) => {
        if (active) setOptions((current) => ({ ...current, floors: data.data.floors, floorsBuildingId: buildingId }))
      })
      .catch((requestError) => { if (active) toast.error(getErrorMessage(requestError, 'Floors could not be loaded.')) })
    return () => { active = false }
  }, [entity, filters.buildingId, draft.buildingId])

  const hasListPath = entity !== 'floors' || Boolean(filters.buildingId)
  const listRequestKey = JSON.stringify([entity, pagination.page, filters, search, sortBy, reloadKey])
  const loading = hasListPath && loadedRequestKey !== listRequestKey
  const error = requestError.key === listRequestKey ? requestError.message : ''
  useEffect(() => {
    let active = true
    const config = entityConfig[entity]
    const params = { page: pagination.page, limit: 20, sortBy, sortOrder: 'asc' }
    if (search) params.search = search
    Object.entries(filters).forEach(([key, value]) => {
      if (value && ['campusId', 'buildingId', 'floorId', 'departmentId', 'roomType', 'availabilityStatus', 'status'].includes(key)) params[key] = value
    })
    let path = collectionPath[entity]
    if (entity === 'floors') path = filters.buildingId ? `/buildings/${filters.buildingId}/floors` : ''
    if (!path) return undefined
    api.get(path, { params }).then(({ data }) => {
      if (active) {
        setRows(data.data[listKey[entity]])
        setPagination(data.data.pagination)
      }
    }).catch((requestError) => {
      if (active) setRequestError({ key: listRequestKey, message: getErrorMessage(requestError, `${config.label} could not be loaded.`) })
    }).finally(() => { if (active) setLoadedRequestKey(listRequestKey) })
    return () => { active = false }
  }, [entity, pagination.page, filters, search, sortBy, reloadKey, listRequestKey])

  function changeEntity(nextEntity) {
    setEntity(nextEntity)
    setSortBy(sortOptions[nextEntity][0][0])
    setPagination((current) => ({ ...current, page: 1 }))
    closeForm()
  }

  function submitSearch(event) {
    event.preventDefault()
    setPagination((current) => ({ ...current, page: 1 }))
    setSearch(searchText.trim())
  }

  function setFilter(key, value) {
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === 'buildingId' || key === 'campusId' ? { floorId: '' } : {}),
      ...(key === 'campusId' ? { buildingId: '' } : {}),
    }))
    setPagination((current) => ({ ...current, page: 1 }))
  }

  function openForm(row = null) {
    setEditing(row)
    setSaveError('')
    setSaveFieldErrors({})
    const initial = {}
    entityConfig[entity].fields.forEach(({ name }) => {
      initial[name] = row?.[name] === null || row?.[name] === undefined ? '' : row[name]
    })
    if (entity === 'rooms' && row) initial.buildingId = row.buildingId
    if (entity === 'floors' && row) initial.buildingId = row.buildingId
    if (!row) {
      initial.status = 'ACTIVE'
      if (entity === 'buildings' && options.campuses[0]) initial.campusId = options.campuses[0].id
      if (entity === 'floors' && filters.buildingId) initial.buildingId = filters.buildingId
      if (entity === 'rooms') {
        initial.buildingId = filters.buildingId || options.buildings[0]?.id || ''
        initial.floorId = filters.floorId || ''
        initial.roomType = 'classroom'
        initial.availabilityStatus = 'AVAILABLE'
      }
    }
    setDraft(initial)
  }

  function closeForm() {
    setEditing(null)
    setDraft({})
    setSaveError('')
    setSaveFieldErrors({})
  }

  function selectOptions(field) {
    if (field.options) return field.options.map((value) => ({ value, label: displayValue(value) }))
    if (field.source === 'campuses') return options.campuses.map((item) => ({ value: item.id, label: item.name }))
    if (field.source === 'departments') return options.departments.map((item) => ({ value: item.id, label: item.name }))
    if (field.source === 'departmentHeads') return options.departmentHeads
      .filter((item) => !draft.campusId || !item.campusId || item.campusId === draft.campusId)
      .map((item) => ({ value: item.id, label: item.fullName }))
    if (field.source === 'buildings') return options.buildings.map((item) => ({ value: item.id, label: `${item.buildingName} · ${item.campusName}` }))
    if (field.source === 'floors') {
      const buildingId = draft.buildingId || filters.buildingId
      return (options.floorsBuildingId === buildingId ? options.floors : [])
        .map((item) => ({ value: item.id, label: `${item.floorName || `Floor ${item.floorNumber}`} (${item.floorNumber})` }))
    }
    return []
  }

  async function saveRecord(event) {
    event.preventDefault()
    setSaving(true)
    setSaveError('')
    setSaveFieldErrors({})
    const payload = {}
    entityConfig[entity].fields.forEach((field) => {
      if (field.clientOnly || (field.name === 'floorId' && !editing)) return
      const value = draft[field.name]
      if (value === '' || value === undefined) {
        if (['capacity', 'area', 'latitude', 'longitude', 'departmentId', 'departmentHeadId'].includes(field.name)) payload[field.name] = null
        return
      }
      payload[field.name] = field.type === 'number' ? Number(value) : value
    })
    try {
      if (editing) {
        const path = entity === 'campuses' ? `/campuses/${editing.id}`
          : entity === 'departments' ? `/departments/${editing.id}`
            : entity === 'buildings' ? `/buildings/${editing.id}`
              : entity === 'floors' ? `/floors/${editing.id}` : `/rooms/${editing.id}`
        await api.put(path, payload)
      } else {
        const path = entity === 'campuses' ? '/campuses'
          : entity === 'departments' ? '/departments'
            : entity === 'buildings' ? '/buildings'
              : entity === 'floors' ? `/buildings/${draft.buildingId}/floors`
                : `/floors/${draft.floorId}/rooms`
        await api.post(path, payload)
      }
      toast.success(`${entityConfig[entity].singular} ${editing ? 'updated' : 'created'}.`)
      if (entity === 'floors' && !filters.buildingId) setFilter('buildingId', draft.buildingId)
      closeForm()
      setPagination((current) => ({ ...current, page: 1 }))
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      const details = requestError.response?.data?.error?.details
      const fieldErrors = {}
      if (Array.isArray(details)) {
        details.forEach((detail) => {
          if (detail.field) fieldErrors[detail.field] = detail.message
        })
      }
      setSaveFieldErrors(fieldErrors)
      const message = getErrorMessage(requestError, `${entityConfig[entity].singular} could not be saved.`)
      setSaveError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteRecord(row) {
    if (!window.confirm(`Delete ${row.name || row.buildingName || row.roomName || row.roomNumber || row.floorName || `floor ${row.floorNumber}`}?`)) return
    const path = entity === 'campuses' ? `/campuses/${row.id}`
      : entity === 'departments' ? `/departments/${row.id}`
        : entity === 'buildings' ? `/buildings/${row.id}`
          : entity === 'floors' ? `/floors/${row.id}` : `/rooms/${row.id}`
    try {
      await api.delete(path)
      setRows((current) => current.filter((item) => item.id !== row.id))
      toast.success(`${entityConfig[entity].singular} deleted.`)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'This record could not be deleted.'))
    }
  }

  async function changeStatus(row) {
    const next = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    const path = entity === 'campuses' ? `/campuses/${row.id}/status`
      : entity === 'departments' ? `/departments/${row.id}/status`
        : entity === 'buildings' ? `/buildings/${row.id}/status`
          : entity === 'rooms' ? `/rooms/${row.id}/status` : `/floors/${row.id}`
    try {
      if (entity === 'floors') await api.put(path, { status: next })
      else await api.patch(path, { status: next })
      setRows((current) => current.map((item) => item.id === row.id ? { ...item, status: next } : item))
      toast.success(`${entityConfig[entity].singular} ${next.toLowerCase()}.`)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Status could not be changed.'))
    }
  }

  const config = entityConfig[entity]
  const canCreate = entity !== 'campuses' || user.role === 'super_admin'
  const displayedPagination = hasListPath ? pagination : { page: 1, pages: 1, total: 0 }

  return (
    <>
      <PageHeader
        eyebrow="CAMPUS ADMINISTRATION"
        title="Structure management"
        description="Manage campuses, departments, buildings, floors, and room locations."
        action={canCreate && <button className="button button-primary" onClick={() => openForm()}><Plus size={16} /> Add {config.singular}</button>}
      />
      <section className="panel structure-panel">
        <div className="structure-tabs" role="tablist" aria-label="Structure types">
          {entities.map((key) => (
            <button type="button" className={`structure-tab ${entity === key ? 'active' : ''}`} key={key} onClick={() => changeEntity(key)}>
              {entityConfig[key].label}
            </button>
          ))}
        </div>
        <div className="table-toolbar structure-toolbar">
          <div className="table-title"><span className="table-title-icon"><Building2 size={18} /></span><div><h2>{config.label}</h2><p>{hasListPath ? displayedPagination.total || rows.length : 0} records</p></div></div>
          <div className="structure-filters">
            {entity === 'floors' && <select className="filter-select" value={filters.buildingId} onChange={(event) => setFilter('buildingId', event.target.value)} aria-label="Filter floors by building"><option value="">Select a building</option>{options.buildings.map((item) => <option value={item.id} key={item.id}>{item.buildingName}</option>)}</select>}
            {entity === 'rooms' && <>
              <select className="filter-select" value={filters.campusId} onChange={(event) => setFilter('campusId', event.target.value)} aria-label="Filter by campus"><option value="">All campuses</option>{options.campuses.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
              <select className="filter-select" value={filters.buildingId} onChange={(event) => setFilter('buildingId', event.target.value)} aria-label="Filter by building"><option value="">All buildings</option>{options.buildings.filter((item) => !filters.campusId || item.campusId === filters.campusId).map((item) => <option value={item.id} key={item.id}>{item.buildingName}</option>)}</select>
              {filters.buildingId && <select className="filter-select" value={filters.floorId} onChange={(event) => setFilter('floorId', event.target.value)} aria-label="Filter by floor"><option value="">All floors</option>{options.floors.map((item) => <option value={item.id} key={item.id}>{item.floorName || `Floor ${item.floorNumber}`}</option>)}</select>}
              <select className="filter-select" value={filters.departmentId} onChange={(event) => setFilter('departmentId', event.target.value)} aria-label="Filter by department"><option value="">All departments</option>{options.departments.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
              <select className="filter-select" value={filters.roomType} onChange={(event) => setFilter('roomType', event.target.value)} aria-label="Filter by room type"><option value="">All types</option>{entityConfig.rooms.fields.find((field) => field.name === 'roomType').options.map((value) => <option value={value} key={value}>{displayValue(value)}</option>)}</select>
              <select className="filter-select" value={filters.availabilityStatus} onChange={(event) => setFilter('availabilityStatus', event.target.value)} aria-label="Filter by availability"><option value="">All availability</option>{['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'RESERVED'].map((value) => <option value={value} key={value}>{value}</option>)}</select>
              <select className="filter-select" value={filters.status} onChange={(event) => setFilter('status', event.target.value)} aria-label="Filter by record status"><option value="">All statuses</option>{['ACTIVE', 'INACTIVE'].map((value) => <option value={value} key={value}>{value}</option>)}</select>
            </>}
            <select className="filter-select" value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }} aria-label="Sort records">{sortOptions[entity].map(([value, label]) => <option value={value} key={value}>Sort: {label}</option>)}</select>
            <form className="search-box" onSubmit={submitSearch}><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={`Search ${config.label.toLowerCase()}`} aria-label={`Search ${config.label}`} /><button className="search-submit">Search</button></form>
          </div>
        </div>
        {!hasListPath ? (
          <div className="empty-state table-empty"><span className="empty-icon"><Building2 size={20} /></span><strong>Select a building</strong><p>Choose a building to view and manage its floors.</p></div>
        ) : loading ? <LoadingSkeleton rows={5} columns={config.columns.length + 1} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
        ) : rows.length === 0 ? (
          <div className="empty-state table-empty"><span className="empty-icon"><Building2 size={20} /></span><strong>No {config.label.toLowerCase()} found</strong><p>Change your search or filters, or add a new record.</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr>{config.columns.map((column) => <th key={column}>{column.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</th>)}<th>Actions</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.id}>
                {config.columns.map((column) => <td key={column}>{column === 'status' || column === 'availabilityStatus'
                  ? <span className={`status-pill status-${String(row[column]).toLowerCase()}`}>{displayValue(row[column])}</span>
                  : displayValue(row[column])}</td>)}
                <td><div className="table-actions">
                  <button className="icon-button row-action" aria-label={`Edit ${config.singular}`} onClick={() => openForm(row)}><Edit3 size={15} /></button>
                  {row.status && <button className="button button-secondary status-action" onClick={() => changeStatus(row)}>{row.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>}
                  {(user.role === 'super_admin' || (user.role === 'campus_admin' && entity !== 'campuses')) && (
                    <button className="icon-button row-action danger" aria-label={`Delete ${config.singular}`} onClick={() => deleteRecord(row)}><Trash2 size={15} /></button>
                  )}
                </div></td>
              </tr>
            ))}</tbody></table></div>
        )}
        {!loading && displayedPagination.pages > 1 && <div className="pagination"><span>Page {displayedPagination.page} of {displayedPagination.pages}</span><div><button className="button button-secondary" disabled={displayedPagination.page <= 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button className="button button-secondary" disabled={displayedPagination.page >= displayedPagination.pages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></div>}
      </section>
      {Object.keys(draft).length > 0 && (
        <div className="modal-backdrop" role="presentation">
          <form className="dialog-card structure-form" role="dialog" aria-modal="true" aria-labelledby="structure-form-title" onSubmit={saveRecord}>
            <h2 id="structure-form-title">{editing ? 'Edit' : 'Add'} {config.singular}</h2>
            {saveError && <div className="form-alert" role="alert">{saveError}</div>}
            <div className="structure-form-grid">
              {config.fields.map((field) => {
                if (field.name === 'floorId' && !options.floors.length) return null
                const fieldOptions = selectOptions(field)
                const required = field.required || (field.name === 'campusId' && user.role === 'campus_admin')
                const fieldError = saveFieldErrors[field.name]
                return <label className="form-field" key={field.name} htmlFor={`structure-${field.name}`}><span>{field.label}{required && <b> *</b>}</span>
                  {field.type === 'textarea'
                    ? <textarea id={`structure-${field.name}`} aria-invalid={Boolean(fieldError)} required={required} maxLength={2000} value={draft[field.name] || ''} onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))} />
                    : field.type === 'select'
                      ? <select id={`structure-${field.name}`} aria-invalid={Boolean(fieldError)} required={required} value={draft[field.name] || ''} onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value, ...(field.name === 'buildingId' ? { floorId: '' } : {}) }))}><option value="">Select…</option>{fieldOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select>
                      : <input id={`structure-${field.name}`} aria-invalid={Boolean(fieldError)} type={field.type || 'text'} required={required} step={field.type === 'number' ? 'any' : undefined} value={draft[field.name] ?? ''} onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))} />}
                  {fieldError && <small className="field-error">{fieldError}</small>}
                </label>
              })}
            </div>
            <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={closeForm}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : `Create ${config.singular}`}</button></div>
          </form>
        </div>
      )}
    </>
  )
}
