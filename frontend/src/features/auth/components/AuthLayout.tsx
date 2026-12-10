import { Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-2 bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden border-r border-[var(--border-default)] bg-[var(--bg-secondary)]">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#7C3AED]/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#EC4899]/15 blur-3xl pointer-events-none" />

        <Link to="/" className="relative z-10 inline-flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl vc-gradient-bg text-white shadow-[var(--shadow-glow)]">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="text-xl font-extrabold tracking-tight">
            VIBE<span className="vc-gradient-text">CIRCLE</span>
          </span>
        </Link>

        <div className="relative z-10 space-y-5 max-w-md">
          <h2 className="text-4xl font-extrabold tracking-tight leading-tight">
            Where visual creators <span className="vc-gradient-text">connect &amp; resonate.</span>
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Share stories, short reels, creative setups, and real-time conversations in a focused,
            distraction-free dark studio.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[var(--text-muted)]">
          VIBE-CIRCLE Creator Platform · Demo Mode
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl vc-gradient-bg text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-lg font-extrabold tracking-tight">
              VIBE<span className="vc-gradient-text">CIRCLE</span>
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  )
}
