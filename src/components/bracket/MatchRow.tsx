import { Link } from 'react-router'
import type { ID, Match, Team } from '@/domain/types'
import { LiveDot, MdChip } from '@/components/ui/Badge'
import { MatchStatusPill } from '@/components/ui/StatusPill'
import { cn } from '@/lib/cn'
import { formatDateShort, formatMatchDateTime, formatTime, formatWeekdayShort } from '@/lib/format'
import { isLive, winnerSide } from '@/lib/match'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { matchStatusPhrase } from './labels'
import { officialScore, type Slot } from './utils'

export interface MatchRowProps {
  match: Match
  teams: Record<ID, Team>
  now: number
  /** Contexto para leitores de tela: "Grupo A, rodada 2". */
  context: string
  myTeamId?: ID | null
  /** Texto do lado ainda indefinido ("Vencedor da Abertura 1"). Padrão: "A definir". */
  placeholders?: Partial<Record<Slot, string>>
  className?: string
}

const PILL_STATUSES = new Set(['checkin', 'ready', 'awaiting_confirmation', 'disputed', 'walkover', 'cancelled'])
const WO_TITLE = 'Walkover: vitória por ausência do adversário'

interface SideView {
  slot: Slot
  team: Team | undefined
  teamId: ID | null
  name: string
  score: number | null
  winner: boolean
  loser: boolean
  woLoser: boolean
  mine: boolean
}

/**
 * Linha de partida para listas de grupo, suíço e GSL (DESIGN §5.6 `MatchCard row`):
 * empilhada abaixo de 448px de container e em faixa (padrão HLTV) a partir daí.
 */
export function MatchRow({ match: m, teams, now, context, myTeamId, placeholders, className }: MatchRowProps) {
  const score = officialScore(m)
  const won = winnerSide(m)
  const live = isLive(m, now)
  const walkover = m.status === 'walkover' || m.result?.source === 'walkover'
  const pill = !live && PILL_STATUSES.has(m.status)

  const side = (slot: Slot): SideView => {
    const teamId = slot === 'A' ? m.teamAId : m.teamBId
    const team = teamId ? teams[teamId] : undefined
    const name = teamId ? (team?.name ?? 'Time removido') : (placeholders?.[slot] ?? 'A definir')
    return {
      slot,
      team,
      teamId,
      name,
      score: score ? (slot === 'A' ? score.a : score.b) : null,
      winner: won === slot,
      loser: won != null && won !== slot,
      woLoser: walkover && won != null && won !== slot && !!teamId,
      mine: !!teamId && teamId === myTeamId,
    }
  }
  const a = side('A')
  const b = side('B')
  const involvesMe = a.mine || b.mine

  const spoken = (s: SideView) =>
    `${s.name}${s.score != null && !walkover ? ` ${s.score}` : ''}${s.mine ? ' (seu time)' : ''}`
  let status = matchStatusPhrase(m, now)
  if (walkover && won) status = `vitória de ${(won === 'A' ? a : b).name} por W.O.`
  const ariaLabel = `${context}: ${spoken(a)}, ${spoken(b)}, ${status}`

  const nameClass = (s: SideView) =>
    cn(
      'min-w-0 truncate text-[13px]',
      !s.teamId ? 'italic text-fg-subtle' : s.winner ? 'font-semibold text-fg' : s.loser ? 'font-medium text-fg-subtle' : 'font-medium text-fg',
    )
  const scoreClass = (s: SideView) =>
    cn('font-score text-score-sm', s.score == null ? 'text-fg-faint' : s.loser ? 'text-fg-subtle' : 'text-fg')

  const logo = (s: SideView, size: number) =>
    s.team ? (
      <TeamLogo team={s.team} size={size} />
    ) : (
      <span
        aria-hidden
        className="shrink-0 rounded-[22%] border border-dashed border-white/20"
        style={{ width: size, height: size }}
      />
    )

  const woChip = (
    <abbr
      title={WO_TITLE}
      className="inline-grid h-5 shrink-0 place-items-center rounded-sm bg-white/6 px-1 text-3xs font-bold text-neutral-fg no-underline ring-1 ring-white/10 ring-inset"
    >
      W.O.
    </abbr>
  )

  // empilhada: hora + dia da semana (a data completa fica no title e no aria-label)
  const when = m.scheduledAt ? (
    <>
      <time dateTime={m.scheduledAt} title={formatMatchDateTime(m.scheduledAt)} className="font-semibold text-fg-muted">
        {formatTime(m.scheduledAt)}
      </time>
      <span>{formatWeekdayShort(m.scheduledAt)}</span>
    </>
  ) : (
    <span>Sem data</span>
  )

  const liveStacked = (
    <span className="flex flex-col items-start gap-1 text-2xs font-semibold whitespace-nowrap text-live-fg">
      <LiveDot />
      Ao vivo
    </span>
  )

  const liveTag = (
    <span className="inline-flex items-center gap-1 text-2xs font-semibold whitespace-nowrap text-live-fg">
      <LiveDot />
      Ao vivo
    </span>
  )

  const myBar = involvesMe ? <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-r-full bg-brand" /> : null
  const frame = cn(
    'relative rounded-xl bg-surface-2 shadow-card transition-colors duration-150 hover:bg-surface-3 active:bg-surface-3 focus-visible:outline-offset-2',
    m.status === 'disputed' && 'stripes-dispute',
    live && 'ring-1 ring-live/40 ring-inset',
    m.status === 'cancelled' && 'opacity-70',
    'forced-colors:border forced-colors:border-[CanvasText]',
  )
  const to = `/partidas/${m.id}`

  return (
    <div className={cn('@container', className)}>
      {/* empilhada (< 448px de container) */}
      <Link
        to={to}
        viewTransition
        aria-label={ariaLabel}
        className={cn(frame, 'grid min-h-16 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2 @md:hidden')}
      >
        {myBar}
        <span className="flex flex-col items-start gap-0.5 border-e border-line pe-2 text-xs text-fg-subtle tabular-nums">
          {live ? liveStacked : when}
        </span>
        <span className="grid gap-1">
          {[a, b].map((s) => (
            <span key={s.slot} className="flex items-center gap-2">
              {logo(s, 20)}
              <span className={cn(nameClass(s), 'flex-1')}>{s.name}</span>
              {s.woLoser ? woChip : <span className={cn(scoreClass(s), 'w-[2ch] text-end')}>{s.score ?? ''}</span>}
            </span>
          ))}
        </span>
        <span className="flex flex-col items-end gap-1">
          {pill && <MatchStatusPill match={m} myTeamId={myTeamId} now={now} short />}
          <MdChip bestOf={m.bestOf} />
        </span>
      </Link>

      {/* faixa (≥ 448px de container) */}
      <Link
        to={to}
        viewTransition
        aria-label={ariaLabel}
        className={cn(
          frame,
          'hidden h-14 grid-cols-[6.5rem_minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 px-3 @md:grid',
        )}
      >
        {myBar}
        <span className="flex min-w-0 flex-col items-start text-xs text-fg-subtle tabular-nums">
          {live ? (
            liveTag
          ) : pill ? (
            <MatchStatusPill match={m} myTeamId={myTeamId} now={now} short />
          ) : m.scheduledAt ? (
            <>
              <time dateTime={m.scheduledAt} className="font-semibold text-fg-muted">
                {formatTime(m.scheduledAt)}
              </time>
              <span className="text-2xs">
                {formatWeekdayShort(m.scheduledAt)} {formatDateShort(m.scheduledAt)}
              </span>
            </>
          ) : (
            <span>Sem data</span>
          )}
        </span>
        <span className="flex min-w-0 items-center justify-end gap-2 text-right">
          <span className={nameClass(a)}>{a.name}</span>
          {logo(a, 24)}
        </span>
        <span className="flex items-center justify-center gap-1">
          {walkover ? (
            woChip
          ) : (
            <>
              <span className={cn(scoreClass(a), 'min-w-[2ch] text-center')}>{a.score ?? ''}</span>
              <span aria-hidden className="font-score text-score-sm text-fg-faint">
                {score ? '–' : 'vs'}
              </span>
              <span className={cn(scoreClass(b), 'min-w-[2ch] text-center')}>{b.score ?? ''}</span>
            </>
          )}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          {logo(b, 24)}
          <span className={nameClass(b)}>{b.name}</span>
        </span>
        <MdChip bestOf={m.bestOf} />
      </Link>
    </div>
  )
}
