import { useId, useMemo } from 'react'
import { Link } from 'react-router'
import { Check, X } from 'lucide-react'
import type { ID, Match, Stage, Team } from '@/domain/types'
import { computeStandings } from '@/domain/bracket'
import { LiveDot } from '@/components/ui/Badge'
import { StandingStatusPill } from '@/components/ui/StatusPill'
import { cn } from '@/lib/cn'
import { formatTime, formatWeekdayShort, plural } from '@/lib/format'
import { useNow } from '@/lib/hooks/useNow'
import { isLive, winnerSide } from '@/lib/match'
import { useMeasuredWidth } from './hooks'
import { matchStatusPhrase } from './labels'
import { MatchRow } from './MatchRow'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { isDoneMatch, officialScore, type Slot } from './utils'

export interface GslGroupProps {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  groupId: ID
  highlightTeamId?: ID | null
  now?: number | Date
  className?: string
}

export type GslPhaseKey = 'openingA' | 'openingB' | 'winners' | 'elimination' | 'decider'

const PHASE_NAME: Record<GslPhaseKey, string> = {
  openingA: 'Abertura 1',
  openingB: 'Abertura 2',
  winners: 'Vencedores',
  elimination: 'Eliminação',
  decider: 'Decisiva',
}

const PHASE_OF_NAME: Record<GslPhaseKey, string> = {
  openingA: 'da Abertura 1',
  openingB: 'da Abertura 2',
  winners: 'dos Vencedores',
  elimination: 'da Eliminação',
  decider: 'da Decisiva',
}

/** Fase de uma partida do grupo GSL (rodada 1 = aberturas; rodada 2 = vencedores/eliminação; 3 = decisiva). */
export function gslPhase(m: Pick<Match, 'round' | 'position' | 'side' | 'label'>): GslPhaseKey {
  if (m.round <= 1) return m.position === 0 ? 'openingA' : 'openingB'
  if (m.round === 2) return m.side === 'lower' || /elimina/i.test(m.label) ? 'elimination' : 'winners'
  return 'decider'
}

/** Texto do lado indefinido pela origem ("Vencedor da Abertura 1"). */
function placeholderFor(m: Match, slot: Slot, phaseById: Map<ID, GslPhaseKey>): string {
  const src = slot === 'A' ? m.sourceA : m.sourceB
  if (src?.matchId && (src.type === 'winner' || src.type === 'loser')) {
    const phase = phaseById.get(src.matchId)
    if (phase) return `${src.type === 'winner' ? 'Vencedor' : 'Perdedor'} ${PHASE_OF_NAME[phase]}`
  }
  if (src?.type === 'seed' && src.seed) return `Seed ${src.seed}`
  const phase = gslPhase(m)
  const fallback: Record<GslPhaseKey, Record<Slot, string>> = {
    openingA: { A: 'Seed 1', B: 'Seed 4' },
    openingB: { A: 'Seed 2', B: 'Seed 3' },
    winners: { A: 'Vencedor da Abertura 1', B: 'Vencedor da Abertura 2' },
    elimination: { A: 'Perdedor da Abertura 1', B: 'Perdedor da Abertura 2' },
    decider: { A: 'Perdedor dos Vencedores', B: 'Vencedor da Eliminação' },
  }
  return fallback[phase][slot]
}

/* geometria da mini-chave */
const W = 164
const GAP_X = 28
const META = 20
const ROW = 36
const CARD = META + ROW * 2
const MIN_TREE_WIDTH = W * 3 + GAP_X * 2

/**
 * Grupo GSL de 4 (DESIGN §5.10): mini-classificação de 1º a 4º e as 5 partidas. Com espaço, mini-chave em 3 colunas
 * (Aberturas → Vencedores e Eliminação → Decisiva); sem espaço, lista vertical por fase.
 */
export function GslGroup({ stage, matches, teams, groupId, highlightTeamId, now, className }: GslGroupProps) {
  const uid = useId().replace(/:/g, '')
  const clock = useNow(30_000)
  const nowMs = now == null ? clock : typeof now === 'number' ? now : now.getTime()
  const group = stage.groups.find((g) => g.id === groupId)
  const name = group?.name ?? 'Grupo'
  const own = useMemo(() => matches.filter((m) => m.stageId === stage.id && m.groupId === groupId), [matches, stage.id, groupId])
  const rows = useMemo(() => computeStandings(stage, own, groupId), [stage, own, groupId])
  const byPhase = useMemo(() => {
    const map = new Map<GslPhaseKey, Match>()
    for (const m of own) map.set(gslPhase(m), m)
    return map
  }, [own])
  const phaseById = useMemo(() => new Map(own.map((m) => [m.id, gslPhase(m)] as const)), [own])
  const [measureRef, width] = useMeasuredWidth<HTMLDivElement>()
  const advance = stage.config.advancePerGroup > 0 ? stage.config.advancePerGroup : 1
  const done = own.filter(isDoneMatch).length
  const placeholders = (m: Match) => ({ A: placeholderFor(m, 'A', phaseById), B: placeholderFor(m, 'B', phaseById) })

  // posições definitivas: as do GSL só existem quando a partida que as decide acaba
  const settled = new Map<ID, number>()
  const winners = byPhase.get('winners')
  const decider = byPhase.get('decider')
  const elimination = byPhase.get('elimination')
  if (winners && isDoneMatch(winners) && winners.result?.winnerId) settled.set(winners.result.winnerId, 1)
  if (decider && isDoneMatch(decider) && decider.result?.winnerId) {
    settled.set(decider.result.winnerId, 2)
    const loser = decider.teamAId === decider.result.winnerId ? decider.teamBId : decider.teamAId
    if (loser) settled.set(loser, 3)
  }
  if (elimination && isDoneMatch(elimination) && elimination.result?.winnerId) {
    const loser = elimination.teamAId === elimination.result.winnerId ? elimination.teamBId : elimination.teamAId
    if (loser) settled.set(loser, 4)
  }

  return (
    <section aria-labelledby={`${uid}-title`} className={cn('min-w-0 rounded-2xl bg-surface-2 p-4 shadow-card', className)}>
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id={`${uid}-title`} className="font-heading text-h3">
          {name}
        </h3>
        <p className="text-xs text-fg-subtle tabular-nums">
          {own.length ? (done === own.length ? 'Encerrado' : `${done} de ${plural(own.length, 'jogo', 'jogos')}`) : 'A sortear'}
        </p>
      </header>

      {/* mini-classificação */}
      <ol aria-label={`Classificação do ${name}`} className="mb-4 grid gap-1">
        {rows.map((r) => {
          const team = teams[r.teamId]
          const place = settled.get(r.teamId)
          const mine = r.teamId === highlightTeamId
          const status = place != null ? (place <= advance ? 'advanced' : 'eliminated') : r.status === 'eliminated' ? 'eliminated' : null
          return (
            <li
              key={r.teamId}
              className={cn(
                'flex h-10 items-center gap-2 rounded-lg px-2',
                mine ? 'bg-brand/8 ring-1 ring-brand/40 ring-inset' : status === 'advanced' ? 'bg-win/[0.06]' : 'bg-white/[0.02]',
              )}
            >
              <span className={cn('w-6 shrink-0 text-xs font-semibold tabular-nums', place != null ? 'text-fg-muted' : 'text-fg-faint')}>
                {place != null ? `${place}º` : '–'}
                {place == null && <span className="sr-only">posição a definir</span>}
              </span>
              {team ? <TeamLogo team={team} size={24} /> : <span aria-hidden className="size-6 rounded-[22%] border border-dashed border-white/20" />}
              <Link
                to={`/times/${r.teamId}`}
                className={cn(
                  'min-w-0 flex-1 truncate text-[13px] font-semibold hover:underline',
                  mine ? 'text-brand-soft' : status === 'eliminated' ? 'text-fg-subtle' : 'text-fg',
                )}
              >
                {team?.name ?? 'Time removido'}
                {mine && <span className="sr-only"> (seu time)</span>}
              </Link>
              <span className="w-10 shrink-0 text-end font-score text-xs text-fg-muted tabular-nums">
                <span className="sr-only">Campanha </span>
                {r.wins}-{r.losses}
              </span>
              <span className="hidden w-[6.5rem] shrink-0 justify-end xs:flex">
                {status && <StandingStatusPill status={status} />}
              </span>
              {status && (
                <span className="flex shrink-0 xs:hidden">
                  {status === 'advanced' ? (
                    <Check className="size-4 text-win-fg" strokeWidth={2.5} aria-hidden />
                  ) : (
                    <X className="size-4 text-loss-fg" strokeWidth={2.5} aria-hidden />
                  )}
                  <span className="sr-only">{status === 'advanced' ? 'classificado' : 'eliminado'}</span>
                </span>
              )}
            </li>
          )
        })}
      </ol>

      <div ref={measureRef} className="min-w-0">
        {width >= MIN_TREE_WIDTH ? (
          <GslTree byPhase={byPhase} teams={teams} now={nowMs} groupName={name} myTeamId={highlightTeamId} placeholders={placeholders} />
        ) : width > 0 ? (
          <div className="grid gap-4">
            {(
              [
                ['Abertura', ['openingA', 'openingB']],
                ['Vencedores', ['winners']],
                ['Eliminação', ['elimination']],
                ['Decisiva', ['decider']],
              ] as const
            ).map(([title, phases]) => {
              const list = phases.map((p) => byPhase.get(p)).filter((m): m is Match => !!m)
              if (!list.length) return null
              return (
                <section key={title} aria-label={`${name}: ${title}`}>
                  <h4 className="mb-2 text-overline text-fg-subtle uppercase">{title}</h4>
                  <ol className="grid gap-2">
                    {list.map((m) => (
                      <li key={m.id}>
                        <MatchRow
                          match={m}
                          teams={teams}
                          now={nowMs}
                          context={`${name}, ${PHASE_NAME[gslPhase(m)]}`}
                          myTeamId={highlightTeamId}
                          placeholders={placeholders(m)}
                        />
                      </li>
                    ))}
                  </ol>
                </section>
              )
            })}
          </div>
        ) : null}
      </div>

      <p className="mt-3 text-2xs text-fg-subtle">
        Vencedor do jogo dos Vencedores é o 1º; a Decisiva define o 2º. {advance >= 2 ? 'Os dois primeiros avançam.' : 'Só o 1º avança.'}
      </p>
    </section>
  )
}

/* ───────── mini-chave ───────── */

interface GslTreeProps {
  byPhase: Map<GslPhaseKey, Match>
  teams: Record<ID, Team>
  now: number
  groupName: string
  myTeamId?: ID | null
  placeholders: (m: Match) => Record<Slot, string>
}

function GslTree({ byPhase, teams, now, groupName, myTeamId, placeholders }: GslTreeProps) {
  const x = (col: number) => col * (W + GAP_X)
  const pos: Record<GslPhaseKey, { x: number; y: number }> = {
    openingA: { x: x(0), y: 0 },
    openingB: { x: x(0), y: CARD + 24 },
    winners: { x: x(1), y: (CARD + 24) / 2 },
    elimination: { x: x(1), y: 2 * (CARD + 24) + 28 },
    decider: { x: x(2), y: 0 },
  }
  pos.decider.y = (pos.winners.y + pos.elimination.y) / 2
  const height = pos.elimination.y + CARD
  const width = x(2) + W
  const mid = (p: { y: number }) => p.y + META + ROW
  const right = (p: { x: number }) => p.x + W

  const done = (k: GslPhaseKey) => {
    const m = byPhase.get(k)
    return !!m && isDoneMatch(m)
  }
  const line = (traveled: boolean) => (traveled ? 'stroke-white/24' : 'stroke-white/12')
  const elbow = (from: GslPhaseKey, to: GslPhaseKey, entryY: number) => {
    const a = pos[from]
    const b = pos[to]
    const x1 = right(a)
    const y1 = mid(a)
    const x2 = b.x
    const xm = x1 + GAP_X / 2
    return `M${x1} ${y1} H${xm} V${entryY} H${x2}`
  }
  const winnersMid = mid(pos.winners)
  const deciderMid = mid(pos.decider)

  const phases: GslPhaseKey[] = ['openingA', 'openingB', 'winners', 'elimination', 'decider']

  return (
    <div className="relative overflow-x-auto overscroll-x-contain">
      <div className="relative" style={{ width, height: height + 8 }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0" width={width} height={height} fill="none" strokeWidth={2}>
          <path className={line(done('openingA'))} d={elbow('openingA', 'winners', winnersMid - 10)} />
          <path className={line(done('openingB'))} d={elbow('openingB', 'winners', winnersMid + 10)} />
          <path className={line(done('elimination'))} d={elbow('elimination', 'decider', deciderMid + 10)} />
          <path className={cn(line(done('winners')), '[stroke-dasharray:4_4]')} d={elbow('winners', 'decider', deciderMid - 10)} />
        </svg>
        <span
          className="absolute text-3xs font-bold tracking-[0.08em] text-fg-subtle uppercase"
          style={{ left: pos.elimination.x, top: pos.elimination.y - 22 }}
        >
          Perdedores das aberturas
        </span>
        <ol aria-label={`${groupName}: partidas`}>
          {phases.map((k) => {
            const m = byPhase.get(k)
            if (!m) return null
            return (
              <li key={k} className="absolute" style={{ left: pos[k].x, top: pos[k].y, width: W }}>
                <GslCard match={m} phase={k} teams={teams} now={now} groupName={groupName} myTeamId={myTeamId} placeholders={placeholders(m)} />
              </li>
            )
          })}
        </ol>
      </div>
      <p className="mt-1 flex items-center gap-2 text-2xs text-fg-subtle">
        <svg aria-hidden width="20" height="4" className="shrink-0">
          <path d="M0 2H20" className="stroke-white/40 [stroke-dasharray:4_4]" strokeWidth={2} />
        </svg>
        Perdedor do jogo dos Vencedores vai para a Decisiva
      </p>
    </div>
  )
}

function GslCard({
  match: m,
  phase,
  teams,
  now,
  groupName,
  myTeamId,
  placeholders,
}: {
  match: Match
  phase: GslPhaseKey
  teams: Record<ID, Team>
  now: number
  groupName: string
  myTeamId?: ID | null
  placeholders: Record<Slot, string>
}) {
  const live = isLive(m, now)
  const won = winnerSide(m)
  const score = officialScore(m)
  const walkover = m.status === 'walkover' || m.result?.source === 'walkover'
  const nameOf = (slot: Slot) => {
    const id = slot === 'A' ? m.teamAId : m.teamBId
    return id ? (teams[id]?.name ?? 'Time removido') : placeholders[slot]
  }
  const spoken = (slot: Slot) => {
    const v = score ? (slot === 'A' ? score.a : score.b) : null
    const id = slot === 'A' ? m.teamAId : m.teamBId
    return `${nameOf(slot)}${v != null && !walkover ? ` ${v}` : ''}${id && id === myTeamId ? ' (seu time)' : ''}`
  }
  const label = `${groupName}, ${PHASE_NAME[phase]}: ${spoken('A')}, ${spoken('B')}, ${matchStatusPhrase(m, now)}`
  const bar = live ? 'bg-live' : m.status === 'checkin' || m.status === 'awaiting_confirmation' ? 'bg-brand' : m.status === 'disputed' ? 'bg-dispute' : null

  return (
    <>
      <div className="flex h-5 items-center gap-1.5 px-1 text-2xs text-fg-subtle">
        <span className="font-semibold text-fg-muted">{PHASE_NAME[phase]}</span>
        <span className="ms-auto truncate tabular-nums">
          {live ? (
            <span className="inline-flex items-center gap-1 font-semibold text-live-fg">
              <LiveDot />
              Ao vivo
            </span>
          ) : m.scheduledAt ? (
            `${formatWeekdayShort(m.scheduledAt)} ${formatTime(m.scheduledAt)}`
          ) : null}
        </span>
      </div>
      <Link
        to={`/partidas/${m.id}`}
        viewTransition
        aria-label={label}
        className={cn(
          'relative block overflow-hidden rounded-xl bg-surface-3 shadow-card transition-shadow duration-150 pointer-fine:hover:shadow-card-hover focus-visible:outline-offset-2',
          m.status === 'disputed' && 'stripes-dispute',
          'forced-colors:border forced-colors:border-[CanvasText]',
        )}
      >
        {bar && <span aria-hidden className={cn('absolute inset-y-0 left-0 z-[1] w-0.5', bar)} />}
        {(['A', 'B'] as const).map((slot) => {
          const id = slot === 'A' ? m.teamAId : m.teamBId
          const team = id ? teams[id] : undefined
          const isWinner = won === slot
          const isLoser = won != null && won !== slot
          const v = score ? (slot === 'A' ? score.a : score.b) : null
          const mine = !!id && id === myTeamId
          return (
            <span
              key={slot}
              className={cn(
                'relative flex h-9 items-center gap-2 px-2.5',
                slot === 'B' && 'border-t border-line',
                mine ? 'bg-brand/8' : isWinner ? 'bg-surface-4' : null,
              )}
            >
              {mine && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-r-full bg-brand" />}
              {team ? (
                <TeamLogo team={team} size={20} />
              ) : (
                <span aria-hidden className="size-5 shrink-0 rounded-[22%] border border-dashed border-white/20" />
              )}
              <span
                title={nameOf(slot)}
                className={cn(
                  'min-w-0 flex-1 truncate',
                  !team ? 'text-2xs text-fg-subtle italic' : 'text-[13px]',
                  team && (isWinner ? 'font-semibold text-fg' : isLoser ? 'font-medium text-fg-subtle' : 'font-medium text-fg'),
                )}
              >
                {nameOf(slot)}
              </span>
              {!team ? null : walkover && isLoser ? (
                <abbr
                  title="Walkover: vitória por ausência do adversário"
                  className="grid h-5 shrink-0 place-items-center rounded-sm bg-white/6 px-1 text-3xs font-bold text-neutral-fg no-underline"
                >
                  W.O.
                </abbr>
              ) : (
                <span
                  className={cn(
                    'grid h-6 w-7 shrink-0 place-items-center rounded-md font-score text-score-sm',
                    v == null ? 'text-fg-faint' : isWinner ? 'bg-brand/14 text-brand-soft' : 'text-fg-subtle',
                  )}
                >
                  {v ?? '–'}
                </span>
              )}
            </span>
          )
        })}
      </Link>
    </>
  )
}
