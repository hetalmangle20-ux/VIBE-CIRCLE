import { ArrowLeft, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Button } from '../../../components/ui/Button'
import { useAuth } from '../../../context/AuthContext'
import { AccountSafetyBanner } from '../components/AccountSafetyBanner'
import { MyReportsSection } from '../components/MyReportsSection'

export function MyReportsPage() {
  const { isAuthenticated } = useAuth()

  return (
    <AppLayout title="Safety & Reports">
      <PageContainer maxWidth="standard" className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-[var(--accent-secondary)]" />
            <div>
              <h1 className="text-lg font-bold text-[var(--text-primary)]">Safety &amp; Submitted Reports</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Track the status of reports you have submitted and review your account standing.
              </p>
            </div>
          </div>
          <Link to="/settings">
            <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to Settings
            </Button>
          </Link>
        </div>

        <AccountSafetyBanner enabled={isAuthenticated} />
        <MyReportsSection enabled={isAuthenticated} />
      </PageContainer>
    </AppLayout>
  )
}
