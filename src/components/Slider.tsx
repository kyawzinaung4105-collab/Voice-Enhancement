interface Props {
  label: string
  hint?: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => void
}

export default function Slider({ label, hint, value, min, max, step, format, onChange }: Props) {
  return (
    <div className="setting-control">
      <div className="setting-label-row">
        <label className="setting-label">{label}</label>
        <span className="setting-value">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(parseFloat(event.target.value))}
        className="range-slider"
      />
      {hint && <p className="setting-hint">{hint}</p>}
    </div>
  )
}
