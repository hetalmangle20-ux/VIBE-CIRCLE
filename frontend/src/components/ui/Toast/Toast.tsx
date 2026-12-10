import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useUI, type ToastVariant } from '../../../context/UIContext'

const ICON_MAP: Record<ToastVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  error: AlertCircle,
}

const COLOR_MAP: Record<ToastVariant, string> = {
  info: 'text-[var(--accent-blue)]',
  success: 'text-[var(--color-success)]',
  warning: 'text-[var(--color-warning)]',
  error: 'text-[var(--color-danger)]',
}

export function ToastContainer() {
  const { toasts, dismissToast } = useUI()

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 md:bottom-6 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => {
        const Icon = ICON_MAP[toast.variant]
        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-3 shadow-[var(--shadow-dropdown)] animate-slide-up"
          >
            <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${COLOR_MAP[toast.variant]}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
