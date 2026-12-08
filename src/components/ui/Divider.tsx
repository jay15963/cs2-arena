import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Divisória hairline; com `label` vira "—— ou ——". */
export function Divider({ label, orientation = 'horizontal', className }: { label?: ReactNode; orientation?: 'horizontal' | 'vertical'; className?: string }) {
  if (orientation === 'vertical') {
    return <span role="separator" aria-orientation="vertical" className={cn('w-px self-stretch bg-line', className)} />
  }
  if (label) {
    return (
      <div role="separator" className={cn('flex items-center gap-3 text-overline text-fg-subtle uppercase', className)}>
        <span aria-hidden className="h-px flex-1 bg-line" />
        {label}
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>
    )
  }
  return <hr className={cn('border-0 border-t border-line', className)} />
}
