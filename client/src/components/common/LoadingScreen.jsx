export default function LoadingScreen({ label = 'Loading' }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <span className="loading-spinner" />
      <span>{label}</span>
    </div>
  )
}
