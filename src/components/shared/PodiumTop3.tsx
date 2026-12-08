import { Link } from 'react-router'
import { Crown } from 'lucide-react'
import { TeamLogo, type TeamLogoTeam } from '@/components/ui/TeamLogo'
import { cn } from '@/lib/cn'
import { formatOrdinal } from '@/lib/format'

export interface PodiumEntry {
  id: string
  place: 1 | 2 | 3
  team: TeamLogoTeam
  /** Valor principal ("1.820 pts"). */
  value: string
  /** Linha secundária ("Elo 1.240 · 14V 6D"). */
  detail?: string
  to?: string
}

const placeStyle = {
  1: {
    order: 'order-2',
    logo: 64,
    ring: 'bg-(image:--gradient-gold)',
    pedestal: 'h-24 md:h-28 from-gold/30',
    pill: 'bg-gold text-gold-ink',
  },
  2: {
    order: 'order-1',
    logo: 48,
    ring: 'bg-(image:--gradient-silver)',
    pedestal: 'h-16 md:h-20 from-silver/25',
    pill: 'bg-silver text-silver-ink',
  },
  3: {
    order: 'order-3',
    logo: 48,
    ring: 'bg-(image:--gradient-bronze)',
    pedestal: 'h-12 md:h-14 from-bronze/25',
    pill: 'bg-bronze text-bronze-ink',
  },
} as const

/**
 * Pódio do top 3 (Ranking e Hall da Fama): 2º · 1º · 3º na tela, mas a lista segue 1, 2, 3 para leitores de
 * tela. Fica em `max-w-3xl` mesmo em telas largas.
 */
export function PodiumTop3({ entries, label = 'Top 3', className }: { entries: PodiumEntry[]; label?: string; className?: string }) {
  const sorted = [...entries].sort((a, b) => a.place - b.place).slice(0, 3)
  if (!sorted.length) return null
  return (
    <ol aria-label={label} className={cn('mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4', className)}>
      {sorted.map((e) => {
        const s = placeStyle[e.place]
        const body = (
          <>
            <span className="relative">
              {e.place === 1 && (
                <Crown aria-hidden className="absolute -top-6 left-1/2 size-5 -translate-x-1/2 text-gold" strokeWidth={2.25} />
              )}
              <span className={cn('grid place-items-center rounded-[24%] p-[3px]', s.ring)}>
                <TeamLogo team={e.team} size={s.logo} />
              </span>
            </span>
            <span className={cn('mt-2 inline-flex h-5 items-center rounded-sm px-1.5 text-3xs font-bold tabular-nums', s.pill)}>
              {formatOrdinal(e.place)}
            </span>
            <span className="mt-1.5 w-full truncate text-center text-sm font-semibold text-fg">{e.team.name}</span>
            <span className="font-score text-score-sm text-fg">{e.value}</span>
            {e.detail && <span className="mt-0.5 w-full truncate text-center text-2xs text-fg-subtle">{e.detail}</span>}
          </>
        )
        return (
          <li key={e.id} className={cn('flex min-w-0 flex-col items-center', s.order)}>
            {e.to ? (
              <Link
                to={e.to}
                viewTransition
                aria-label={`${formatOrdinal(e.place)} lugar: ${e.team.name}, ${e.value}`}
                className="flex w-full flex-col items-center rounded-2xl px-1 pt-6 pb-2 transition-colors hover:bg-white/4"
              >
                {body}
              </Link>
            ) : (
              <div className="flex w-full flex-col items-center px-1 pt-6 pb-2">{body}</div>
            )}
            <span aria-hidden className={cn('mt-2 w-full rounded-t-xl bg-linear-to-b to-transparent ring-1 ring-white/6 ring-inset', s.pedestal)} />
          </li>
        )
      })}
    </ol>
  )
}
