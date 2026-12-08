import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, Gavel } from 'lucide-react'
import type { ID, Match } from '@/domain/types'
import { TeamLogo, type TeamLogoTeam } from '@/components/ui/TeamLogo'
import { cn } from '@/lib/cn'
import { formatDateTimeAccessible, formatShortWhen } from '@/lib/format'
import { deriveMatchState, displayScore, outcomeFor, sideOf } from '@/lib/match'
import { scrollBehavior } from '@/lib/hooks/useReducedMotion'

/** Estado visual do anel (DESIGN §5.18). */
export type MatchCircleState =
  | 'next'
  | 'scheduled'
  | 'checkin'
  | 'ready'
  | 'live'
  | 'confirm'
  | 'awaiting'
  | 'disputed'
  | 'win'
  | 'loss'
  | 'void'
  | 'tbd'

export interface MatchCircleItem {
  id: string
  to: string
  opponent: TeamLogoTeam | null
  state: MatchCircleState
  /** Linha 2 da legenda: "Hoje 20:00", "13–9", "Check-in". */
  caption: string
  /** Nome acessível completo: "Kraven Esports, hoje às 20:00, check-in aberto". */
  ariaLabel: string
}

const DASHED = 'bg-[repeating-conic-gradient(var(--color-neutral)_0_10deg,transparent_10deg_20deg)]'

const ringBg: Record<MatchCircleState, string> = {
  next: 'bg-brand',
  scheduled: 'bg-white/25',
  checkin: 'bg-[conic-gradient(var(--color-brand),var(--color-flame),var(--color-brand))]',
  ready: 'bg-info',
  live: 'bg-[conic-gradient(var(--color-live),var(--color-flame),var(--color-live))]',
  confirm: 'bg-pending',
  awaiting: 'bg-pending/40',
  disputed: 'bg-dispute',
  win: 'bg-win',
  loss: 'bg-loss',
  void: DASHED,
  tbd: DASHED,
}

const captionCls: Partial<Record<MatchCircleState, string>> = {
  win: 'text-win-fg',
  loss: 'text-loss-fg',
  live: 'text-live-fg font-semibold',
  checkin: 'text-pending-fg',
  confirm: 'text-pending-fg',
  disputed: 'text-dispute-fg',
}

/**
 * Converte uma partida do usuário num item do carrossel. `isNext` marca A próxima agendada (anel âmbar;
 * só uma por carrossel).
 */
export function matchCircleItem(
  match: Match,
  { myTeamId, opponent, now = Date.now(), isNext = false }: { myTeamId: ID; opponent: TeamLogoTeam | null; now?: number; isNext?: boolean },
): MatchCircleItem {
  const ui = deriveMatchState(match, { myTeamId, now })
  const mine = sideOf(match, myTeamId)
  const name = opponent?.name ?? 'Adversário a definir'
  const when = match.scheduledAt ? formatShortWhen(match.scheduledAt, now) : 'A definir'
  const whenA11y = match.scheduledAt ? formatDateTimeAccessible(match.scheduledAt) : 'data a definir'
  const base = { id: match.id, to: `/partidas/${match.id}`, opponent }

  if (match.status === 'finished' || match.status === 'walkover' || match.status === 'cancelled') {
    const outcome = outcomeFor(match, myTeamId)
    const s = displayScore(match)
    const my = s && mine ? (mine === 'A' ? s.a : s.b) : null
    const their = s && mine ? (mine === 'A' ? s.b : s.a) : null
    const score = my != null && their != null ? `${my}–${their}` : ''
    if (match.status === 'cancelled') return { ...base, state: 'void', caption: 'Cancelada', ariaLabel: `Partida cancelada contra ${name}` }
    if (outcome === 'WO_W' || outcome === 'WO_L') {
      const won = outcome === 'WO_W'
      return { ...base, state: 'void', caption: 'W.O.', ariaLabel: `${won ? 'Vitória' : 'Derrota'} por W.O. contra ${name}` }
    }
    const won = outcome === 'W'
    const draw = outcome === 'D'
    return {
      ...base,
      state: draw ? 'void' : won ? 'win' : 'loss',
      caption: score || (won ? 'Vitória' : draw ? 'Empate' : 'Derrota'),
      ariaLabel: `${won ? 'Vitória' : draw ? 'Empate' : 'Derrota'} contra ${name}${score ? `, ${score.replace('–', ' a ')}` : ''}`,
    }
  }

  if (!opponent || match.status === 'pending') {
    return { ...base, state: 'tbd', caption: when, ariaLabel: `Adversário a definir, ${whenA11y}` }
  }

  switch (ui) {
    case 'live':
      return { ...base, state: 'live', caption: 'Ao vivo', ariaLabel: `${name}, partida ao vivo` }
    case 'ready':
      return { ...base, state: 'ready', caption: when, ariaLabel: `${name}, ${whenA11y}, sala pronta` }
    case 'checkin':
      return { ...base, state: 'checkin', caption: 'Check-in', ariaLabel: `${name}, ${whenA11y}, check-in aberto` }
    case 'awaiting_mine':
      return { ...base, state: 'confirm', caption: 'Confirmar', ariaLabel: `${name}, confirme o placar` }
    case 'awaiting_other':
      return { ...base, state: 'awaiting', caption: 'Aguardando', ariaLabel: `${name}, aguardando o adversário confirmar o placar` }
    case 'disputed':
      return { ...base, state: 'disputed', caption: 'Disputa', ariaLabel: `${name}, placar em disputa` }
    default:
      return { ...base, state: isNext ? 'next' : 'scheduled', caption: when, ariaLabel: `${name}, ${whenA11y}${isNext ? ', sua próxima partida' : ''}` }
  }
}

/** Um círculo do carrossel: anel colorido pelo estado, logo do adversário recortado, legenda de 2 linhas. */
export function MatchCircle({ item, className }: { item: MatchCircleItem; className?: string }) {
  const { state, opponent } = item
  return (
    <li className={cn('w-[72px] shrink-0 snap-start md:w-[88px]', className)}>
      <Link
        to={item.to}
        viewTransition
        aria-label={item.ariaLabel}
        className="flex flex-col items-center gap-1.5 rounded-2xl transition-transform duration-100 active:scale-[0.96] motion-reduce:active:scale-100"
      >
        <span className={cn('relative grid size-16 place-items-center rounded-full p-[3px] md:size-20', ringBg[state])}>
          <span className="grid size-full place-items-center rounded-full bg-surface-2 ring-2 ring-bg">
            {state === 'tbd' || !opponent ? (
              <span aria-hidden className="font-score text-lg text-fg-subtle">
                ?
              </span>
            ) : (
              <span className="grid size-[50px] place-items-center overflow-hidden rounded-full md:size-16">
                <TeamLogo team={opponent} size={64} round className="size-full!" />
              </span>
            )}
          </span>
          {state === 'live' && (
            <span className="absolute -bottom-1.5 left-1/2 inline-flex h-4 -translate-x-1/2 items-center rounded-full bg-live-solid px-1.5 text-3xs font-bold whitespace-nowrap text-white uppercase">
              Ao vivo
            </span>
          )}
          {state === 'confirm' && <span aria-hidden className="absolute top-0.5 right-0.5 size-3 rounded-full bg-danger ring-2 ring-bg" />}
          {state === 'disputed' && (
            <span aria-hidden className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-surface-4 text-dispute-fg ring-2 ring-bg">
              <Gavel className="size-3.5" />
            </span>
          )}
        </span>
        <span aria-hidden className="w-full truncate text-center text-xs font-semibold text-fg">
          {opponent ? `vs ${opponent.tag}` : 'A definir'}
        </span>
        <span aria-hidden className={cn('-mt-1 w-full truncate text-center text-2xs text-fg-subtle tabular-nums', captionCls[state])}>
          {item.caption}
        </span>
      </Link>
    </li>
  )
}

/**
 * Carrossel "Suas partidas" (DESIGN §5.18): próximas (ação e ao vivo primeiro), divisor e os últimos resultados.
 * Altura < 120px no celular; setas só com ponteiro fino.
 */
export function MatchCarousel({
  upcoming,
  recent = [],
  label = 'Suas partidas',
  className,
}: {
  upcoming: MatchCircleItem[]
  recent?: MatchCircleItem[]
  /** Nome acessível da lista. */
  label?: string
  className?: string
}) {
  const track = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const el = track.current
    if (!el) return
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    measure()
    const el = track.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure, upcoming.length, recent.length])

  const scroll = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * 0.85 * el.clientWidth, behavior: scrollBehavior() })
  }

  const arrow = 'absolute top-8 z-10 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-surface-4/90 text-fg shadow-raised transition-opacity duration-150 md:top-10 pointer-fine:grid opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0!'

  return (
    <div className={cn('group/carousel relative', className)}>
      <ul
        ref={track}
        aria-label={label}
        onScroll={measure}
        className="bleed-x scroll-px-gutter relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-gutter pt-1 pb-2 scrollbar-none [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-28px),transparent)]"
      >
        {upcoming.map((item) => (
          <MatchCircle key={item.id} item={item} />
        ))}
        {recent.length > 0 && (
          <li className="mx-1 flex w-px shrink-0 self-stretch bg-line">
            <span className="sr-only">Resultados recentes</span>
          </li>
        )}
        {recent.map((item) => (
          <MatchCircle key={item.id} item={item} />
        ))}
      </ul>
      <button type="button" aria-label="Partidas anteriores" disabled={edges.start} onClick={() => scroll(-1)} className={cn(arrow, 'left-0')}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" aria-label="Próximas partidas" disabled={edges.end} onClick={() => scroll(1)} className={cn(arrow, 'right-0')}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  )
}
