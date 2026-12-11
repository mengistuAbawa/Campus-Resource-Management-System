import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Boxes } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'
import { useSearchParams } from 'react-router-dom'

export default function InventoryPage({ lowOnly = false }) {
  const [searchParams] = useSearchParams()
  const [inventory, setInventory] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState(null)
  const [draft, setDraft] = useState({ resourceId: '', quantity: 1, reason: '', notes: '' })
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [minimumEditing, setMinimumEditing] = useState(null)
  const [minimumLevel, setMinimumLevel] = useState(0)

  useEffect(() => {
    const action = searchParams.get('action')
    if (action === 'stock-in') setMode('in')
    if (action === 'stock-out') setMode('out')
  }, [searchParams])

  useEffect(() => {
    let active = true
    Promise.all([
      lowOnly ? api.get('/inventory/low-stock') : api.get('/inventory'),
      api.get('/inventory/transactions', { params: { limit: 100 } }),
    ]).then(([inventoryResponse, transactionsResponse]) => {
      if (active) {
        setInventory(lowOnly ? (inventoryResponse.data.data.lowStock || inventoryResponse.data.data.alerts || []) : inventoryResponse.data.data.inventory)
        setTransactions(transactionsResponse.data.data.transactions)
      }
    }).catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Inventory could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reloadKey])

  async function submitTransaction(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await api.post(`/inventory/${mode === 'in' ? 'stock-in' : 'stock-out'}`, {
        resourceId: draft.resourceId,
        quantity: Number(draft.quantity),
        reason: draft.reason,
        notes: draft.notes,
      })
      toast.success(mode === 'in' ? 'Stock added.' : 'Stock removed.')
      setMode(null)
      setDraft({ resourceId: '', quantity: 1, reason: '', notes: '' })
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Inventory transaction could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function saveMinimumStock(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await api.put(`/inventory/${minimumEditing.resourceId}/minimum`, {
        minimumStockLevel: Number(minimumLevel),
      })
      toast.success('Minimum stock level updated.')
      setMinimumEditing(null)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Minimum stock level could not be updated.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="INVENTORY" title={lowOnly ? 'Low stock alerts' : 'Inventory management'} description={lowOnly ? 'Consumables at or below their configured minimum stock level.' : 'Track consumable stock and review transactional stock history.'} action={!lowOnly ? <div className="resource-actions"><button className="button button-primary" onClick={() => setMode('in')}><ArrowDownToLine size={16} /> Stock in</button><button className="button button-secondary" onClick={() => setMode('out')}><ArrowUpFromLine size={16} /> Stock out</button></div> : null} />
      {loading ? <LoadingSkeleton rows={5} columns={5} /> : error ? (
        <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
      ) : (
        <>
          <section className="panel table-panel">
            <div className="table-toolbar"><div className="table-title"><span className="table-title-icon"><Boxes size={18} /></span><div><h2>Consumable stock</h2><p>{inventory.length} inventory records</p></div></div></div>
            <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Category</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Minimum</th><th>Alert</th><th>Unit</th><th>Action</th></tr></thead>
              <tbody>{inventory.map((item) => <tr key={item.resourceId}><td><strong>{item.resourceName}</strong><small className="resource-subtext">{item.assetTag || 'Consumable'}</small></td><td>{item.categoryName}</td><td>{item.quantityOnHand}</td><td>{item.quantityReserved}</td><td>{item.quantityAvailable}</td><td>{item.minimumStockLevel ?? 0}</td><td>{item.isLowStock ? <span className="status-pill status-inactive">Low stock</span> : '—'}</td><td>{item.unit || 'units'}</td><td><button className="button button-secondary" onClick={() => { setMinimumEditing(item); setMinimumLevel(item.minimumStockLevel ?? 0) }}>Set minimum</button></td></tr>)}</tbody></table></div>
          </section>
          <section className="panel table-panel resource-transaction-panel">
            <div className="table-toolbar"><div className="table-title"><div><h2>Recent transactions</h2><p>Stock movements recorded by users</p></div></div></div>
            <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Type</th><th>Quantity</th><th>Reason</th><th>Recorded</th></tr></thead>
              <tbody>{transactions.map((item) => <tr key={item.id}><td>{item.resourceName}</td><td><span className={`status-pill ${item.transactionType === 'STOCK_IN' ? 'status-active' : 'status-inactive'}`}>{item.transactionType.replaceAll('_', ' ')}</span></td><td>{item.quantity}</td><td>{item.reason}</td><td>{new Date(item.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div>
          </section>
        </>
      )}
      {mode && <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
        <h2>{mode === 'in' ? 'Stock in' : 'Stock out'}</h2>
        <form className="resource-form" onSubmit={submitTransaction}>
          <label className="form-field resource-wide"><span>Consumable resource</span><select required value={draft.resourceId} onChange={(event) => setDraft({ ...draft, resourceId: event.target.value })}><option value="">Select resource</option>{inventory.map((item) => <option key={item.resourceId} value={item.resourceId}>{item.resourceName} — {item.quantityAvailable} available</option>)}</select></label>
          <label className="form-field"><span>Quantity</span><input type="number" min="1" required value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} /></label>
          <label className="form-field"><span>Reason</span><input required value={draft.reason} onChange={(event) => setDraft({ ...draft, reason: event.target.value })} /></label>
          <label className="form-field resource-wide"><span>Notes</span><textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
          <div className="dialog-actions resource-wide"><button type="button" className="button button-secondary" onClick={() => setMode(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : mode === 'in' ? 'Add stock' : 'Remove stock'}</button></div>
        </form>
      </section></div>}

      {minimumEditing && <div className="modal-backdrop"><section className="dialog-card" role="dialog" aria-modal="true">
        <h2>Set minimum stock</h2>
        <p>{minimumEditing.resourceName}</p>
        <form onSubmit={saveMinimumStock}>
          <label className="form-field"><span>Minimum stock level</span><input type="number" min="0" required value={minimumLevel} onChange={(event) => setMinimumLevel(event.target.value)} /></label>
          <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={() => setMinimumEditing(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save minimum'}</button></div>
        </form>
      </section></div>}
    </>
  )
}
