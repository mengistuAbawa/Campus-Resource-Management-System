import { useEffect,useState } from 'react'
import { AlertTriangle,Bell,CalendarDays,CheckCircle2,LogIn,LogOut,ShieldCheck } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import StatCard from '../../components/dashboard/StatCard'
import { api,getErrorMessage } from '../../services/api'

export default function SecurityDashboard({section='overview'}){
 const [statistics,setStatistics]=useState(null)
 const [rows,setRows]=useState([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [search,setSearch]=useState('')
 const [status,setStatus]=useState('')
 const [reload,setReload]=useState(0)
 const [draft,setDraft]=useState({roomId:'',incidentType:'unauthorized_access',location:'',incidentAt:'',description:'',evidencePath:''})
 const [rooms,setRooms]=useState([])

 useEffect(()=>{
  let active=true;setLoading(true);setError('')
  let request
  if(section==='overview')request=api.get('/security/dashboard')
  else if(section==='notifications')request=api.get('/notifications')
  else if(section==='logs')request=api.get('/security/access-logs',{params:{search:search||undefined}})
  else if(section==='incidents')request=api.get('/security/incidents',{params:{status:status||undefined}})
  else request=api.get('/security/reservations',{params:{status:status||'APPROVED',search:search||undefined,today:section==='today'?true:undefined,limit:100}})
  request.then(({data})=>{
   if(!active)return
   if(section==='overview')setStatistics(data.data.statistics)
   else if(section==='notifications')setRows(data.data.notifications)
   else if(section==='logs')setRows(data.data.logs)
   else if(section==='incidents')setRows(data.data.incidents)
   else setRows(data.data.bookings)
  }).catch(e=>{if(active)setError(getErrorMessage(e,'Security information could not be loaded.'))})
  .finally(()=>{if(active)setLoading(false)})
  return()=>{active=false}
 },[section,search,status,reload])

 useEffect(()=>{
  if(section!== 'incidents')return
  api.get('/rooms',{params:{limit:100}})
   .then(({data})=>setRooms(data.data.rooms||[]))
   .catch(()=>{})
 },[section])

 async function check(id,action){
  try{await api.post(`/security/reservations/${id}/${action}`);toast.success(action==='check-in'?'Check-in recorded.':'Check-out recorded.');setReload(v=>v+1)}
  catch(e){toast.error(getErrorMessage(e,'Reservation verification could not be recorded.'))}
 }
 async function submitIncident(event){
  event.preventDefault()
  try{
   await api.post('/security/incidents',{...draft,roomId:draft.roomId||null,incidentAt:draft.incidentAt||null,evidencePath:draft.evidencePath||null})
   toast.success('Security incident submitted.')
   setDraft({roomId:'',incidentType:'unauthorized_access',location:'',incidentAt:'',description:'',evidencePath:''})
   setReload(v=>v+1)
  }catch(e){toast.error(getErrorMessage(e,'Incident could not be reported.'))}
 }

 const titles={
  overview:['SECURITY WORKSPACE','Security Overview','Campus reservation verification and facility access.'],
  today:['TODAY','Today’s Reservations','Approved bookings scheduled for today.'],
  verification:['RESERVATION VERIFICATION','Reservation Verification','Verify approved reservations and record facility access.'],
  rooms:['ROOM ACCESS','Room Access Overview','Approved and scheduled facility reservations.'],
  logs:['ACCESS LOGS','Facility Access Logs','Check-in and check-out records.'],
  checkin:['CHECK-IN','Check-In Management','Record valid approved reservation check-ins.'],
  checkout:['CHECK-OUT','Check-Out Management','Complete checked-in reservation visits.'],
  incidents:['INCIDENT REPORTS','Incident Reports','Report and review facility security incidents.'],
  notifications:['SECURITY NOTIFICATIONS','Security Notifications','Reservation changes, alerts, incidents, and announcements.'],
 }
 const [eyebrow,title,description]=titles[section]||titles.overview
 if(section==='overview'&&loading)return <LoadingScreen label="Loading security workspace"/>
 return<>
  <PageHeader eyebrow={eyebrow} title={title} description={description}/>
  {error&&<div className="inline-alert" role="alert">{error}</div>}
  {section==='overview'&&statistics&&<section className="stats-grid student-stats">
   <StatCard label="Today's reservations" value={statistics.todaysReservations} icon={CalendarDays} tone="blue"/>
   <StatCard label="Upcoming reservations" value={statistics.upcomingReservations} icon={CalendarDays} tone="violet"/>
   <StatCard label="Awaiting verification" value={statistics.awaitingVerification} icon={ShieldCheck} tone="amber"/>
   <StatCard label="Verified check-ins" value={statistics.verifiedCheckIns} icon={LogIn} tone="green"/>
   <StatCard label="Completed check-outs" value={statistics.completedCheckOuts} icon={LogOut} tone="blue"/>
   <StatCard label="Reported incidents" value={statistics.reportedIncidents} icon={AlertTriangle} tone="red"/>
   <StatCard label="Facility access alerts" value={statistics.activeFacilityAlerts} icon={Bell} tone="amber"/>
  </section>}
  {['today','verification','rooms','checkin','checkout','logs','incidents'].includes(section)&&<section className="panel table-panel">
   {['today','verification','rooms','checkin','checkout','logs'].includes(section)&&<div className="table-toolbar"><input className="search-box" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search reservation or user"/></div>}
   {section==='incidents'&&<div className="table-toolbar"><select className="filter-select" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{['SUBMITTED','INVESTIGATING','RESOLVED','CLOSED'].map(v=><option key={v}>{v}</option>)}</select></div>}
   {loading?<LoadingScreen label="Loading security records"/>:section==='logs'?<div className="table-scroll"><table><thead><tr><th>Reference</th><th>Authorized user</th><th>Facility</th><th>Officer</th><th>Result</th><th>Check-in</th><th>Check-out</th></tr></thead><tbody>{rows.map(l=><tr key={l.id}><td>{l.bookingId}</td><td>{l.authorizedUserName}</td><td>{l.facilityName}</td><td>{l.officerName}</td><td>{l.verificationResult}</td><td>{l.checkInAt?new Date(l.checkInAt).toLocaleString():'—'}</td><td>{l.checkOutAt?new Date(l.checkOutAt).toLocaleString():'—'}</td></tr>)}</tbody></table></div>:section==='incidents'?<div className="table-scroll"><table><thead><tr><th>Type</th><th>Location</th><th>Date</th><th>Description</th><th>Status</th></tr></thead><tbody>{rows.map(i=><tr key={i.id}><td>{i.incidentType}</td><td>{i.location||i.roomName}</td><td>{new Date(i.incidentAt).toLocaleString()}</td><td>{i.description}</td><td>{i.status}</td></tr>)}</tbody></table></div>:<div className="table-scroll"><table><thead><tr><th>Reference</th><th>Authorized user</th><th>Facility</th><th>Time</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(b=><tr key={b.id}><td>{b.id}</td><td>{b.authorizedUserName}</td><td>{b.roomName||b.resourceName||b.buildingName||'—'}</td><td>{new Date(b.startAt).toLocaleString()}<small className="resource-subtext">to {new Date(b.endAt).toLocaleString()}</small></td><td>{b.status}</td><td><div className="table-actions">{section==='checkin'&&!b.checkedIn&&<button className="button button-primary" onClick={()=>check(b.id,'check-in')}><LogIn size={14}/> Check in</button>}{section==='checkout'&&b.checkedIn&&!b.checkedOut&&<button className="button button-secondary" onClick={()=>check(b.id,'check-out')}><LogOut size={14}/> Check out</button>}{['today','verification','rooms'].includes(section)&&!b.checkedIn&&<button className="button button-primary" onClick={()=>check(b.id,'check-in')}>Verify</button>}</div></td></tr>)}</tbody></table></div>}
   {!loading&&!rows.length&&<div className="empty-state table-empty"><strong>No records found</strong><p>There are no matching security records.</p></div>}
  </section>}
  {section==='incidents'&&<section className="panel department-form-panel"><div className="panel-heading"><div><h2>Report a facility incident</h2><p>Submit a campus security report.</p></div></div><form className="department-form" onSubmit={submitIncident}>
   <label className="form-field"><span>Incident type</span><select value={draft.incidentType} onChange={e=>setDraft({...draft,incidentType:e.target.value})}><option value="unauthorized_access">Unauthorized access</option><option value="damage">Damage</option><option value="suspicious_activity">Suspicious activity</option><option value="facility_issue">Facility issue</option></select></label>
   <label className="form-field"><span>Room</span><select value={draft.roomId} onChange={e=>setDraft({...draft,roomId:e.target.value})}><option value="">No specific room</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.roomName||r.roomNumber}</option>)}</select></label>
   <label className="form-field"><span>Location</span><input required value={draft.location} onChange={e=>setDraft({...draft,location:e.target.value})}/></label>
   <label className="form-field"><span>Incident date and time</span><input type="datetime-local" value={draft.incidentAt} onChange={e=>setDraft({...draft,incidentAt:e.target.value})}/></label>
   <label className="form-field department-form-wide"><span>Description</span><textarea required value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
   <label className="form-field department-form-wide"><span>Evidence path or URL</span><input value={draft.evidencePath} onChange={e=>setDraft({...draft,evidencePath:e.target.value})}/></label>
   <div className="dialog-actions department-form-wide"><button className="button button-primary">Submit incident</button></div>
  </form></section>}
  {section==='notifications'&&<section className="panel"><div className="department-notifications">{rows.map(n=><article key={n.id}><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.createdAt).toLocaleString()}</small></article>)}</div>{!rows.length&&<div className="empty-state table-empty"><strong>No notifications</strong><p>Security updates will appear here.</p></div>}</section>}
 </>
}
