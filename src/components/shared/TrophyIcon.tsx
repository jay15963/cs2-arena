import { Trophy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/format'

/**
 * Troféu com o gradiente dourado (`url(#g-gold)`, definido uma vez em `GradientDefs` no shell).
 * `variant="plain"` usa a cor do texto (listas densas).
 */
export function TrophyIcon({
  size = 20,
  variant = 'gold',
  className,
  title,
}: {
  size?: number
  variant?: 'gold' | 'plain'
  className?: string
  title?: string
}) {
  return (
    <Trophy
      width={size}
      height={size}
      color={variant === 'gold' ? 'url(#g-gold)' : 'currentColor'}
      strokeWidth={2}
      className={cn('shrink-0', variant === 'gold' && 'text-gold', className)}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
    />
  )
}

/** Contagem de títulos ("3 títulos") com o troféu dourado. */
export function TitleBadge({ count, compact, className }: { count: number; compact?: boolean; className?: string }) {
  if (count <= 0) return null
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-gold/12 px-2 text-2xs font-bold text-[#FFDF9D] ring-1 ring-gold/30 ring-inset tabular-nums',
        className,
      )}
      title={plural(count, 'título', 'títulos')}
    >
      <TrophyIcon size={13} />
      {compact ? (
        <>
          {count}
          <span className="sr-only"> {plural(count, 'título', 'títulos', { withNumber: false })}</span>
        </>
      ) : (
        plural(count, 'título', 'títulos')
      )}
    </span>
  )
}
