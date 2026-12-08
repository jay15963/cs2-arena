import { useId, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { Check, LayoutGrid, Table2, X } from 'lucide-react'
import type { ID, Match, Stage, StandingRow, Team } from '@/domain/types'
import { computeStandings } from '@/domain/bracket'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/cn'
import { formatSigned, plural } from '@/lib/format'
import { useNow } from '@/lib/hooks/useNow'
import { isLive, winnerSide } from '@/lib/match'
import { matchStatusPhrase } from './labels'
import { buildSwissData, type SwissData, type SwissFinish, type SwissPool } from './swiss'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { isByeMatch, isDoneMatch, officialScore } from './utils'

export interface SwissBoardProps {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  highlightTeamId?: ID | null
  now?: number | Date
  /** Visualização inicial (padrão: "visual"). */
  defaultView?: SwissView
  className?: string
}

export type SwissView = 'visual' | 'table'

/**
 * Suíço (DESIGN §5.10): "Visual" com uma coluna por rodada e pools por campanha (estilo HLTV), mais Classificados
 * e Eliminados; "Tabela" com V-D, saldo e o resultado de cada rodada (estilo Liquipedia).
 */
export function SwissBoard({ stage, matches, teams, highlightTeamId, now, defaultView = 'visual', className }: SwissBoardProps) {
  const [view, setView] = useState<SwissView>(defaultView)
  const clock = useNow(30_000)
  const nowMs = now == null ? clock : typeof now === 'number' ? now : now.getTime()
  const own = useMemo(() => matches.filter((m) => m.stageId === stage.id), [matches, stage.id])
  const data = useMemo(() => buildSwissData(stage, own), [stage, own])
  const rows = useMemo(() => computeStandings(stage, own), [stage, own])
  const { wins: W, losses: L } = data.targets

  return (
    <div className={cn('@container min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <SegmentedControl
          label="Visualização do suíço"
          value={view}
          onChange={setView}
          options={[
            { value: 'visual', label: 'Visual', icon: LayoutGrid },
            { value: 'table', label: 'Tabela', icon: Table2 },
          ]}
        />
        <p className="text-xs text-fg-subtle">
          {plural(W, 'vitória classifica', 'vitórias classificam')} · {plural(L, 'derrota elimina', 'derrotas eliminam')}
        </p>
      </div>
      {view === 'visual' ? (
        <SwissVisual data={data} teams={teams} now={nowMs} myTeamId={highlightTeamId} />
      ) : (
        <SwissTable stage={stage} data={data} rows={rows} matches={own} teams={teams} myTeamId={highlightTeamId} />
      )}
    </div>
  )
}

/* ───────── Visual ───────── */

function SwissVisual({ data, teams, now, myTeamId }: { data: SwissData; teams: Record<ID, Team>; now: number; myTeamId?: ID | null }) {
  const uid = useId().replace(/:/g, '')
  const cols = data.rounds.length
  const style = { '--cols': cols } as CSSProperties
  return (
    <div className="rounded-2xl bg-surface-2 p-3 shadow-card">
      <div className="grid gap-4 @6xl:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative -mx-3 overflow-x-auto overscroll-x-contain px-3 scrollbar-none">
          <div
            style={style}
            className="grid grid-cols-[repeat(var(--cols),minmax(3rem,1fr))] gap-1.5 @3xl:grid-cols-[repeat(var(--cols),minmax(8.75rem,1fr))] @3xl:gap-2"
          >
            {data.rounds.map((r) => (
              <section key={r.round} aria-labelledby={`${uid}-r${r.round}`} className="flex min-w-0 flex-col gap-2">
                <h4
                  id={`${uid}-r${r.round}`}
                  className="flex h-6 items-center justify-center rounded-sm bg-white/4 text-2xs font-bold tracking-[0.06em] text-fg-muted uppercase"
                >
                  <span aria-hidden>R{r.round}</span>
                  <span className="sr-only">Rodada {r.round}</span>
                </h4>
                {r.pools
                  .filter((p) => p.matches.length > 0 || p.placeholders > 0)
                  .map((p) => (
                    <Pool key={p.key} pool={p} round={r.round} teams={teams} now={now} myTeamId={myTeamId} />
                  ))}
              </section>
            ))}
          </div>
        </div>
        <div className="grid gap-3 @md:grid-cols-2 @6xl:grid-cols-1 @6xl:content-start">
          <FinishList kind="qualified" items={data.qualified} teams={teams} myTeamId={myTeamId} />
          <FinishList kind="eliminated" items={data.eliminated} teams={teams} myTeamId={myTeamId} />
        </div>
      </div>
      <SwissLegend />
    </div>
  )
}

function Pool({ pool, round, teams, now, myTeamId }: { pool: SwissPool; round: number; teams: Record<ID, Team>; now: number; myTeamId?: ID | null }) {
  const pending = pool.placeholders
  return (
    <div className="flex flex-col gap-1">
      <p className="text-center text-3xs leading-4 font-bold text-fg-subtle tabular-nums">
        <span className="sr-only">Recorde </span>
        {pool.key}
      </p>
      <ul className="flex flex-col gap-1" aria-label={`Recorde ${pool.key}`}>
        {pool.matches.map((m) => (
          <li key={m.id}>
            <SwissTile match={m} round={round} teams={teams} now={now} myTeamId={myTeamId} />
          </li>
        ))}
        {pending > 0 && (
          <li className="flex flex-col gap-1">
            <span className="sr-only">{plural(pending, 'partida a definir', 'partidas a definir')}</span>
            {Array.from({ length: pending }, (_, i) => (
              <span
                key={i}
                aria-hidden
                className="flex h-[30px] items-center justify-center gap-1 rounded-sm border border-dashed border-white/10 @3xl:h-10"
              >
                <span className="size-5 rounded-full ring-1 ring-white/10 xs:size-[22px]" />
                <span className="size-5 rounded-full ring-1 ring-white/10 xs:size-[22px]" />
              </span>
            ))}
          </li>
        )}
      </ul>
    </div>
  )
}

function SwissTile({ match: m, round, teams, now, myTeamId }: { match: Match; round: number; teams: Record<ID, Team>; now: number; myTeamId?: ID | null }) {
  const live = isLive(m, now)
  const won = winnerSide(m)
  const score = officialScore(m)
  const bye = isByeMatch(m)
  const mine = !!myTeamId && (m.teamAId === myTeamId || m.teamBId === myTeamId)
  const name = (id: ID | null) => (id ? (teams[id]?.name ?? 'Time removido') : 'A definir')

  let label: string
  if (bye) {
    label = `Rodada ${round}, ${name(m.teamAId ?? m.teamBId)}: folga, vitória sem jogo`
  } else if (score && m.status !== 'walkover') {
    label = `Rodada ${round}, ${name(m.teamAId)} ${score.a} a ${score.b} ${name(m.teamBId)}`
  } else {
    label = `Rodada ${round}, ${name(m.teamAId)} contra ${name(m.teamBId)}, ${matchStatusPhrase(m, now)}`
  }
  if (mine) label += ' (seu time)'

  const side = (slot: 'A' | 'B') => {
    const id = slot === 'A' ? m.teamAId : m.teamBId
    const team = id ? teams[id] : undefined
    const winner = won === slot
    const loser = won != null && won !== slot
    const circle = cn(
      'grid size-5 shrink-0 place-items-center rounded-full xs:size-[22px] @3xl:size-7',
      winner ? 'bg-win/20 ring-2 ring-win' : loser ? null : 'ring-1 ring-white/15',
    )
    if (!team) {
      return (
        <span className={cn('flex items-center gap-1.5', slot === 'B' && 'flex-row-reverse')}>
          <span className={cn(circle, 'border border-dashed border-white/15')} />
          {bye && <span className="hidden text-3xs font-bold text-fg-subtle uppercase @3xl:inline">Folga</span>}
        </span>
      )
    }
    return (
      <span className={cn('flex min-w-0 items-center gap-1.5', slot === 'B' && 'flex-row-reverse')}>
        <span className={circle}>
          <span className={cn('flex', loser && 'opacity-45 grayscale')}>
            <span className="flex @3xl:hidden">
              <TeamLogo team={team} size={16} />
            </span>
            <span className="hidden @3xl:flex">
              <TeamLogo team={team} size={20} />
            </span>
          </span>
        </span>
        <span
          className={cn(
            'hidden truncate text-2xs font-semibold @3xl:inline',
            loser ? 'text-fg-subtle' : team.id === myTeamId ? 'text-brand-soft' : 'text-fg',
          )}
        >
          {team.tag}
        </span>
      </span>
    )
  }

  const tile = cn(
    'relative flex h-[30px] items-center justify-center gap-1 rounded-sm bg-surface-3 px-0.5 @3xl:h-10 @3xl:justify-between @3xl:px-1.5',
    'transition-colors duration-150 hover:bg-surface-4 focus-visible:outline-offset-1',
    live ? 'ring-1 ring-live' : mine ? 'ring-1 ring-brand/60' : null,
    m.status === 'disputed' && 'stripes-dispute',
  )
  const body = (
    <>
      {side('A')}
      {side('B')}
      {live && (
        <span aria-hidden className="absolute -top-1 -right-1 flex size-2.5">
          <span className="absolute inline-flex size-full animate-live-ping rounded-full bg-live opacity-75 motion-reduce:hidden" />
          <span className="relative inline-flex size-2.5 rounded-full bg-live" />
        </span>
      )}
    </>
  )
  if (bye) {
    return (
      <span role="img" aria-label={label} className={tile}>
        {body}
      </span>
    )
  }
  return (
    <Link to={`/partidas/${m.id}`} viewTransition aria-label={label} title={label} className={tile}>
      {body}
    </Link>
  )
}

function FinishList({ kind, items, teams, myTeamId }: { kind: 'qualified' | 'eliminated'; items: SwissFinish[]; teams: Record<ID, Team>; myTeamId?: ID | null }) {
  const q = kind === 'qualified'
  const Icon = q ? Check : X
  return (
    <section
      aria-label={q ? 'Classificados' : 'Eliminados'}
      className={cn('rounded-xl p-2.5', q ? 'bg-win/10 ring-1 ring-win/30 ring-inset' : 'bg-loss/10 ring-1 ring-loss/30 ring-inset')}
    >
      <h4 className={cn('mb-2 flex items-center gap-1.5 text-2xs font-bold tracking-[0.06em] uppercase', q ? 'text-win-fg' : 'text-loss-fg')}>
        <Icon className="size-3.5" strokeWidth={2.5} aria-hidden />
        {q ? 'Classificados' : 'Eliminados'}
        <span className="ms-auto font-score text-xs tabular-nums">{items.length}</span>
      </h4>
      {items.length ? (
        <ul className="grid grid-cols-2 gap-1 @md:grid-cols-3 @6xl:grid-cols-2">
          {items.map((f) => {
            const team = teams[f.teamId]
            const mine = f.teamId === myTeamId
            return (
              <li key={f.teamId} className={cn('flex h-8 items-center gap-1.5 rounded-md bg-bg/40 px-1.5', mine && 'ring-1 ring-brand/60 ring-inset')}>
                {team && <TeamLogo team={team} size={20} />}
                <span className={cn('min-w-0 flex-1 truncate text-xs font-semibold', mine ? 'text-brand-soft' : 'text-fg')}>
                  {team?.tag ?? '—'}
                  <span className="sr-only">
                    {team ? ` ${team.name}` : ''}
                    {mine ? ' (seu time)' : ''}, recorde
                  </span>
                </span>
                <span className="font-score text-xs text-fg-muted tabular-nums">
                  {f.wins}-{f.losses}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-xs text-fg-subtle">{q ? 'Ninguém classificado ainda.' : 'Ninguém eliminado ainda.'}</p>
      )}
    </section>
  )
}

function SwissLegend() {
  return (
    <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-fg-subtle" aria-label="Legenda">
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-full bg-win/20 ring-2 ring-win" />
        Venceu (anel)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-full bg-surface-4 opacity-45" />
        Perdeu (apagado)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-full ring-1 ring-white/15" />A jogar
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-2 rounded-full bg-live" />
        Ao vivo
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-5 rounded-sm border border-dashed border-white/15" />
        Partida a definir
      </li>
    </ul>
  )
}

/* ───────── Tabela ───────── */

function SwissTable({
  stage,
  data,
  rows,
  matches,
  teams,
  myTeamId,
}: {
  stage: Stage
  data: SwissData
  rows: StandingRow[]
  matches: Match[]
  teams: Record<ID, Team>
  myTeamId?: ID | null
}) {
  const unit = stage.config.bestOf === 1 ? 'rounds' : 'mapas'
  const roundNumbers = data.rounds.map((r) => r.round)
  const byTeamRound = useMemo(() => {
    const map = new Map<string, Match>()
    for (const m of matches) {
      for (const id of [m.teamAId, m.teamBId]) if (id) map.set(`${id}:${m.round}`, m)
    }
    return map
  }, [matches])

  const th = 'h-9 bg-surface-3 text-3xs font-bold tracking-[0.06em] text-fg-subtle uppercase'
  const sticky = 'sticky z-[1]'

  return (
    <div className="relative overflow-hidden rounded-2xl bg-surface-2 shadow-card">
      <div className="relative overflow-x-auto overscroll-x-contain" role="region" aria-label="Tabela do suíço" tabIndex={0}>
        <table className="w-full min-w-max border-collapse text-sm">
          <caption className="sr-only">
            Classificação do suíço: vitórias e derrotas, saldo de {unit} e o resultado de cada rodada.
          </caption>
          <thead>
            <tr>
              <th scope="col" className={cn(th, sticky, 'left-0 w-9 ps-3 text-start')}>
                <abbr title="Posição" className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className={cn(th, sticky, 'left-9 min-w-36 px-2 text-start shadow-[1px_0_0_var(--color-line)]')}>
                Time
              </th>
              <th scope="col" className={cn(th, 'w-14 px-2 text-center')}>
                <abbr title="Vitórias e derrotas" className="no-underline">
                  V-D
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'w-14 px-2 text-center')}>
                <abbr title={unit === 'rounds' ? 'Saldo de rounds' : 'Saldo de mapas'} className="no-underline">
                  Saldo
                </abbr>
              </th>
              {roundNumbers.map((r) => (
                <th key={r} scope="col" className={cn(th, 'w-24 px-2 text-start')}>
                  <abbr title={`Rodada ${r}`} className="no-underline">
                    R{r}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const team = teams[r.teamId]
              const mine = r.teamId === myTeamId
              const status = r.status ?? 'alive'
              const bg = mine ? 'bg-brand/8' : status === 'advanced' ? 'bg-win/[0.06]' : null
              const cell = cn('h-11 border-t border-line', bg)
              // células fixas precisam de fundo opaco: surface-2 + a mesma tinta da linha como imagem de fundo
              const stickyBg = cn(
                'bg-surface-2',
                mine
                  ? 'bg-linear-to-r from-brand/8 to-brand/8'
                  : status === 'advanced'
                    ? 'bg-linear-to-r from-win/[0.06] to-win/[0.06]'
                    : null,
              )
              const bar =
                status === 'advanced'
                  ? 'shadow-[inset_3px_0_0_var(--color-win)]'
                  : status === 'eliminated'
                    ? 'shadow-[inset_3px_0_0_var(--color-loss)]'
                    : mine
                      ? 'shadow-[inset_3px_0_0_var(--color-brand)]'
                      : null
              const muted = status === 'eliminated'
              return (
                <tr key={r.teamId}>
                  <td className={cn('h-11 border-t border-line', sticky, 'left-0 ps-3 text-xs font-semibold tabular-nums', stickyBg, bar, muted ? 'text-fg-subtle' : 'text-fg-muted')}>
                    {r.position}
                  </td>
                  <th
                    scope="row"
                    className={cn('h-11 border-t border-line px-2 text-start font-normal shadow-[1px_0_0_var(--color-line)]', sticky, 'left-9', stickyBg)}
                  >
                    <Link to={`/times/${r.teamId}`} className="group/team flex min-w-0 items-center gap-2 rounded-md py-1">
                      {team && <TeamLogo team={team} size={24} />}
                      <span
                        className={cn(
                          'max-w-40 min-w-0 truncate text-[13px] font-semibold group-hover/team:underline',
                          mine ? 'text-brand-soft' : muted ? 'text-fg-subtle' : 'text-fg',
                        )}
                      >
                        {team?.name ?? 'Time removido'}
                      </span>
                      {mine && <span className="sr-only">(seu time)</span>}
                    </Link>
                  </th>
                  <td className={cn(cell, 'px-2 text-center')}>
                    <span className={cn('inline-flex items-center gap-1 font-score text-score-sm', muted ? 'text-fg-subtle' : 'text-fg')}>
                      {status === 'advanced' && <Check className="size-3.5 text-win-fg" strokeWidth={2.5} aria-hidden />}
                      {status === 'eliminated' && <X className="size-3.5 text-loss-fg" strokeWidth={2.5} aria-hidden />}
                      {r.wins}-{r.losses}
                    </span>
                    {status !== 'alive' && <span className="sr-only">, {status === 'advanced' ? 'classificado' : 'eliminado'}</span>}
                  </td>
                  <td
                    className={cn(
                      cell,
                      'px-2 text-center tabular-nums',
                      muted || r.diff === 0 ? 'text-fg-subtle' : r.diff > 0 ? 'text-win-fg' : 'text-loss-fg',
                    )}
                  >
                    {r.diff === 0 ? '0' : formatSigned(r.diff)}
                  </td>
                  {roundNumbers.map((round) => (
                    <td key={round} className={cn(cell, 'px-2')}>
                      <RoundCell match={byTeamRound.get(`${r.teamId}:${round}`)} teamId={r.teamId} teams={teams} round={round} />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RoundCell({ match: m, teamId, teams, round }: { match?: Match; teamId: ID; teams: Record<ID, Team>; round: number }) {
  if (!m) return <span className="text-xs text-fg-faint">–</span>
  if (isByeMatch(m)) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="grid size-5 place-items-center rounded-sm bg-win text-3xs font-bold text-win-ink" aria-hidden>
          V
        </span>
        <span className="text-2xs text-fg-subtle">Folga</span>
        <span className="sr-only">Rodada {round}: folga, vitória sem jogo</span>
      </span>
    )
  }
  const mineA = m.teamAId === teamId
  const oppId = mineA ? m.teamBId : m.teamAId
  const opp = oppId ? teams[oppId] : undefined
  const score = officialScore(m)
  const done = isDoneMatch(m)
  const won = done && m.result?.winnerId === teamId
  const wo = m.status === 'walkover' || m.result?.source === 'walkover'
  const mineScore = score ? (mineA ? score.a : score.b) : null
  const oppScore = score ? (mineA ? score.b : score.a) : null
  const oppName = opp?.name ?? 'adversário a definir'
  const spoken = done
    ? `Rodada ${round}: ${won ? 'vitória' : 'derrota'}${wo ? ' por W.O.' : ''} contra ${oppName}${!wo && mineScore != null ? `, ${mineScore} a ${oppScore}` : ''}`
    : `Rodada ${round}: contra ${oppName}, a jogar`

  return (
    <Link
      to={`/partidas/${m.id}`}
      viewTransition
      className="relative inline-flex items-center gap-1.5 rounded-md py-1 hover:underline after:absolute after:-inset-1"
    >
      <span className="sr-only">{spoken}</span>
      <span
        aria-hidden
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-sm text-3xs font-bold',
          !done ? 'ring-1 ring-white/15 text-fg-subtle ring-inset' : won ? 'bg-win text-win-ink' : 'bg-loss/20 text-loss-fg',
        )}
      >
        {!done ? '·' : won ? 'V' : 'D'}
      </span>
      <span aria-hidden className="flex items-center gap-1">
        {opp ? <TeamLogo team={opp} size={16} /> : <span className="size-4 rounded-[22%] border border-dashed border-white/20" />}
        <span className="text-2xs text-fg-muted tabular-nums">
          {done ? (wo ? 'W.O.' : mineScore != null ? `${mineScore}-${oppScore}` : '') : (opp?.tag ?? '')}
        </span>
      </span>
    </Link>
  )
}
