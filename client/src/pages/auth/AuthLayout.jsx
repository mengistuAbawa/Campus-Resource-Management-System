import { Link } from 'react-router-dom'
import { Building2, ShieldCheck } from 'lucide-react'

export default function AuthLayout({ eyebrow, title, description, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-intro">
        <Link className="brand auth-brand" to="/login">
          <span className="brand-mark"><Building2 size={20} /></span>
          <span><strong>Campus</strong><small>Resource Management</small></span>
        </Link>
        <div className="auth-intro-copy">
          <span className="eyebrow"><span className="eyebrow-line" /> RESOURCE MANAGEMENT PLATFORM</span>
          <h1>One campus.<br /><span>Every resource.</span></h1>
          <p>A connected workspace for the people and places that make your campus work.</p>
        </div>
        <div className="auth-intro-bottom"><ShieldCheck size={17} /> Secure access for your campus community</div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-heading">
            <p className="auth-eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
        <p className="auth-legal">Campus Resource Management System <span>·</span> Secure institutional access</p>
      </section>
    </main>
  )
}
