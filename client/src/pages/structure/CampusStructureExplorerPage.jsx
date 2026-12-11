import { useEffect, useState } from 'react'
import { Building2, ChevronDown, ChevronRight, MapPin, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

export default function CampusStructureExplorerPage() {
  const [campuses, setCampuses] = useState([])
  const [structures, setStructures] = useState({})
  const [expanded, setExpanded] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState('')
  const [matches, setMatches] = useState(null)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/campuses', { params: { limit: 100, sortBy: 'name', sortOrder: 'asc' } })
      .then(({ data }) => { if (active) setCampuses(data.data.campuses) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Campuses could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function toggleCampus(campusId) {
    const isOpen = Boolean(expanded[campusId])
    setExpanded((current) => ({ ...current, [campusId]: !current[campusId] }))
    if (isOpen || structures[campusId]) return
    try {
      const { data } = await api.get(`/campuses/${campusId}/structure`)
      setStructures((current) => ({ ...current, [campusId]: data.data.campus }))
    } catch (requestError) {
      setExpanded((current) => ({ ...current, [campusId]: false }))
      setError(getErrorMessage(requestError, 'Campus structure could not be loaded.'))
    }
  }

  function toggleNode(id) {
    setExpanded((current) => ({ ...current, [id]: !current[id] }))
  }

  async function searchStructures(event) {
    event.preventDefault()
    const search = searchText.trim()
    if (!search) {
      setMatches(null)
      return
    }
    setSearching(true)
    setError('')
    try {
      const [campusResult, buildingResult, roomResult] = await Promise.all([
        api.get('/campuses', { params: { search, limit: 100 } }),
        api.get('/buildings', { params: { search, limit: 100 } }),
        api.get('/rooms', { params: { search, limit: 100 } }),
      ])
      setMatches({
        campuses: campusResult.data.data.campuses,
        buildings: buildingResult.data.data.buildings,
        rooms: roomResult.data.data.rooms,
      })
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Structure search could not be completed.'))
    } finally {
      setSearching(false)
    }
  }

  async function openCampusFromSearch(campusId) {
    if (!structures[campusId]) {
      try {
        const { data } = await api.get(`/campuses/${campusId}/structure`)
        setStructures((current) => ({ ...current, [campusId]: data.data.campus }))
      } catch (requestError) {
        setError(getErrorMessage(requestError, 'Campus structure could not be loaded.'))
        return
      }
    }
    setExpanded((current) => ({ ...current, [campusId]: true }))
  }

  return (
    <>
      <PageHeader eyebrow="CAMPUS DIRECTORY" title="Structure explorer" description="Browse campuses, buildings, floors, and room details." />
      <section className="panel explorer-panel">
        <form className="explorer-search" onSubmit={searchStructures}>
          <label className="search-box"><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search campus, building, or room" aria-label="Search campus structures" /></label>
          <button className="button button-primary" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
          {matches && <button type="button" className="button button-secondary" onClick={() => { setMatches(null); setSearchText('') }}>Clear</button>}
        </form>
        {error && <div className="inline-alert" role="alert">{error}</div>}
        {matches && <div className="explorer-results">
          <h2>Search results</h2>
          {!matches.campuses.length && !matches.buildings.length && !matches.rooms.length
            ? <p className="muted">No matching campus locations found.</p>
            : <>
              {matches.campuses.map((campus) => <button className="explorer-result" key={campus.id} onClick={() => openCampusFromSearch(campus.id)}><MapPin size={15} /><span><strong>{campus.name}</strong><small>Campus · {campus.campusCode}</small></span></button>)}
              {matches.buildings.map((building) => <button className="explorer-result" key={building.id} onClick={() => openCampusFromSearch(building.campusId)}><Building2 size={15} /><span><strong>{building.buildingName}</strong><small>{building.campusName} · Building {building.buildingCode}</small></span></button>)}
              {matches.rooms.map((room) => <button className="explorer-result" key={room.id} onClick={() => openCampusFromSearch(room.campusId)}><Building2 size={15} /><span><strong>{room.roomNumber}{room.roomName ? ` · ${room.roomName}` : ''}</strong><small>{room.campusName} · {room.buildingName} · Floor {room.floorNumber}</small></span></button>)}
            </>}
        </div>}
        <div className="explorer-tree">
          {loading ? <LoadingSkeleton rows={5} columns={2} /> : error && campuses.length === 0 ? <div className="table-error"><p>{error}</p></div> : campuses.length === 0 ? (
            <div className="empty-state"><span className="empty-icon"><MapPin size={20} /></span><strong>No campuses available</strong><p>Campus locations will appear here when they are added.</p></div>
          ) : campuses.map((campus) => {
            const structure = structures[campus.id]
            const isOpen = Boolean(expanded[campus.id])
            return <article className="tree-campus" key={campus.id}>
              <button className="tree-node campus-node" aria-expanded={isOpen} onClick={() => toggleCampus(campus.id)}>
                {isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                <MapPin size={17} />
                <span><strong>{campus.name}</strong><small>{campus.campusCode}{campus.city ? ` · ${campus.city}` : ''}</small></span>
                <i className={`status-pill status-${campus.status.toLowerCase()}`}>{campus.status}</i>
              </button>
              {isOpen && <div className="tree-children">
                {!structure ? <LoadingSkeleton rows={2} columns={2} /> : <>
                  {structure.description && <p className="tree-description">{structure.description}</p>}
                  {structure.buildings.length === 0 ? <p className="tree-empty">No buildings in this campus yet.</p> : structure.buildings.map((building) => {
                    const buildingOpen = Boolean(expanded[building.id])
                    return <section className="tree-building" key={building.id}>
                      <button className="tree-node building-node" aria-expanded={buildingOpen} onClick={() => toggleNode(building.id)}>
                        {buildingOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        <Building2 size={16} />
                        <span><strong>{building.buildingName}</strong><small>{building.buildingCode} · {building.buildingType.replaceAll('_', ' ')}</small></span>
                        <i className={`status-pill status-${building.status.toLowerCase()}`}>{building.status}</i>
                      </button>
                      {buildingOpen && <div className="tree-floors">
                        <div className="tree-detail"><strong>Address</strong><span>{building.address || 'Not specified'}</span><strong>Floors</strong><span>{building.totalFloors}</span></div>
                        {building.floors.length === 0 ? <p className="tree-empty">No floors recorded.</p> : building.floors.map((floor) => {
                          const floorOpen = Boolean(expanded[floor.id])
                          return <div className="tree-floor" key={floor.id}>
                            <button className="tree-node floor-node" aria-expanded={floorOpen} onClick={() => toggleNode(floor.id)}>
                              {floorOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                              <span><strong>{floor.floorName || (floor.floorNumber === 0 ? 'Ground floor' : `Floor ${floor.floorNumber}`)}</strong><small>Level {floor.floorNumber} · {floor.rooms.length} rooms</small></span>
                            </button>
                            {floorOpen && <div className="tree-rooms">
                              {floor.rooms.length === 0 ? <p className="tree-empty">No rooms on this floor.</p> : floor.rooms.map((room) => (
                                <article className="tree-room" key={room.id}>
                                  <div><strong>{room.roomNumber}{room.roomName ? ` · ${room.roomName}` : ''}</strong><small>{room.roomType.replaceAll('_', ' ')}{room.departmentName ? ` · ${room.departmentName}` : ''}</small></div>
                                  <div><span className={`status-pill status-${room.availabilityStatus.toLowerCase()}`}>{room.availabilityStatus}</span><small>{room.capacity ? `${room.capacity} seats` : 'Capacity not set'}{room.area ? ` · ${room.area} m²` : ''}</small></div>
                                </article>
                              ))}
                            </div>}
                          </div>
                        })}
                      </div>}
                    </section>
                  })}
                </>}
              </div>}
            </article>
          })}
        </div>
      </section>
    </>
  )
}
