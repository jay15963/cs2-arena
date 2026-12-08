import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ExternalLink } from 'lucide-react'
import type { ID, Match } from '@/domain/types'
import { cardClasses } from '@/components/ui/Card'
import { LiveDot, MdChip, YouChip } from '@/components/ui/Badge'
import { MatchStatusPill } from '@/components/ui/StatusPill'
import { Countdown } from '@/components/ui/Countdown'
import { TeamLogo, type TeamLogoTeam } from '@/components/ui/TeamLogo'
import { cn } from '@/lib/cn'
import { solid, tone } from '@/lib/tones'
import {
  formatDateShort,
  formatDateTimeAccessible,
  formatMatchDateTime,
  formatNumber,
  formatTime,
  formatWeekdayShort,
} from '@/lib/format'
import { bestOfLabel, matchStatusMeta } from '@/lib/labels'
import {
  deriveMatchState,
  displayScore,
  outcomeFor,
  sideOf,
  winnerSide,
  type MatchOutcome,
  type MatchSide,
  type MatchUiState,
} from '@/lib/match'
import { useNow } from '@/lib/hooks/useNow'

/** Time como o card precisa: logo + dados opcionais de contexto (posição no ranking, Elo). */
export type MatchCardTeam = TeamLogoTeam & { id: ID; elo?: number; rank?: number | null }

export interface MatchCardProps {
  match: Match
  teamA?: MatchCardTeam | null
  teamB?: MatchCardTeam | null
  /** `row`: listas e resultados · `card`: Início, Minhas partidas, aba Partidas. */
  variant?: 'row' | 'card'
  /** Time do usuário: chip "Você", barra âmbar e "Confirme o placar". */
  myTeamId?: ID | null
  /** Histórico de um time (row): `[V|D|E|WO] logo do adversário · vs Nome · placar com o seu número primeiro`. */
  perspective?: ID | null
  /** Overline do card: "Suíço · Rodada 3 (1-1) · MD1" (padrão: rótulo da partida · MD). */
  overline?: string
  /** Contexto da linha com perspectiva: "Copa Arena #4 · Quartas". */
  context?: string
  /** Prazo no rodapé do card ("Check-in fecha em"). */
  deadline?: { at: string | number | Date; label: string }
  /** CTA do card (só quando a ação é sua). */
  action?: ReactNode
  /** Variante Destaque (pendência sua). */
  highlight?: boolean
  /** Destino (padrão: sala da partida). */
  to?: string
  now?: number
  className?: string
}

const teamName = (t: MatchCardTeam | null | undefined) => t?.name ?? 'A definir'

function scoreOf(match: Match) {
  const s = displayScore(match)
  return s ? { A: s.a, B: s.b, provisional: s.provisional } : null
}

function accessibleSummary(match: Match, a: MatchCardTeam | null | undefined, b: MatchCardTeam | null | undefined, state: MatchUiState) {
  const s = scoreOf(match)
  const status = state === 'live' ? 'ao vivo' : state === 'awaiting_mine' ? 'confirme o placar' : matchStatusMeta[match.status].label.toLowerCase()
  const parts = [s ? `${teamName(a)} ${s.A} a ${s.B} ${teamName(b)}` : `${teamName(a)} contra ${teamName(b)}`, status]
  if (match.scheduledAt && !s) parts.push(formatDateTimeAccessible(match.scheduledAt))
  parts.push(`melhor de ${match.bestOf}`)
  return parts.join(', ')
}

/** Coluna de hora/estado da linha empilhada (3.5rem). */
function TimeCell({ match, state }: { match: Match; state: MatchUiState }) {
  if (state === 'live') {
    return (
      <>
        <span className="flex items-center gap-1.5 font-semibold text-live-fg">
          <LiveDot />
          <span className="text-2xs uppercase">Ao vivo</span>
        </span>
        {match.scheduledAt && <span>{formatTime(match.scheduledAt)}</span>}
      </>
    )
  }
  const at = match.scheduledAt
  const ended = state === 'finished' || state === 'walkover' || state === 'cancelled'
  const top = at ? (ended ? formatDateShort(at) : formatTime(at)) : '—'
  const second: Partial<Record<MatchUiState, [string, string]>> = {
    checkin: ['Check-in', 'text-pending-fg'],
    ready: ['Pronta', 'text-info-fg'],
    awaiting_mine: ['Confirmar', 'text-pending-fg'],
    awaiting_other: ['Aguard.', 'text-pending-fg'],
    disputed: ['Disputa', 'text-dispute-fg'],
    finished: ['Fim', 'text-fg-subtle'],
    walkover: ['W.O.', 'text-fg-subtle'],
    cancelled: ['Cancel.', 'text-fg-subtle line-through'],
    pending: ['A definir', 'text-fg-subtle'],
  }
  const [label, cls] = second[state] ?? [at ? formatWeekdayShort(at) : 'A definir', 'text-fg-subtle']
  return (
    <>
      <time dateTime={at ?? undefined} className="font-semibold text-fg-muted">
        {top}
      </time>
      <span className={cn('truncate text-2xs', cls)}>{label}</span>
    </>
  )
}

function ScoreNum({ value, lead, provisional, className }: { value: number | null; lead: boolean; provisional?: boolean; className?: string }) {
  return (
    <span className={cn('font-score text-score-sm', value == null ? 'text-fg-faint' : lead ? 'text-fg' : 'text-fg-subtle', provisional && 'italic', className)}>
      {value == null ? '–' : value}
    </span>
  )
}

/* ───────── Linha (lista neutra) ───────── */

function RowNeutral({ match, teamA, teamB, myTeamId, now, to, className }: MatchCardProps & { now: number; to: string }) {
  const state = deriveMatchState(match, { myTeamId, now })
  const s = scoreOf(match)
  const w = winnerSide(match)
  const lead = (side: MatchSide) => (w ? w === side : true)
  const live = state === 'live'
  const label = accessibleSummary(match, teamA, teamB, state)
  const nameCls = (side: MatchSide) =>
    cn('min-w-0 truncate text-[13px]', w && !lead(side) ? 'font-medium text-fg-subtle' : 'font-semibold text-fg')
  const team = (side: MatchSide) => (side === 'A' ? teamA : teamB)
  const you = (side: MatchSide) => !!myTeamId && team(side)?.id === myTeamId

  return (
    <div className={cn('@container', className)}>
      {/* empilhada (< 448px de container) */}
      <Link
        to={to}
        viewTransition
        aria-label={label}
        className={cn(
          'grid min-h-16 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl bg-surface-2 px-3 py-2 shadow-card transition-colors hover:bg-surface-3 active:bg-surface-3 @md:hidden',
          live && 'shadow-[inset_2px_0_0_var(--color-live)]',
        )}
      >
        <span className="flex min-w-0 flex-col items-start gap-0.5 border-e border-line pe-2 text-xs text-fg-subtle tabular-nums">
          <TimeCell match={match} state={state} />
        </span>
        <span className="grid min-w-0 gap-1">
          {(['A', 'B'] as const).map((side) => (
            <span key={side} className="flex min-w-0 items-center gap-2">
              <TeamLogo team={team(side)} size={20} />
              <span className={cn(nameCls(side), 'flex-1')}>{teamName(team(side))}</span>
              {you(side) && <YouChip className="shrink-0" />}
              <ScoreNum value={s ? s[side] : null} lead={lead(side)} provisional={s?.provisional} className="w-[2ch] text-end" />
            </span>
          ))}
        </span>
        <MdChip bestOf={match.bestOf} />
      </Link>

      {/* faixa (≥ 448px de container) */}
      <Link
        to={to}
        viewTransition
        aria-label={label}
        className={cn(
          'hidden h-14 grid-cols-[minmax(2.5rem,max-content)_minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-surface-2 px-3 shadow-card transition-colors hover:bg-surface-3 active:bg-surface-3 @md:grid',
          live && 'shadow-[inset_2px_0_0_var(--color-live)]',
        )}
      >
        <span className="min-w-0 text-xs whitespace-nowrap text-fg-subtle tabular-nums">
          {state === 'scheduled' || state === 'pending' ? (
            match.scheduledAt ? (
              <time dateTime={match.scheduledAt} className="flex flex-col leading-4">
                <span className="font-semibold text-fg-muted">{formatTime(match.scheduledAt)}</span>
                <span className="text-2xs">{formatWeekdayShort(match.scheduledAt)}</span>
              </time>
            ) : (
              'A definir'
            )
          ) : (
            <>
              {/* estreito: só ícone (tooltip + texto oculto); largo: rótulo curto inteiro, nunca truncado */}
              <MatchStatusPill match={match} myTeamId={myTeamId} now={now} iconOnly className="@xl:hidden" />
              <MatchStatusPill match={match} myTeamId={myTeamId} now={now} short className="@max-xl:hidden" />
            </>
          )}
        </span>
        <span className="flex min-w-0 items-center justify-end gap-2 text-right">
          {you('A') && <YouChip className="shrink-0" />}
          <span className={nameCls('A')}>{teamName(teamA)}</span>
          <TeamLogo team={teamA} size={24} />
        </span>
        <span className="flex items-center gap-1">
          <ScoreNum value={s ? s.A : null} lead={lead('A')} provisional={s?.provisional} className="min-w-[2ch] text-center" />
          <span className="text-fg-faint">–</span>
          <ScoreNum value={s ? s.B : null} lead={lead('B')} provisional={s?.provisional} className="min-w-[2ch] text-center" />
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo team={teamB} size={24} />
          <span className={nameCls('B')}>{teamName(teamB)}</span>
          {you('B') && <YouChip className="shrink-0" />}
        </span>
        <MdChip bestOf={match.bestOf} />
      </Link>
    </div>
  )
}

/* ───────── Linha com perspectiva (histórico do time) ───────── */

const outcomeChip: Record<Exclude<MatchOutcome, null>, { label: string; cls: string; title: string }> = {
  W: { label: 'V', cls: solid.win, title: 'Vitória' },
  L: { label: 'D', cls: 'bg-loss/20 text-loss-fg', title: 'Derrota' },
  D: { label: 'E', cls: tone.draw, title: 'Empate' },
  WO_W: { label: 'WO', cls: tone.neutral, title: 'Vitória por W.O.' },
  WO_L: { label: 'WO', cls: tone.neutral, title: 'Derrota por W.O.' },
}

function RowPerspective({ match, teamA, teamB, perspective, context, now, to, className }: MatchCardProps & { now: number; to: string; perspective: ID }) {
  const mine = sideOf(match, perspective)
  const oppSide: MatchSide = mine === 'B' ? 'A' : 'B'
  const opponent = oppSide === 'A' ? teamA : teamB
  const outcome = outcomeFor(match, perspective)
  const state = deriveMatchState(match, { myTeamId: perspective, now })
  const s = scoreOf(match)
  const my = s && mine ? s[mine] : null
  const their = s ? s[oppSide] : null
  const chip = outcome ? outcomeChip[outcome] : null
  const won = outcome === 'W' || outcome === 'WO_W'
  const meta = [context, match.scheduledAt ? formatMatchDateTime(match.scheduledAt) : null, bestOfLabel(match.bestOf)].filter(Boolean).join(' · ')
  const label = [
    chip ? chip.title : matchStatusMeta[match.status].label,
    `contra ${teamName(opponent)}`,
    my != null && their != null ? `${my} a ${their}` : null,
    context,
    match.scheduledAt ? formatDateTimeAccessible(match.scheduledAt) : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <Link
      to={to}
      viewTransition
      aria-label={label}
      className={cn(
        'flex min-h-16 min-w-0 items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 shadow-card transition-colors hover:bg-surface-3 active:bg-surface-3',
        state === 'live' && 'shadow-[inset_2px_0_0_var(--color-live)]',
        className,
      )}
    >
      {chip ? (
        <span title={chip.title} className={cn('grid size-7 shrink-0 place-items-center rounded-md font-score text-sm', chip.cls, chip.label === 'WO' && 'text-[11px]')}>
          {chip.label}
        </span>
      ) : (
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-white/6 text-fg-subtle">
          {state === 'live' ? <LiveDot /> : <span className="font-score text-sm">–</span>}
        </span>
      )}
      <TeamLogo team={opponent} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg">
          <span className="font-normal text-fg-subtle">vs </span>
          {teamName(opponent)}
        </span>
        <span className="block truncate text-xs text-fg-subtle">{meta}</span>
      </span>
      {my != null && their != null ? (
        <span className={cn('shrink-0 font-score text-score-sm tabular-nums', outcome ? (won ? 'text-win-fg' : outcome === 'D' ? 'text-draw-fg' : 'text-loss-fg') : 'text-fg-muted')}>
          {my}–{their}
        </span>
      ) : (
        <MatchStatusPill match={match} myTeamId={perspective} now={now} short className="shrink-0" />
      )}
    </Link>
  )
}

/* ───────── Card ───────── */

function ScoreBox({ value, state }: { value: number | null; state: 'win' | 'loss' | 'neutral' | 'provisional' }) {
  return (
    <span
      className={cn(
        'grid h-9 min-w-9 shrink-0 place-items-center rounded-lg px-1.5 font-score text-score-md',
        value == null && 'text-fg-faint',
        value != null && state === 'win' && 'bg-surface-4 text-fg',
        value != null && state === 'loss' && 'text-fg-subtle ring-1 ring-line ring-inset',
        value != null && state === 'neutral' && 'bg-surface-3 text-fg',
        value != null && state === 'provisional' && 'border border-dashed border-pending/50 text-fg-muted',
      )}
    >
      {value ?? '–'}
    </span>
  )
}

function CardVariant({ match, teamA, teamB, myTeamId, overline, deadline, action, highlight, now, to, className }: MatchCardProps & { now: number; to: string }) {
  const state = deriveMatchState(match, { myTeamId, now })
  const s = scoreOf(match)
  const w = winnerSide(match)
  const mySide = sideOf(match, myTeamId)
  const live = state === 'live'
  const disputed = state === 'disputed'
  const gcUrl = match.result?.matchUrl ?? match.lobby.gcRoomUrl
  const label = accessibleSummary(match, teamA, teamB, state)
  const variant = live ? 'live' : highlight ? 'highlight' : 'base'

  const row = (side: MatchSide) => {
    const t = side === 'A' ? teamA : teamB
    const loser = !!w && w !== side
    const meta = [t?.rank ? `#${t.rank}` : null, t?.elo != null ? `Elo ${formatNumber(t.elo)}` : null].filter(Boolean).join(' · ')
    const boxState = !s ? 'neutral' : s.provisional ? 'provisional' : w ? (loser ? 'loss' : 'win') : 'neutral'
    return (
      <span className="flex h-11 min-w-0 items-center gap-3">
        <TeamLogo team={t} size={32} />
        <span className={cn('min-w-0 truncate text-[15px]', loser ? 'font-medium text-fg-subtle' : 'font-semibold text-fg')}>{teamName(t)}</span>
        {mySide === side && <YouChip className="shrink-0" />}
        <span className="ms-auto flex shrink-0 items-center gap-3">
          {meta && <span className="text-xs text-fg-subtle tabular-nums @max-md:hidden">{meta}</span>}
          <ScoreBox value={s ? s[side] : null} state={boxState} />
        </span>
      </span>
    )
  }

  return (
    <article className={cardClasses({ variant, interactive: true }, cn('@container', className))}>
      {mySide && <span aria-hidden className="absolute inset-y-4 left-0 w-[3px] rounded-r-full bg-brand" />}
      <div className="mb-1 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-overline text-fg-subtle uppercase">{overline ?? `${match.label} · ${bestOfLabel(match.bestOf)}`}</p>
        <MatchStatusPill match={match} myTeamId={myTeamId} now={now} />
      </div>
      <Link to={to} viewTransition aria-label={label} className="block rounded-lg after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-offset-4">
        {row('A')}
        {row('B')}
      </Link>
      <div
        className={cn(
          'mt-3 flex min-h-5 items-center justify-between gap-3 border-t border-line pt-3 text-xs text-fg-muted',
          disputed && 'stripes-dispute -mx-1 rounded-b-lg px-1 pb-1',
        )}
      >
        <span className="min-w-0 truncate tabular-nums">
          {match.scheduledAt ? <time dateTime={match.scheduledAt}>{formatMatchDateTime(match.scheduledAt)}</time> : 'Data a definir'}
        </span>
        {deadline ? (
          <Countdown to={deadline.at} label={deadline.label} className="shrink-0" />
        ) : gcUrl ? (
          <a
            href={gcUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 inline-flex shrink-0 items-center gap-1 text-fg-muted hover:text-fg"
          >
            Partida na GamersClub
            <ExternalLink className="size-3.5" aria-hidden />
            <span className="sr-only">(abre em nova aba)</span>
          </a>
        ) : null}
      </div>
      {action && <div className="relative z-10 mt-3">{action}</div>}
    </article>
  )
}

/**
 * Partida em lista ou card (DESIGN §5.6 e Apêndice A). A linha troca entre empilhada e faixa por container
 * query (`@md` = 448px); o card inteiro é clicável por *stretched link* e os botões internos ficam por cima.
 */
export function MatchCard(props: MatchCardProps) {
  const clock = useNow(30_000)
  const now = props.now ?? clock
  const to = props.to ?? `/partidas/${props.match.id}`
  if ((props.variant ?? 'row') === 'card') return <CardVariant {...props} now={now} to={to} />
  if (props.perspective) return <RowPerspective {...props} perspective={props.perspective} now={now} to={to} />
  return <RowNeutral {...props} now={now} to={to} />
}
