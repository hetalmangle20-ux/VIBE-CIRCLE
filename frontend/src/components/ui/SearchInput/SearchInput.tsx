import { Search, X } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string
  onChange: (value: string) => void
  onClear?: () => void
  onSubmitSearch?: () => void
}

export function SearchInput({
  value,
  onChange,
  onClear,
  onSubmitSearch,
  placeholder = 'Search creators, posts, #tags...',
  className = '',
  ...rest
}: SearchInputProps) {
  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmitSearch) {
            onSubmitSearch()
          }
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] pl-10 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-violet)] transition-colors"
        {...rest}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('')
            onClear?.()
          }}
          aria-label="Clear search"
          className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
