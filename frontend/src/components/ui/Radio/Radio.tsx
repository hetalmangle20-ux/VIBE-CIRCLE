export interface RadioProps {
  name: string
  value: string
  checked: boolean
  onChange: (value: string) => void
  label: string
}

export function Radio({ name, value, checked, onChange, label }: RadioProps) {
  return (
    <label className="inline-flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="h-4 w-4 accent-[var(--accent-violet)] cursor-pointer"
      />
      <span>{label}</span>
    </label>
  )
}
