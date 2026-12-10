import { useId, type SelectHTMLAttributes } from 'react'
import type { SelectOption } from '../../../types/common'

export interface SelectProps<T extends string = string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> {
  label?: string
  value: T
  onChange: (value: T) => void
  options: SelectOption<T>[]
}

export function Select<T extends string = string>({
  label,
  value,
  onChange,
  options,
  className = '',
  id,
  ...rest
}: SelectProps<T>) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={`h-10 w-full rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-violet)] cursor-pointer ${className}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}
