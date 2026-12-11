export default function FormField({ label, error, id, ...inputProps }) {
  return (
    <label className="form-field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...inputProps} />
      {error && <small id={`${id}-error`} className="field-error">{error}</small>}
    </label>
  )
}
