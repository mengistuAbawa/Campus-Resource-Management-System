import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import LoadingSkeleton from '../../components/common/LoadingSkeleton'
import { api, getErrorMessage } from '../../services/api'

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [selected, setSelected] = useState(null)
  const [selectedCodes, setSelectedCodes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/roles')
      .then(({ data }) => {
        if (!active) return
        setRoles(data.data.roles)
        setPermissions(data.data.permissions)
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Roles and permissions could not be loaded.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function selectRole(role) {
    setSelected(role)
    setSelectedCodes(role.permissionCodes)
  }

  async function savePermissions() {
    if (!selected || selected.code === 'super_admin') return
    setSaving(true)
    try {
      const { data } = await api.put(`/roles/${selected.code}/permissions`, { permissionCodes: selectedCodes })
      setRoles((current) => current.map((role) => role.code === selected.code ? { ...role, permissionCodes: data.data.role.permissionCodes } : role))
      setSelected((current) => current ? { ...current, permissionCodes: data.data.role.permissionCodes } : current)
      toast.success('Role permissions updated.')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Role permissions could not be updated.'))
    } finally {
      setSaving(false)
    }
  }

  function togglePermission(code) {
    if (selected?.code === 'super_admin') return
    setSelectedCodes((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code])
  }

  return (
    <>
      <PageHeader eyebrow="ACCESS CONTROL" title="Roles and permissions" description="Review role assignments and manage permitted privileges." />
      {loading ? <LoadingSkeleton rows={6} columns={3} /> : error ? (
        <div className="table-error" role="alert"><p>{error}</p></div>
      ) : (
        <section className="profile-layout">
          <article className="panel table-panel">
            <div className="table-toolbar"><div className="table-title"><span className="table-title-icon"><ShieldCheck size={18} /></span><div><h2>Roles</h2><p>{roles.length} system roles</p></div></div></div>
            <div className="quick-links">{roles.map((role) => (
              <button className="resource-role-button" key={role.code} onClick={() => selectRole(role)}>
                <strong>{role.name}</strong><small>{role.code.replaceAll('_', ' ')}</small>
              </button>
            ))}</div>
          </article>
          <article className="panel table-panel">
            <div className="table-toolbar"><div><h2>{selected ? selected.name : 'Select a role'}</h2><p>{selected ? `${selected.permissionCodes.length} assigned permissions` : 'Choose a role to review its permissions'}</p></div></div>
            {selected ? (
              <div className="permission-grid">
                {permissions.map((permission) => (
                  <label className="permission-option" key={permission.code}>
                    <input type="checkbox" checked={selectedCodes.includes(permission.code)} disabled={selected.code === 'super_admin'} onChange={() => togglePermission(permission.code)} />
                    <span><strong>{permission.name}</strong><small>{permission.code}</small></span>
                  </label>
                ))}
              </div>
            ) : <div className="empty-state table-empty"><strong>No role selected</strong><p>Select a role to view its permissions.</p></div>}
            {selected && selected.code !== 'super_admin' && <div className="dialog-actions" style={{ padding: '16px' }}><button className="button button-primary" disabled={saving} onClick={savePermissions}>{saving ? 'Saving…' : 'Save permissions'}</button></div>}
            {selected?.code === 'super_admin' && <div className="inline-alert">Super Admin permissions are protected and cannot be modified.</div>}
          </article>
        </section>
      )}
    </>
  )
}
