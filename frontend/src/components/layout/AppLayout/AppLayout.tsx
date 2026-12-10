import type { ReactNode } from 'react'
import { useUI } from '../../../context/UIContext'
import { Drawer } from '../../ui/Drawer'
import { MobileNavigation } from '../MobileNavigation'
import { RightSidebar } from '../RightSidebar'
import { Sidebar } from '../Sidebar'
import { Topbar } from '../Topbar'

export interface AppLayoutProps {
  title: string
  showRightSidebar?: boolean
  children: ReactNode
}

export function AppLayout({ title, showRightSidebar = false, children }: AppLayoutProps) {
  const { isMobileDrawerOpen, setMobileDrawerOpen } = useUI()

  return (
    <div className="min-h-dvh flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <div className="hidden lg:block w-[var(--sidebar-width)] shrink-0 border-r border-[var(--border-default)] sticky top-0 h-dvh overflow-y-auto">
        <Sidebar />
      </div>

      {/* Mobile Navigation Drawer */}
      <Drawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="VIBE-CIRCLE"
      >
        <Sidebar onNavigate={() => setMobileDrawerOpen(false)} />
      </Drawer>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar title={title} />
        <div className="flex flex-1 min-w-0 justify-center">
          <main className="flex-1 min-w-0">{children}</main>
          {showRightSidebar && <RightSidebar />}
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <MobileNavigation />
    </div>
  )
}
