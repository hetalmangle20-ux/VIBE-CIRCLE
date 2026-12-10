import type { ReactNode } from 'react'

export interface PageContainerProps {
  children: ReactNode
  maxWidth?: 'narrow' | 'standard' | 'wide'
  className?: string
}

const MAX_WIDTH_MAP = {
  narrow: 'max-w-2xl',
  standard: 'max-w-4xl',
  wide: 'max-w-6xl',
}

export function PageContainer({
  children,
  maxWidth = 'standard',
  className = '',
}: PageContainerProps) {
  return (
    <div className={`mx-auto w-full ${MAX_WIDTH_MAP[maxWidth]} px-4 sm:px-6 py-5 pb-24 lg:pb-8 ${className}`}>
      {children}
    </div>
  )
}
