import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

export type ToastVariant = 'info' | 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  title: string
  description?: string
  variant: ToastVariant
}

interface UIContextValue {
  toasts: ToastItem[]
  showToast: (title: string, options?: { description?: string; variant?: ToastVariant }) => void
  dismissToast: (id: string) => void
  isMobileDrawerOpen: boolean
  setMobileDrawerOpen: (open: boolean) => void
}

const UIContext = createContext<UIContextValue | null>(null)

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [isMobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (title: string, options?: { description?: string; variant?: ToastVariant }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const toast: ToastItem = {
        id,
        title,
        description: options?.description,
        variant: options?.variant ?? 'info',
      }
      setToasts((prev) => [...prev.slice(-3), toast])
      window.setTimeout(() => {
        dismissToast(id)
      }, 3600)
    },
    [dismissToast],
  )

  const value = useMemo(
    () => ({
      toasts,
      showToast,
      dismissToast,
      isMobileDrawerOpen,
      setMobileDrawerOpen,
    }),
    [toasts, showToast, dismissToast, isMobileDrawerOpen],
  )

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI(): UIContextValue {
  const ctx = useContext(UIContext)
  if (!ctx) {
    throw new Error('useUI must be used inside UIProvider')
  }
  return ctx
}
