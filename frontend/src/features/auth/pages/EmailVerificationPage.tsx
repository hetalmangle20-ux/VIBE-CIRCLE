import { KeyRound, Mail, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../app/routeConfig'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { isValidEmail } from '../../../utils/validators'
import { AuthLayout } from '../components/AuthLayout'

export function EmailVerificationPage() {
  const { verifyEmailOtp, resendVerificationOtp } = useAuth()
  const { showToast } = useUI()
  const navigate = useNavigate()
  const location = useLocation()
  const initialEmail = (location.state as { email?: string } | null)?.email ?? ''

  const [email, setEmail] = useState(initialEmail)
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [isResending, setIsResending] = useState(false)

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault()
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit OTP sent to your email.')
      return
    }
    setError('')
    setIsVerifying(true)
    try {
      await verifyEmailOtp(email, otp)
      showToast('Email verified! Welcome to VIBE-CIRCLE.', { variant: 'success' })
      navigate(ROUTES.HOME, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP.')
    } finally {
      setIsVerifying(false)
    }
  }

  const handleResend = async () => {
    if (!isValidEmail(email)) {
      setError('Please enter your email address before resending.')
      return
    }
    setError('')
    setIsResending(true)
    try {
      await resendVerificationOtp(email)
      showToast('A new 6-digit verification OTP has been sent to your email.', {
        variant: 'info',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend OTP.')
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter the 6-digit OTP sent to your inbox to activate your account."
    >
      <form onSubmit={handleVerify} className="space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)]">
          <MailCheck className="h-6 w-6" />
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <Input
          label="Email"
          type="email"
          leftIcon={<Mail className="h-4 w-4" />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maya@vibecircle.app"
        />

        <Input
          label="6-Digit Verification OTP"
          type="text"
          inputMode="numeric"
          maxLength={6}
          leftIcon={<KeyRound className="h-4 w-4" />}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="123456"
        />

        <Button type="submit" variant="gradient" fullWidth size="lg" isLoading={isVerifying}>
          Verify & Continue
        </Button>

        <Button
          type="button"
          variant="secondary"
          fullWidth
          isLoading={isResending}
          onClick={handleResend}
        >
          Resend Verification OTP
        </Button>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Back to{' '}
          <Link
            to={ROUTES.LOGIN}
            className="font-semibold text-[var(--accent-secondary)] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
