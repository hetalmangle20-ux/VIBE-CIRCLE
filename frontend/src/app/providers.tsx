import type { ReactNode } from 'react'
import { ToastContainer } from '../components/ui/Toast'
import { AuthProvider } from '../context/AuthContext'
import { ThemeProvider } from '../context/ThemeContext'
import { UIProvider } from '../context/UIContext'

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <UIProvider>
          {children}
          <ToastContainer />
        </UIProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
