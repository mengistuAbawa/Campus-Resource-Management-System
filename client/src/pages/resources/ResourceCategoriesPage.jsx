import { useEffect, useState } from 'react'
import { FolderTree, Plus, Search } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

const emptyForm = { name: '', code: '', description: '', parentId: '', isActive: true }

export default function ResourceCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/resource-categories', { params: { limit: 100, search: search || undefined } })
      .then(({ data }) => { if (active) setCategories(data.data.categories) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Resource categories could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [search, reloadKey])

  function openForm(category = null) {
    setEditing(category)
    setDraft(category ? {
      name: category.name,
      code: category.code,
      description: category.description || '',
      parentId: category.parentId || '',
      isActive: category.isActive,
    } : emptyForm)
  }

  async function saveCategory(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = { ...draft, parentId: draft.parentId || null }
      if (editing) await api.put(`/resource-categories/${editing.id}`, payload)
      else await api.post('/resource-categories', payload)
      toast.success(editing ? 'Category updated.' : 'Category created.')
      setEditing(null)
      setReloadKey((current) => current + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Category could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Delete ${category.name}? Unused categories can be safely removed.`)) return
    try {
      await api.delete(`/resource-categories/${category.id}`)
      setCategories((current) => current.filter((item) => item.id !== category.id))
      toast.success('Category deleted.')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Category could not be deleted.'))
    }
  }

  return (
    <>
      <PageHeader eyebrow="RESOURCE SETUP" title="Resource categories" description="Create, organize, activate, and safely remove resource categories." action={<button className="button button-primary" onClick={() => openForm()}><Plus size={16} /> Add category</button>} />
      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="table-title"><span className="table-title-icon"><FolderTree size={18} /></span><div><h2>Category directory</h2><p>{categories.length} categories</p></div></div>
          <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories" /></label>
        </div>
        {loading ? <LoadingSkeleton rows={5} columns={4} /> : error ? (
          <div className="table-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => setReloadKey((current) => current + 1)}>Try again</button></div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Category</th><th>Code</th><th>Description</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{categories.map((category) => (
              <tr key={category.id}>
                <td><strong>{category.name}</strong></td><td>{category.code}</td><td>{category.description || '—'}</td>
                <td><span className={`status-pill ${category.isActive ? 'status-active' : 'status-inactive'}`}>{category.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
                <td><div className="table-actions"><button className="button button-secondary" onClick={() => openForm(category)}>Edit</button><button className="button button-reject" onClick={() => removeCategory(category)}>Delete</button></div></td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>
      {editing !== null && (
        <div className="modal-backdrop"><section className="dialog-card resource-dialog" role="dialog" aria-modal="true">
          <h2>{editing ? 'Edit category' : 'Add category'}</h2>
          <form className="resource-form" onSubmit={saveCategory}>
            <label className="form-field"><span>Category name</span><input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
            <label className="form-field"><span>Category code</span><input required value={draft.code} onChange={(event) => setDraft({ ...draft, code: event.target.value })} /></label>
            <label className="form-field"><span>Parent category</span><select value={draft.parentId} onChange={(event) => setDraft({ ...draft, parentId: event.target.value })}><option value="">No parent</option>{categories.filter((item) => item.id !== editing?.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="form-field"><span>Description</span><textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
            <label className="form-field"><span>Status</span><select value={String(draft.isActive)} onChange={(event) => setDraft({ ...draft, isActive: event.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></label>
            <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</button></div>
          </form>
        </section></div>
      )}
    </>
  )
}
