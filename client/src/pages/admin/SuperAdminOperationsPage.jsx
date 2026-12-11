import { useEffect, useState } from 'react'
import { CalendarDays, Wrench } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import LoadingScreen from '../../components/common/LoadingScreen'
import StatCard from '../../components/dashboard/StatCard'
import { api, getErrorMessage } from '../../services/api'

export default function SuperAdminOperationsPage({ mode }) {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/dashboard/super-admin-overview')
      .then(({ data }) => { if (active) setOverview(data.data.overview) })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError, 'Operational overview could not be loaded.')) })
    return () => { active = false }
  }, [])

  const isBooking = mode === 'booking'
  return (
    <>
      <PageHeader eyebrow="SYSTEM OPERATIONS" title={isBooking ? 'Booking overview' : 'Maintenance overview'} description={isBooking ? 'System-wide booking status overview.' : 'System-wide maintenance request overview.'} />
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {!overview && !error ? <LoadingScreen label="Loading operations" /> : overview && (
        <section className="stats-grid">
          <StatCard
            label={isBooking ? 'Active or pending bookings' : 'Pending maintenance requests'}
            value={isBooking ? overview.activeBookings : overview.pendingMaintenance}
            note="Live database count"
            icon={isBooking ? CalendarDays : Wrench}
            tone="amber"
          />
          <StatCard label="Total resources" value={overview.totalResources} note="Resource records" icon={Wrench} tone="blue" />
        </section>
      )}
    </>
  )
}
