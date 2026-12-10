import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { useUI } from '../../../context/UIContext'
import { AuthLayout } from '../components/AuthLayout'

export function EmailVerificationPage() {
  const { showToast } = useUI()
  const [resent, setResent] = useState(false)

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="We sent a verification link to your inbox to activate your creator profile."
    >
      <div className="space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)]">
          <MailCheck className="h-6 w-6" />
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          In this frontend demo, your account is ready right away. You can jump straight into your
          feed or simulate resending the verification email.
        </p>
        <div className="flex flex-col gap-2.5">
          <Link to="/">
            <Button variant="gradient" fullWidth>
              Continue to Home Feed
            </Button>
          </Link>
          <Button
            variant="secondary"
            fullWidth
            disabled={resent}
            onClick={() => {
              setResent(true)
              showToast('Verification email resent (Demo)', { variant: 'info' })
            }}
          >
            {resent ? 'Verification Email Sent' : 'Resend Verification Email'}
          </Button>
        </div>
      </div>
    </AuthLayout>
  )
}
