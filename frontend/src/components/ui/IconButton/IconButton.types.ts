import type { ButtonHTMLAttributes, ReactNode } from 'react'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode
  label: string
  variant?: 'ghost' | 'surface' | 'primary'
  size?: 'sm' | 'md' | 'lg'
  active?: boolean
}
