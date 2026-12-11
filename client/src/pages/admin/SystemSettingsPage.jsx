import { Settings } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'

export default function SystemSettingsPage() {
  return (
    <>
      <PageHeader eyebrow="SYSTEM" title="System settings" description="Administrative configuration and operational guidance." />
      <section className="panel table-panel">
        <div className="table-toolbar"><div className="table-title"><span className="table-title-icon"><Settings size={18} /></span><div><h2>Protected system configuration</h2><p>Environment values are managed outside the browser</p></div></div></div>
        <div className="empty-state table-empty"><strong>Configuration managed by deployment</strong><p>Database, authentication secrets, CORS origins, and email providers are configured through the server environment.</p></div>
      </section>
    </>
  )
}
