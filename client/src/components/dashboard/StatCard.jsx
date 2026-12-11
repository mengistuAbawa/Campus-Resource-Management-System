export default function StatCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        {Icon && <span className={`stat-icon ${tone}`}><Icon size={18} /></span>}
      </div>
      <strong className="stat-value">{value}</strong>
      {note && <span className="stat-note">{note}</span>}
    </article>
  )
}
