import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  helperText?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, helperText, className = '', id, rows = 3, ...rest },
  ref,
) {
  const generatedId = useId()
  const textareaId = id ?? generatedId

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        className={[
          'w-full rounded-xl bg-[var(--bg-elevated)] border px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors resize-y',
          'focus:outline-none focus:border-[var(--accent-violet)]',
          error ? 'border-[var(--color-danger)]' : 'border-[var(--border-default)]',
          className,
        ].join(' ')}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
      {!error && helperText && <p className="text-xs text-[var(--text-muted)]">{helperText}</p>}
    </div>
  )
})
