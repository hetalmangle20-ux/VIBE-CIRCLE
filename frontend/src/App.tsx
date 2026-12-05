import { useEffect, useState } from 'react'
import './App.css'

interface HealthResponse {
  status: string
  service: string
}

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/health/')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        return res.json() as Promise<HealthResponse>
      })
      .then((data) => setHealth(data))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to reach backend')
      })
  }, [])

  return (
    <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1>VIBE CIRCLE</h1>
      <p>React + Vite + TypeScript frontend &amp; Django REST Framework backend.</p>
      <section style={{ marginTop: '1.5rem' }}>
        <h2>Backend Status</h2>
        {health && (
          <p>
            Connected: <strong>{health.service}</strong> ({health.status})
          </p>
        )}
        {error && (
          <p>
            Backend unreachable ({error}). Start Django with{' '}
            <code>.\venv\Scripts\python.exe manage.py runserver</code>.
          </p>
        )}
        {!health && !error && <p>Checking backend health...</p>}
      </section>
    </main>
  )
}

export default App
