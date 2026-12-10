export interface DividerProps {
  label?: string
  className?: string
}

export function Divider({ label, className = '' }: DividerProps) {
  if (!label) {
    return <hr className={`border-0 border-t border-[var(--border-default)] ${className}`} />
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-[var(--border-default)]" />
      <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </span>
      <span className="h-px flex-1 bg-[var(--border-default)]" />
    </div>
  )
}
