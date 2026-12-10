export interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  disabled?: boolean
}

export function Checkbox({ checked, onChange, label, disabled = false }: CheckboxProps) {
  return (
    <label
      className={`inline-flex items-center gap-2.5 text-sm text-[var(--text-secondary)] ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-[var(--border-default)] bg-[var(--bg-elevated)] accent-[var(--accent-violet)] cursor-pointer"
      />
      {label && <span>{label}</span>}
    </label>
  )
}
