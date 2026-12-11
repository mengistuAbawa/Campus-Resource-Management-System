export default function LoadingSkeleton({ rows = 4, columns = 4 }) {
  return (
    <div className="loading-skeleton" role="status" aria-label="Loading records">
      {Array.from({ length: rows }, (_, row) => (
        <div className="skeleton-row" key={row} style={{ gridTemplateColumns: `repeat(${columns}, minmax(60px, 1fr))` }}>
          {Array.from({ length: columns }, (_, column) => <span className="skeleton-line" key={column} />)}
        </div>
      ))}
    </div>
  )
}
