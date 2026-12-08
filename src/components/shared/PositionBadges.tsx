import type { PlayerPosition } from '@/domain/types'
import { Tag } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { positionDescription, positionLabel } from '@/lib/labels'

/** Chips neutros de função ("AWP", "IGL", "Entry"…). */
export function PositionBadges({
  positions,
  max,
  size = 'sm',
  className,
}: {
  positions: readonly PlayerPosition[]
  /** Mostra no máximo N e "+X". */
  max?: number
  size?: 'sm' | 'md'
  className?: string
}) {
  if (!positions.length) return null
  const shown = max ? positions.slice(0, max) : positions
  const extra = positions.length - shown.length
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      {shown.map((p) => (
        <Tag key={p} tone="neutral" size={size} title={positionDescription[p]}>
          {positionLabel[p]}
        </Tag>
      ))}
      {extra > 0 && (
        <Tag tone="neutral" size={size} title={positions.slice(shown.length).map((p) => positionLabel[p]).join(', ')}>
          +{extra}
        </Tag>
      )}
    </span>
  )
}
