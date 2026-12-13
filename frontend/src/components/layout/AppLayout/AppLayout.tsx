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
  hideDesktopHeader?: boolean
  hideMobileHeader?: boolean
  children: ReactNode
}

export function AppLayout({
  title,
  showRightSidebar = false,
  hideDesktopHeader = false,
  hideMobileHeader = false,
  children,
}: AppLayoutProps) {
  const { isMobileDrawerOpen, setMobileDrawerOpen } = useUI()

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar Rail (collapsed icon-only, expands on hover without shifting layout) */}
      <div className="hidden lg:block w-[76px] shrink-0 relative z-40">
        <div className="fixed left-0 top-0 bottom-0 w-[76px] hover:w-[244px] transition-[width] duration-200 ease-out border-r border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-xl overflow-y-auto vc-scrollbar-hide group/sidebar">
          <Sidebar collapsible />
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <Drawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="VIBE-CIRCLE"
      >
        <Sidebar onNavigate={() => setMobileDrawerOpen(false)} />
      </Drawer>

      {/* Center Content Area - independent scroll, hidden scrollbar */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-dvh lg:overflow-y-auto vc-scrollbar-hide">
        {!hideMobileHeader && <Topbar title={title} mobileOnly={hideDesktopHeader} />}
        <main className={hideMobileHeader ? 'flex-1 min-w-0' : 'flex-1 min-w-0 pb-20 lg:pb-0'}>
          {children}
        </main>
      </div>

      {/* Desktop Right Sidebar - independent scroll, hidden scrollbar */}
      {showRightSidebar && (
        <div className="hidden xl:flex w-[440px] shrink-0 h-dvh overflow-y-auto vc-scrollbar-hide justify-start pl-2 pr-6">
          <RightSidebar />
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <MobileNavigation />
    </div>
  )
}
