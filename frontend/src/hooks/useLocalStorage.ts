import { useCallback, useState } from 'react'
import { storage } from '../services/storage/localStorage'

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => storage.get<T>(key, initialValue))

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const nextValue = value instanceof Function ? value(prev) : value
        storage.set<T>(key, nextValue)
        return nextValue
      })
    },
    [key],
  )

  return [storedValue, setValue] as const
}
