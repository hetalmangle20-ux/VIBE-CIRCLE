import { AtSign, Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { isStrongPassword, isValidEmail, isValidUsername } from '../../../utils/validators'
import { AuthLayout } from '../components/AuthLayout'

export function RegisterPage() {
  const { register } = useAuth()
  const { showToast } = useUI()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!displayName.trim()) {
      setError('Display name is required.')
      return
    }
    if (!isValidUsername(username)) {
      setError('Username must be 3–24 characters (letters, numbers, dots, underscores).')
      return
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (!isStrongPassword(password)) {
      setError('Password must be at least 8 characters.')
      return
    }
    setError('')
    setIsLoading(true)
    try {
      await register({ displayName, username, email, password })
      showToast('Account created! Enter the 6-digit OTP sent to your email.', {
        variant: 'success',
      })
      navigate('/verify-email', { state: { email: email.trim().toLowerCase() } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join VIBE-CIRCLE and start sharing your creative work."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <Input
          label="Display Name"
          leftIcon={<User className="h-4 w-4" />}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Maya Lin"
        />

        <Input
          label="Username"
          leftIcon={<AtSign className="h-4 w-4" />}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="maya.lin"
        />

        <Input
          label="Email"
          type="email"
          leftIcon={<Mail className="h-4 w-4" />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maya@vibecircle.app"
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          leftIcon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText="Minimum 8 characters"
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <Button type="submit" variant="gradient" fullWidth size="lg" isLoading={isLoading}>
          Create Account
        </Button>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--accent-secondary)] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
