import { ResponsiveContainer } from 'recharts'

export default function ChartCard({ title, description, children, empty = false, height = 250 }) {
  return (
    <article className="panel chart-panel">
      <div className="panel-heading">
        <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      </div>
      {empty
        ? <p className="chart-empty">No data is available yet.</p>
        : <ResponsiveContainer width="100%" height={height}>{children}</ResponsiveContainer>}
    </article>
  )
}
