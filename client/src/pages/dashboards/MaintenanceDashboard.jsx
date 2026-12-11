import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock3, Package, Wrench } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import StatCard from '../../components/dashboard/StatCard'
import { api, getErrorMessage } from '../../services/api'

export default function MaintenanceDashboard({ section='overview' }) {
  const [statistics,setStatistics]=useState(null)
  const [rows,setRows]=useState([])
  const [resources,setResources]=useState([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const [priority,setPriority]=useState('')
  const [reload,setReload]=useState(0)
  const [draft,setDraft]=useState({resourceId:'',title:'',description:'',priority:'MEDIUM',dueAt:'',assignToMe:true})

  useEffect(()=>{
    let active=true
    setLoading(true);setError('')
    let request
    if(section==='overview')request=api.get('/maintenance/dashboard')
    else if(section==='notifications')request=api.get('/notifications')
    else if(section==='requests')request=api.get('/maintenance/requests',{params:{status:status||undefined}})
    else if(section==='history')request=api.get('/maintenance/history')
    else request=api.get('/maintenance/tasks',{params:{status:status||undefined,priority:priority||undefined,limit:100}})
    request.then(({data})=>{
      if(!active)return
      if(section==='overview')setStatistics(data.data.statistics)
      else if(section==='history')setRows(data.data.history)
      else if(section==='notifications')setRows(data.data.notifications)
      else if(section==='requests')setRows(data.data.requests)
      else setRows(data.data.tasks)
    }).catch(e=>{if(active)setError(getErrorMessage(e,'Maintenance information could not be loaded.'))})
      .finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[section,status,priority,reload])

  useEffect(()=>{
    if(!['overview','report','requests'].includes(section))return
    api.get('/resources',{params:{limit:100}})
      .then(({data})=>setResources(data.data.resources||[]))
      .catch(()=>{})
  },[section])

  async function updateTask(task,action,extra={}) {
    if(action==='COMPLETE'&&!extra.diagnosis)return toast.error('Diagnosis is required to complete the task.')
    try{
      await api.patch(`/maintenance/tasks/${task.id}`,{action,...extra})
      toast.success(action==='COMPLETE'?'Maintenance task completed.':'Maintenance task updated.')
      setReload(v=>v+1)
    }catch(e){toast.error(getErrorMessage(e,'Maintenance task could not be updated.'))}
  }

  async function createReport(event){
    event.preventDefault()
    try{
      await api.post('/maintenance/reports',{
        ...draft,
        dueAt:draft.dueAt||null,
      })
      toast.success('Maintenance report created.')
      setDraft({resourceId:'',title:'',description:'',priority:'MEDIUM',dueAt:'',assignToMe:true})
      setReload(v=>v+1)
    }catch(e){toast.error(getErrorMessage(e,'Maintenance report could not be created.'))}
  }

  const titles={
    overview:['MAINTENANCE WORKSPACE','Maintenance Overview','Manage campus repair activities.'],
    assigned:['ASSIGNED TASKS','My Assigned Tasks','View and operate tasks assigned to you.'],
    requests:['MAINTENANCE REQUESTS','Maintenance Requests','Review campus maintenance requests.'],
    report:['NEW REPORT','New Maintenance Report','Create a detailed maintenance report.'],
    progress:['IN PROGRESS','In Progress','Maintenance tasks currently being repaired.'],
    completed:['COMPLETED TASKS','Completed Tasks','Repair work completed and recorded.'],
    history:['REPAIR HISTORY','Resource Repair History','Previous repairs and maintenance costs.'],
    schedule:['MAINTENANCE SCHEDULE','Maintenance Schedule','Tasks ordered by due date.'],
    notifications:['NOTIFICATIONS','Maintenance Notifications','Assigned work, deadlines, and task updates.'],
  }
  const [eyebrow,title,description]=titles[section]||titles.overview

  if(section==='overview'&&loading)return <LoadingScreen label="Loading maintenance workspace"/>
  return<>
    <PageHeader eyebrow={eyebrow} title={title} description={description}/>
    {error&&<div className="inline-alert" role="alert">{error}</div>}
    {section==='overview'&&statistics&&<>
      <section className="stats-grid student-stats">
        <StatCard label="Assigned tasks" value={statistics.totalAssigned} icon={ClipboardCheck} tone="blue"/>
        <StatCard label="Pending" value={statistics.pendingTasks} icon={Clock3} tone="amber"/>
        <StatCard label="In progress" value={statistics.inProgressTasks} icon={Wrench} tone="violet"/>
        <StatCard label="Completed" value={statistics.completedTasks} icon={CheckCircle2} tone="green"/>
        <StatCard label="High priority" value={statistics.highPriorityTasks} icon={AlertTriangle} tone="red"/>
        <StatCard label="Overdue" value={statistics.overdueTasks} icon={Clock3} tone="red"/>
        <StatCard label="Awaiting repair" value={statistics.resourcesAwaitingRepair} icon={Package} tone="amber"/>
      </section>
    </>}
    {['assigned','progress','completed','schedule','requests'].includes(section)&&<>
      <section className="panel table-panel">
        <div className="table-toolbar">
          <select className="filter-select" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{['PENDING','ASSIGNED','IN_PROGRESS','COMPLETED','CANCELLED'].map(v=><option key={v}>{v}</option>)}</select>
          <select className="filter-select" value={priority} onChange={e=>setPriority(e.target.value)}><option value="">All priorities</option>{['LOW','MEDIUM','HIGH','URGENT'].map(v=><option key={v}>{v}</option>)}</select>
        </div>
        {loading?<LoadingScreen label="Loading tasks"/>:<div className="table-scroll"><table><thead><tr><th>Task</th><th>Resource</th><th>Issue</th><th>Priority</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(task=><tr key={task.id}><td><strong>{task.taskNumber}</strong></td><td>{task.resourceName||task.resourceName}<small className="resource-subtext">{task.assetTag}</small></td><td>{task.description}</td><td>{task.priority}</td><td>{task.buildingName||task.location||'—'}<small className="resource-subtext">{task.roomName}</small></td><td><span className={`status-pill ${task.isOverdue?'status-inactive':`status-${String(task.status).toLowerCase()}`}`}>{task.isOverdue?'OVERDUE':task.status}</span></td><td><div className="table-actions">{task.status==='PENDING'&&<button className="button button-secondary" onClick={()=>updateTask(task,'ACCEPT')}>Accept</button>}<button className="button button-secondary" onClick={()=>updateTask(task,'START')}>Start</button>{task.status==='IN_PROGRESS'&&<button className="button button-primary" onClick={()=>{const diagnosis=window.prompt('Diagnosis');if(!diagnosis)return;const repairActions=window.prompt('Repair actions');if(!repairActions)return;updateTask(task,'COMPLETE',{diagnosis,repairActions,finalCondition:'GOOD'})}}>Complete</button>}</div></td></tr>)}</tbody></table></div>}
        {!loading&&!rows.length&&<div className="empty-state table-empty"><strong>No maintenance tasks found</strong><p>Assigned work will appear here.</p></div>}
      </section>
    </>}
    {section==='report'&&<section className="panel department-form-panel"><div className="panel-heading"><div><h2>Maintenance report</h2><p>Record the affected resource and repair priority.</p></div></div><form className="department-form" onSubmit={createReport}>
      <label className="form-field"><span>Resource</span><select required value={draft.resourceId} onChange={e=>setDraft({...draft,resourceId:e.target.value})}><option value="">Select resource</option>{resources.map(r=><option key={r.id} value={r.id}>{r.name} - {r.assetTag||'No tag'}</option>)}</select></label>
      <label className="form-field"><span>Priority</span><select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value})}>{['LOW','MEDIUM','HIGH','URGENT'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="form-field department-form-wide"><span>Issue title</span><input required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label className="form-field department-form-wide"><span>Problem description</span><textarea required value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <label className="form-field"><span>Due date</span><input type="datetime-local" value={draft.dueAt} onChange={e=>setDraft({...draft,dueAt:e.target.value})}/></label>
      <label className="form-field"><span><input type="checkbox" checked={draft.assignToMe} onChange={e=>setDraft({...draft,assignToMe:e.target.checked})}/> Assign to me</span></label>
      <div className="dialog-actions department-form-wide"><button className="button button-primary">Create report</button></div>
    </form></section>}
    {section==='history'&&<section className="panel table-panel">{loading?<LoadingScreen label="Loading repair history"/>:<div className="table-scroll"><table><thead><tr><th>Task</th><th>Resource</th><th>Repair date</th><th>Technician</th><th>Diagnosis</th><th>Actions</th><th>Condition</th><th>Cost</th></tr></thead><tbody>{rows.map(h=><tr key={h.id}><td>{h.taskNumber||'—'}</td><td>{h.resourceName}<small className="resource-subtext">{h.assetTag}</small></td><td>{new Date(h.repairDate).toLocaleString()}</td><td>{h.technicianName||'—'}</td><td>{h.diagnosis}</td><td>{h.repairActions}</td><td>{h.finalCondition||'—'}</td><td>{h.repairCost??'—'}</td></tr>)}</tbody></table></div>}{!loading&&!rows.length&&<div className="empty-state table-empty"><strong>No repair history</strong><p>Completed repair records appear here.</p></div>}</section>}
    {section==='notifications'&&<section className="panel"><div className="department-notifications">{rows.map(n=><article key={n.id}><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.createdAt).toLocaleString()}</small></article>)}</div>{!rows.length&&<div className="empty-state table-empty"><strong>No notifications</strong><p>Maintenance updates will appear here.</p></div>}</section>}
  </>
}
