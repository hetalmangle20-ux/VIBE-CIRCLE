import { ShieldOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Spinner } from '../../../components/ui/Spinner'
import { useAuth } from '../../../context/AuthContext'

export interface RoleGuardProps {
  requiredRole: 'moderator' | 'superadmin'
  children: ReactNode
}

export function RoleGuard({ requiredRole, children }: RoleGuardProps) {
  const { isAuthenticated, isModerator, isSuperAdmin, isAuthLoading } = useAuth()

  if (isAuthLoading) {
    return (
      <AppLayout title="Loading">
        <PageContainer className="flex justify-center py-20">
          <Spinner size="lg" />
        </PageContainer>
      </AppLayout>
    )
  }

  const allowed =
    isAuthenticated && (requiredRole === 'superadmin' ? isSuperAdmin : isModerator)

  if (!allowed) {
    return (
      <AppLayout title="Access Restricted">
        <PageContainer maxWidth="narrow" className="py-16">
          <EmptyState
            icon={<ShieldOff className="h-6 w-6" />}
            title="403 — Access Restricted"
            description={
              requiredRole === 'superadmin'
                ? 'This area is restricted to SuperAdmin accounts.'
                : 'You do not have moderator permissions to view this page.'
            }
          />
          <div className="mt-4 flex justify-center">
            <Link to="/">
              <Button variant="secondary" size="sm">
                Return Home
              </Button>
            </Link>
          </div>
        </PageContainer>
      </AppLayout>
    )
  }

  return <>{children}</>
}
