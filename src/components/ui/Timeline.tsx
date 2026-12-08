import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowUpDown, Medal, Trophy } from 'lucide-react'
import type { MatchEvent } from '@/domain/types'
import { cn } from '@/lib/cn'
import { toneBg } from '@/lib/tones'
import { formatDateLong, formatDayHeading, formatTime, toDate, dayKey } from '@/lib/format'
import { matchEventMeta } from '@/lib/labels'
import { Button } from './Button'
import { PlacementPill } from './Badge'

/* ───────── Variante `titles` (títulos do time, Hall da Fama) ───────── */

export interface TitleTimelineItem {
  id: string
  /** Data da conquista (ISO). */
  date: string
  /** Colocação final (1 = campeão). */
  placement: number
  /** Fim da faixa ("3º–4º"). */
  placementTo?: number
  title: ReactNode
  href?: string
  /** "Temporada 2026 · Suíço → Playoffs · 16 times" */
  description?: ReactNode
  /** "Final: 2–1 vs KRV · +1.000 pts" */
  meta?: ReactNode
}

function Marker({ placement }: { placement: number }) {
  const base = 'absolute top-1 -start-[9px] grid size-[18px] place-items-center rounded-full ring-4 ring-bg'
  if (placement === 1)
    return (
      <span aria-hidden className={cn(base, 'bg-gold text-gold-ink')}>
        <Trophy className="size-2.5" strokeWidth={2.5} />
      </span>
    )
  if (placement === 2)
    return (
      <span aria-hidden className={cn(base, 'bg-silver text-silver-ink')}>
        <Medal className="size-2.5" strokeWidth={2.5} />
      </span>
    )
  if (placement <= 4)
    return (
      <span aria-hidden className={cn(base, 'bg-bronze text-bronze-ink')}>
        <Medal className="size-2.5" strokeWidth={2.5} />
      </span>
    )
  return (
    <span aria-hidden className={cn(base, 'bg-surface-4')}>
      <span className="size-1.5 rounded-full bg-fg-subtle" />
    </span>
  )
}

/**
 * Linha do tempo de conquistas (DESIGN §5.20): mais recente primeiro, cabeçalhos de ano sticky
 * e botão para inverter a ordem.
 */
export function TitleTimeline({ items, className, toggleable = true }: { items: TitleTimelineItem[]; className?: string; toggleable?: boolean }) {
  const [oldestFirst, setOldestFirst] = useState(false)
  const groups = useMemo(() => {
    const sorted = [...items].sort((a, b) => toDate(b.date).getTime() - toDate(a.date).getTime())
    if (oldestFirst) sorted.reverse()
    const map = new Map<number, TitleTimelineItem[]>()
    for (const it of sorted) {
      const y = toDate(it.date).getFullYear()
      map.set(y, [...(map.get(y) ?? []), it])
    }
    return [...map.entries()]
  }, [items, oldestFirst])

  return (
    <div className={className}>
      {toggleable && items.length > 1 && (
        <div className="mb-2 flex justify-end">
          <Button variant="ghost" size="sm" icon={ArrowUpDown} onClick={() => setOldestFirst((v) => !v)} aria-pressed={oldestFirst}>
            {oldestFirst ? 'Mais recentes primeiro' : 'Mais antigas primeiro'}
          </Button>
        </div>
      )}
      <ol className="relative ms-3 border-s border-line">
        {groups.map(([year, list]) => (
          <li key={year}>
            <h3 className="sticky top-(--sticky-top) z-(--z-sticky) -ms-3 bg-bg/90 py-2 ps-3 text-overline text-fg-subtle uppercase backdrop-blur">
              {year}
            </h3>
            <ol>
              {list.map((it) => (
                <li key={it.id} className="relative ps-6 pb-6 last:pb-4">
                  <Marker placement={it.placement} />
                  <div className="flex flex-wrap items-center gap-2">
                    <PlacementPill place={it.placement} to={it.placementTo} />
                    {it.href ? (
                      <Link to={it.href} viewTransition className="min-w-0 text-[15px] font-semibold text-fg hover:underline">
                        {it.title}
                      </Link>
                    ) : (
                      <span className="min-w-0 text-[15px] font-semibold text-fg">{it.title}</span>
                    )}
                  </div>
                  {it.description && <p className="mt-1 text-[13px] text-fg-muted">{it.description}</p>}
                  <p className="mt-0.5 text-xs text-fg-subtle">
                    <time dateTime={it.date}>{formatDateLong(it.date)}</time>
                    {it.meta ? <> · {it.meta}</> : null}
                  </p>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ───────── Variante `events` (linha do tempo da sala da partida) ───────── */

export interface EventTimelineProps {
  events: MatchEvent[]
  /** Nome do autor/time em negrito no início ("Capitão FNX"). */
  renderActor?: (event: MatchEvent) => ReactNode
  /** Mais recente primeiro (padrão: cronológica). */
  newestFirst?: boolean
  className?: string
  now?: number
}

export function EventTimeline({ events, renderActor, newestFirst = false, className, now }: EventTimelineProps) {
  const sorted = useMemo(() => {
    const s = [...events].sort((a, b) => toDate(a.at).getTime() - toDate(b.at).getTime())
    return newestFirst ? s.reverse() : s
  }, [events, newestFirst])
  const multiDay = new Set(sorted.map((e) => dayKey(e.at))).size > 1
  let lastDay = ''
  return (
    <ol className={cn('relative', className)}>
      {sorted.map((ev) => {
        const day = dayKey(ev.at)
        const showDay = multiDay && day !== lastDay
        lastDay = day
        const meta = matchEventMeta[ev.type]
        const actor = renderActor?.(ev)
        return (
          <li key={ev.id}>
            {showDay && <p className="pt-3 pb-1 text-overline text-fg-subtle uppercase first:pt-0">{formatDayHeading(ev.at, now)}</p>}
            <div className="flex items-start gap-3 py-1.5">
              <time dateTime={ev.at} className="w-12 shrink-0 pt-0.5 text-2xs text-fg-subtle tabular-nums">
                {formatTime(ev.at)}
              </time>
              <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', toneBg[meta.tone])} />
              <p className="min-w-0 flex-1 text-sm text-fg-muted">
                <span className="sr-only">{meta.label}: </span>
                {actor ? <strong className="font-semibold text-fg">{actor} </strong> : null}
                {ev.message}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
