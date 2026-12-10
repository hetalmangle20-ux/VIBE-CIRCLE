import { CheckCircle2, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { isValidEmail } from '../../../utils/validators'
import { AuthLayout } from '../components/AuthLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }
    setError('')
    setSent(true)
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We will send a recovery link to your registered email."
    >
      {sent ? (
        <div className="space-y-4 rounded-2xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-success)]">
            <CheckCircle2 className="h-5 w-5" />
            <span>Recovery link sent (Demo)</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Check <strong>{email}</strong> for a reset link, or continue directly to the reset
            screen below.
          </p>
          <Link to="/reset-password">
            <Button variant="primary" fullWidth size="sm">
              Open Reset Password Screen
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            leftIcon={<Mail className="h-4 w-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            placeholder="you@vibecircle.app"
          />
          <Button type="submit" variant="gradient" fullWidth size="lg">
            Send Reset Link
          </Button>
          <p className="text-center text-xs text-[var(--text-secondary)]">
            Remembered it?{' '}
            <Link to="/login" className="font-semibold text-[var(--accent-secondary)] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
