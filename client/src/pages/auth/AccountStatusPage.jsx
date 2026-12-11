import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Clock3, ShieldAlert } from 'lucide-react'
import AuthLayout from './AuthLayout'

export default function AccountStatusPage({ pending = false }) {
  const location = useLocation()
  const suspended = location.state?.code === 'ACCOUNT_SUSPENDED'
  const title = pending
    ? 'Your request is in review'
    : suspended ? 'Account access paused' : 'Application update'
  const message = pending
    ? 'Your registration has been received. An authorized campus administrator will review your request.'
    : location.state?.message || (suspended
      ? 'Your account is currently suspended. Contact your campus administrator for assistance.'
      : 'Your account application was not approved. Contact your campus administrator for more information.')

  return (
    <AuthLayout eyebrow="ACCOUNT STATUS" title={title} description={message}>
      <div className="status-card">
        <span className={`status-illustration ${pending ? 'status-waiting' : 'status-warning'}`}>
          {pending ? <Clock3 size={24} /> : <ShieldAlert size={24} />}
        </span>
        <div><strong>{pending ? 'Approval required' : 'Administrator assistance'}</strong><p>{pending ? 'You can sign in once your account is approved.' : 'Your account status is managed by your institution.'}</p></div>
      </div>
      <Link to="/login" className="back-link"><ArrowLeft size={15} /> Return to sign in</Link>
    </AuthLayout>
  )
}
