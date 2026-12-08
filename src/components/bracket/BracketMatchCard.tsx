import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { ID, Team } from '@/domain/types'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { LiveDot } from '@/components/ui/Badge'
import { MatchStatusPill } from '@/components/ui/StatusPill'
import { cn } from '@/lib/cn'
import { formatMatchDateTime, formatTime, formatWeekdayShort } from '@/lib/format'
import { bestOfLabel } from '@/lib/labels'
import { isLive, winnerSide } from '@/lib/match'
import { matchStatusPhrase } from './labels'
import { slotInfo, type BracketModel, type BracketNode, type SlotInfo } from './model'
import { officialScore, seedOf, type Slot } from './utils'

export type MatchCardVariant = 'tree' | 'compact' | 'list'

export interface BracketMatchCardProps {
  model: BracketModel
  node: BracketNode
  teams: Record<ID, Team>
  variant: MatchCardVariant
  now: number
  /** Nome da rodada (para o `aria-label`). */
  roundLabel: string
  myTeamId?: ID | null
  /** Time em destaque (linhas com anel âmbar). */
  highlightTeamId?: ID | null
  /** Fora do caminho do time destacado. */
  dimmed?: boolean
  /** Contorno tracejado (reset da grande final). */
  dashed?: boolean
  /** Rodapé dentro do card (variante `list`): "→ Semifinal · partida F". */
  footer?: ReactNode
  onHoverTeam?: (teamId: ID | null) => void
  onToggleTeam?: (teamId: ID) => void
  className?: string
}

const STATUS_WITH_PILL = new Set(['checkin', 'ready', 'awaiting_confirmation', 'disputed', 'walkover', 'cancelled'])

const WO_TITLE = 'Walkover: vitória por ausência do adversário'

/** Barra de status na borda esquerda (§5.9): elemento real, não pseudo-elemento. */
function statusBarClass(node: BracketNode, now: number): string | null {
  const m = node.match
  if (isLive(m, now)) return 'bg-live'
  if (m.status === 'checkin' || m.status === 'awaiting_confirmation') return 'bg-brand'
  if (m.status === 'disputed') return 'bg-dispute'
  return null
}

function slotLabel(info: SlotInfo, teams: Record<ID, Team>, long: boolean): string {
  if (info.kind === 'team') return teams[info.teamId]?.name ?? 'Time removido'
  if (info.kind === 'bye') return 'Sem adversário'
  return long ? info.long : info.text
}

/** Vaga indefinida na visão compacta: "V. E" (vencedor da partida E), "P. E" (perdedor). */
function compactPlaceholder(info: SlotInfo, name: string): string {
  if (info.kind === 'bye') return '—'
  return name.replace(/^Vencedor (?:de|da|do) /, 'V. ').replace(/^Perdedor (?:de|da|do) /, 'P. ')
}

export function BracketMatchCard({
  model,
  node,
  teams,
  variant,
  now,
  roundLabel,
  myTeamId,
  highlightTeamId,
  dimmed,
  dashed,
  footer,
  onHoverTeam,
  onToggleTeam,
  className,
}: BracketMatchCardProps) {
  const pointerType = useRef<string>('mouse')
  const m = node.match
  const infos: Record<Slot, SlotInfo> = { A: slotInfo(model, node, 'A'), B: slotInfo(model, node, 'B') }
  const score = officialScore(m)
  const won = winnerSide(m)
  const live = isLive(m, now)
  const bar = statusBarClass(node, now)
  const compact = variant === 'compact'
  const list = variant === 'list'
  const showPill = !node.bye && STATUS_WITH_PILL.has(m.status)
  const walkover = m.status === 'walkover' || m.result?.source === 'walkover'

  // ───────── texto acessível ─────────
  const part = (slot: Slot) => {
    const info = infos[slot]
    const name = slotLabel(info, teams, true)
    if (info.kind !== 'team') return name
    const value = score ? (slot === 'A' ? score.a : score.b) : null
    const mine = info.teamId === myTeamId ? ' (seu time)' : ''
    return value != null && !walkover ? `${name} ${value}${mine}` : `${name}${mine}`
  }
  let statusText = matchStatusPhrase(m, now)
  if (walkover && won) statusText = `vitória de ${slotLabel(infos[won], teams, true)} por W.O.`
  const ariaLabel = `${roundLabel}, partida ${node.code}: ${part('A')}, ${part('B')}, ${statusText}`

  // ───────── toque no logo = destacar o caminho do time ─────────
  const onPointerDown = (e: PointerEvent) => {
    pointerType.current = e.pointerType
  }
  const onClick = (e: MouseEvent) => {
    if (!onToggleTeam || pointerType.current === 'mouse') return
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-team-logo]')
    const id = el?.dataset.teamLogo
    if (id) {
      e.preventDefault()
      onToggleTeam(id)
    }
  }

  const date = m.scheduledAt
    ? list
      ? formatMatchDateTime(m.scheduledAt)
      : `${formatWeekdayShort(m.scheduledAt)} ${formatTime(m.scheduledAt)}`
    : null

  const codeBadge = (
    <span
      className={cn(
        'shrink-0 rounded-sm bg-white/6 px-1 font-bold text-fg-muted tabular-nums',
        list ? 'text-2xs leading-5' : 'text-2xs leading-4',
      )}
    >
      {node.code}
    </span>
  )

  const meta = compact ? (
    <div className="flex h-4 items-center gap-1 px-0.5 text-2xs leading-4 text-fg-subtle">
      {live ? (
        <>
          <LiveDot />
          <span className="font-semibold text-live-fg">Ao vivo</span>
        </>
      ) : (
        <span className="truncate tabular-nums">
          {m.scheduledAt ? formatWeekdayShort(m.scheduledAt) : node.code}
          {' · '}
          {bestOfLabel(m.bestOf)}
        </span>
      )}
    </div>
  ) : (
    <div
      className={cn(
        'flex min-w-0 items-center gap-1.5 text-2xs text-fg-subtle',
        list ? 'h-9 border-b border-line px-3' : 'h-5 px-1',
      )}
    >
      {codeBadge}
      {showPill && <MatchStatusPill match={m} myTeamId={myTeamId} now={now} short />}
      {date && <span className="ms-auto truncate tabular-nums">{date}</span>}
    </div>
  )

  const lines = (['A', 'B'] as const).map((slot) => {
    const info = infos[slot]
    const teamId = info.kind === 'team' ? info.teamId : null
    const team = teamId ? teams[teamId] : undefined
    const isWinner = won === slot
    const isLoser = won != null && won !== slot
    const highlighted = !!teamId && teamId === highlightTeamId
    const mine = !!teamId && teamId === myTeamId
    const value = score ? (slot === 'A' ? score.a : score.b) : null
    const woLoser = walkover && !isWinner && info.kind === 'team'
    const seed = seedOf(model.stage.participantIds, teamId)
    const name = slotLabel(info, teams, list)

    return (
      <span
        key={slot}
        data-team-line={teamId ?? undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse' && teamId && onHoverTeam) onHoverTeam(teamId)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && onHoverTeam) onHoverTeam(null)
        }}
        className={cn(
          'relative flex items-center',
          compact ? 'h-[26px] gap-1.5 px-1.5' : list ? 'h-11 gap-2.5 px-3' : 'h-9 gap-2 px-2.5',
          slot === 'B' && 'border-t border-line',
          highlighted ? 'bg-brand/8 ring-1 ring-brand/40 ring-inset' : isWinner ? 'bg-surface-3' : null,
          'transition-colors duration-150',
        )}
      >
        {mine && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-r-full bg-brand" />}
        {!compact && (
          <span className="w-5 shrink-0 text-3xs font-bold text-fg-subtle tabular-nums">{seed ? `#${seed}` : ''}</span>
        )}
        {info.kind === 'team' && team ? (
          <span
            data-team-logo={team.id}
            className="relative flex shrink-0 after:absolute after:-inset-2 pointer-fine:after:hidden"
          >
            <TeamLogo team={team} size={compact ? 16 : list ? 24 : 20} />
          </span>
        ) : (
          <span
            aria-hidden
            className={cn(
              'shrink-0 border border-dashed',
              compact ? 'size-4' : list ? 'size-6' : 'size-5',
              info.kind === 'bye' ? 'rounded-full border-white/25' : 'rounded-[22%] border-white/20',
            )}
          />
        )}
        <span
          title={info.kind === 'tbd' ? info.long : name}
          className={cn(
            'min-w-0 flex-1 truncate',
            compact ? 'text-2xs' : list ? 'text-sm' : 'text-[13px]',
            info.kind !== 'team'
              ? 'italic text-fg-subtle'
              : isWinner
                ? 'font-semibold text-fg'
                : isLoser
                  ? 'font-medium text-fg-subtle'
                  : 'font-medium text-fg',
          )}
        >
          {compact ? (team ? team.tag : compactPlaceholder(info, name)) : name}
        </span>
        {mine && !compact && <span className="sr-only">(seu time)</span>}
        {info.kind === 'tbd' && info.candidates.length === 2 && !compact ? (
          <span aria-hidden className="flex w-8 shrink-0 justify-end -space-x-1.5 opacity-40">
            {info.candidates.map((id) =>
              teams[id] ? <TeamLogo key={id} team={teams[id]} size={16} /> : null,
            )}
          </span>
        ) : woLoser ? (
          <abbr
            title={WO_TITLE}
            className={cn(
              'grid shrink-0 place-items-center rounded-sm bg-white/6 text-3xs font-bold text-neutral-fg no-underline ring-1 ring-white/10 ring-inset',
              compact ? 'h-4 px-0.5' : 'h-5 px-1',
            )}
          >
            W.O.
          </abbr>
        ) : (
          <span
            className={cn(
              'grid shrink-0 place-items-center font-score',
              compact ? 'w-5 text-xs' : 'h-6 w-8 rounded-md text-score-sm',
              value == null
                ? 'text-fg-faint'
                : isWinner
                  ? compact
                    ? 'text-brand-soft'
                    : 'bg-brand/14 text-brand-soft'
                  : 'text-fg-subtle',
            )}
          >
            {node.bye ? '' : value ?? '–'}
          </span>
        )}
      </span>
    )
  })

  const cardClass = cn(
    'relative block overflow-hidden bg-surface-2 shadow-card transition-[box-shadow,opacity] duration-150',
    compact ? 'rounded-lg' : 'rounded-xl',
    !node.bye && 'pointer-fine:hover:shadow-card-hover',
    m.status === 'disputed' && 'stripes-dispute',
    dashed && 'outline-1 outline-white/20 outline-dashed focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-solid',
    !dashed && 'focus-visible:outline-offset-2',
    m.status === 'cancelled' && 'opacity-70',
    'forced-colors:border forced-colors:border-[CanvasText]',
  )

  const body = (
    <>
      {bar && <span aria-hidden className={cn('absolute inset-y-0 left-0 z-[1] w-0.5', bar)} />}
      {list && meta}
      {lines}
      {list && footer && (
        <span className="block border-t border-line px-3 py-2 text-2xs leading-4 text-fg-subtle">{footer}</span>
      )}
    </>
  )

  return (
    <div className={cn('transition-opacity duration-150', dimmed && 'opacity-60', className)}>
      {!list && meta}
      {node.bye ? (
        <div role="group" aria-label={ariaLabel} className={cardClass}>
          {body}
        </div>
      ) : (
        <Link
          to={`/partidas/${m.id}`}
          viewTransition
          draggable={false}
          aria-label={ariaLabel}
          onPointerDown={onPointerDown}
          onClick={onClick}
          className={cardClass}
        >
          {body}
        </Link>
      )}
    </div>
  )
}
