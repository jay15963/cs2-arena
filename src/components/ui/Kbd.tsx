import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Tecla de atalho ("Ctrl K"). */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('rounded-md bg-surface-4 px-1.5 py-0.5 font-mono text-2xs text-fg-muted ring-1 ring-line ring-inset', className)}>
      {children}
    </kbd>
  )
}

/** "Ctrl" no Windows/Linux, "⌘" no macOS/iOS. */
export const modKeyLabel = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'
