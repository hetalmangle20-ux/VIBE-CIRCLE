import { Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { useUI } from '../../../context/UIContext'
import { isStrongPassword } from '../../../utils/validators'
import { AuthLayout } from '../components/AuthLayout'

export function ResetPasswordPage() {
  const { showToast } = useUI()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isStrongPassword(password)) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    showToast('Password reset successfully!', { variant: 'success' })
    navigate('/login')
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Create a strong password with at least 8 characters."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}
        <Input
          label="New Password"
          type="password"
          leftIcon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Input
          label="Confirm Password"
          type="password"
          leftIcon={<Lock className="h-4 w-4" />}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button type="submit" variant="gradient" fullWidth size="lg">
          Reset Password
        </Button>
      </form>
    </AuthLayout>
  )
}
