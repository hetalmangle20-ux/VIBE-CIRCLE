import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { storage } from '../services/storage/localStorage'
import type { ThemePreset } from '../types/common'
import { STORAGE_KEYS } from '../utils/constants'

interface ThemeContextValue {
  theme: ThemePreset
  setTheme: (preset: ThemePreset) => void
  reducedMotion: boolean
  setReducedMotion: (enabled: boolean) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreset>(() =>
    storage.get<ThemePreset>(STORAGE_KEYS.THEME, 'obsidian'),
  )
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'obsidian') {
      root.removeAttribute('data-theme')
    } else {
      root.setAttribute('data-theme', theme)
    }
    storage.set(STORAGE_KEYS.THEME, theme)
  }, [theme])

  const setTheme = useCallback((preset: ThemePreset) => {
    setThemeState(preset)
  }, [])

  const value = useMemo(
    () => ({ theme, setTheme, reducedMotion, setReducedMotion }),
    [theme, setTheme, reducedMotion],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return ctx
}
