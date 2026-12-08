import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { ID, Match, Stage, StandingRow, Team } from '@/domain/types'
import { computeStandings } from '@/domain/bracket'
import { ChipRail, FilterChip } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { formatSigned, plural } from '@/lib/format'
import { useNow } from '@/lib/hooks/useNow'
import { outcomeFor, type MatchOutcome } from '@/lib/match'
import { MatchRow } from './MatchRow'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { byRoundPosition, isDoneMatch } from './utils'

export interface GroupTableProps {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  /** Grupo a mostrar. Sem grupo: o estágio inteiro numa tabela só. */
  groupId?: ID
  /** Seu time: linha marcada e rodada dele aberta por padrão. */
  highlightTeamId?: ID | null
  now?: number | Date
  /** Lista de jogos do grupo abaixo da tabela (padrão: sim). */
  showMatches?: boolean
  /** Título visível ("Grupo A"). Padrão: nome do grupo; `false` esconde. */
  title?: string | false
  className?: string
}

type FormEntry = { outcome: Exclude<MatchOutcome, null>; matchId: ID }

const FORM_CHIP: Record<FormEntry['outcome'], { text: string; word: string; className: string }> = {
  W: { text: 'V', word: 'vitória', className: 'bg-win text-win-ink' },
  WO_W: { text: 'V', word: 'vitória por W.O.', className: 'bg-win text-win-ink' },
  L: { text: 'D', word: 'derrota', className: 'bg-loss/20 text-loss-fg' },
  WO_L: { text: 'D', word: 'derrota por W.O.', className: 'bg-loss/20 text-loss-fg' },
  D: { text: 'E', word: 'empate', className: 'bg-draw/20 text-draw-fg' },
}

/** Últimos 5 resultados de cada time no grupo, do mais antigo para o mais recente. */
function formByTeam(matches: Match[]): Map<ID, FormEntry[]> {
  const out = new Map<ID, FormEntry[]>()
  const done = matches.filter(isDoneMatch).sort(byRoundPosition)
  for (const m of done) {
    for (const id of [m.teamAId, m.teamBId]) {
      if (!id) continue
      const o = outcomeFor(m, id)
      if (!o) continue
      const list = out.get(id) ?? []
      list.push({ outcome: o, matchId: m.id })
      out.set(id, list)
    }
  }
  for (const [id, list] of out) out.set(id, list.slice(-5))
  return out
}

/** Rodada "atual": a primeira com partida em aberto (ou a última, se tudo acabou). */
function currentRound(rounds: number[], matches: Match[], teamId?: ID | null): number | null {
  if (!rounds.length) return null
  const open = (r: number) => matches.some((m) => m.round === r && !isDoneMatch(m) && m.status !== 'cancelled')
  if (teamId) {
    const mine = rounds.find((r) => open(r) && matches.some((m) => m.round === r && (m.teamAId === teamId || m.teamBId === teamId)))
    if (mine != null) return mine
  }
  return rounds.find(open) ?? rounds[rounds.length - 1] ?? null
}

/**
 * Tabela de grupo (round robin) com zona de classificação, forma e jogos por rodada (DESIGN §5.10).
 * Colunas por container query: base `# · Time · V · D · Saldo · Pts`; Pró e Contra a partir de 384px;
 * J (e E, se houver empate) a partir de 448px; Forma a partir de 512px.
 */
export function GroupTable({
  stage,
  matches,
  teams,
  groupId,
  highlightTeamId,
  now,
  showMatches = true,
  title,
  className,
}: GroupTableProps) {
  const uid = useId().replace(/:/g, '')
  const clock = useNow(30_000)
  const nowMs = now == null ? clock : typeof now === 'number' ? now : now.getTime()
  const group = groupId ? stage.groups.find((g) => g.id === groupId) : undefined
  const groupName = group?.name ?? (stage.groups.length === 1 ? stage.groups[0]?.name : undefined)
  const heading = title === false ? null : (title ?? groupName ?? stage.name)

  const own = useMemo(
    () => matches.filter((m) => m.stageId === stage.id && (!groupId || m.groupId === groupId)).sort(byRoundPosition),
    [matches, stage.id, groupId],
  )
  const rows: StandingRow[] = useMemo(() => computeStandings(stage, own, groupId), [stage, own, groupId])
  const form = useMemo(() => formByTeam(own), [own])
  const hasDraws = rows.some((r) => r.draws > 0)
  const unit = stage.config.bestOf === 1 ? 'rounds' : 'mapas'
  const advance = stage.config.advancePerGroup
  const cut = advance > 0 ? Math.min(advance, rows.length) : rows.length > 1 ? 1 : 0
  const cutLabel = advance > 0 ? 'Classificação' : 'Título'
  const totalRounds = useMemo(() => [...new Set(own.map((m) => m.round))].sort((x, y) => x - y), [own])
  const done = own.filter(isDoneMatch).length
  const complete = own.length > 0 && done === own.length
  const roundNow = currentRound(totalRounds, own, highlightTeamId)

  const progress = !own.length
    ? 'Jogos ainda não gerados'
    : complete
      ? 'Encerrado'
      : roundNow
        ? `Rodada ${roundNow} de ${totalRounds.length}`
        : `${done} de ${own.length} jogos`

  const context = groupName ?? stage.name
  const captionId = `${uid}-caption`

  // Larguras das colunas numéricas: estáveis entre grupos para alinhar tabelas lado a lado
  const num = 'w-8 px-1 text-center tabular-nums'
  const th = 'h-9 bg-surface-3 text-3xs font-bold tracking-[0.06em] text-fg-subtle uppercase'

  return (
    <section aria-labelledby={heading ? `${uid}-title` : undefined} aria-label={heading ? undefined : `Classificação: ${context}`} className={cn('@container min-w-0', className)}>
      {heading && (
        <header className="mb-3 flex items-baseline justify-between gap-3">
          <h3 id={`${uid}-title`} className="font-heading text-h3">
            {heading}
          </h3>
          <p className="shrink-0 text-xs text-fg-subtle tabular-nums">{progress}</p>
        </header>
      )}

      <div className="relative overflow-hidden rounded-2xl bg-surface-2 shadow-card">
        <table aria-describedby={`${uid}-legend`} className="w-full table-fixed border-collapse text-sm">
          <caption id={captionId} className="sr-only">
            Classificação {groupName ? `do ${groupName}` : `de ${stage.name}`}. {cut > 0 && advance > 0 ? `Os ${cut} primeiros avançam.` : ''}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={cn(th, 'w-9 ps-3 text-start')}>
                <abbr title="Posição" className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'px-2 text-start')}>
                Time
              </th>
              <th scope="col" className={cn(th, num, 'hidden @md:table-cell')}>
                <abbr title="Jogos" className="no-underline">
                  J
                </abbr>
              </th>
              <th scope="col" className={cn(th, num)}>
                <abbr title="Vitórias" className="no-underline">
                  V
                </abbr>
              </th>
              {hasDraws && (
                <th scope="col" className={cn(th, num, 'hidden @md:table-cell')}>
                  <abbr title="Empates" className="no-underline">
                    E
                  </abbr>
                </th>
              )}
              <th scope="col" className={cn(th, num)}>
                <abbr title="Derrotas" className="no-underline">
                  D
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'hidden w-11 px-1 text-center @sm:table-cell')}>
                <abbr title={unit === 'rounds' ? 'Rounds a favor' : 'Mapas a favor'} className="no-underline">
                  Pró
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'hidden w-12 px-1 text-center @sm:table-cell')}>
                <abbr title={unit === 'rounds' ? 'Rounds contra' : 'Mapas contra'} className="no-underline">
                  Contra
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'w-11 px-1 text-center')}>
                <abbr title={unit === 'rounds' ? 'Saldo de rounds' : 'Saldo de mapas'} className="no-underline">
                  Saldo
                </abbr>
              </th>
              <th scope="col" className={cn(th, 'hidden w-[7.5rem] px-2 text-start @lg:table-cell')}>
                Forma
              </th>
              <th scope="col" className={cn(th, 'w-11 ps-1 pe-3 text-center')}>
                <abbr title="Pontos" className="no-underline">
                  Pts
                </abbr>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const team = teams[r.teamId]
              const qualifies = i < cut
              const mine = r.teamId === highlightTeamId
              const showCut = cut > 0 && i === cut && rows.length > cut
              const teamForm = form.get(r.teamId) ?? []
              const statusWord =
                r.status === 'advanced'
                  ? advance > 0
                    ? 'classificado'
                    : 'campeão do grupo'
                  : r.status === 'eliminated'
                    ? 'eliminado'
                    : qualifies
                      ? 'na zona de classificação'
                      : null
              const muted = r.status === 'eliminated' && !mine
              // a linha logo abaixo da última vaga ganha o divisor tracejado "Classificação"
              const cell = cn(
                'h-10 border-t',
                showCut ? 'border-dashed border-win/30' : 'border-line',
                mine ? 'bg-brand/8' : qualifies ? 'bg-win/[0.06]' : null,
              )
              const stat = cn(cell, num, muted ? 'text-fg-subtle' : 'text-fg-muted')
              return (
                <tr key={r.teamId}>
                  <td
                    className={cn(
                      cell,
                      'ps-3 text-xs font-semibold tabular-nums',
                      qualifies ? 'text-fg-muted' : 'text-fg-subtle',
                      mine
                        ? 'shadow-[inset_3px_0_0_var(--color-brand)]'
                        : qualifies
                          ? 'shadow-[inset_3px_0_0_var(--color-win)]'
                          : null,
                    )}
                  >
                    {r.position}
                  </td>
                  <th scope="row" className={cn(cell, 'px-2 text-start font-normal')}>
                    <Link
                      to={`/times/${r.teamId}`}
                      className="group/team relative flex min-w-0 items-center gap-2 rounded-md py-1 after:absolute after:-inset-y-1 after:inset-x-0"
                    >
                      {team ? (
                        <TeamLogo team={team} size={24} />
                      ) : (
                        <span aria-hidden className="size-6 shrink-0 rounded-[22%] border border-dashed border-white/20" />
                      )}
                      <span
                        className={cn(
                          'min-w-0 truncate text-[13px] font-semibold group-hover/team:underline',
                          mine ? 'text-brand-soft' : r.status === 'eliminated' ? 'text-fg-muted' : 'text-fg',
                        )}
                      >
                        {team?.name ?? 'Time removido'}
                      </span>
                      {mine && <span className="sr-only">(seu time)</span>}
                      {statusWord && <span className="sr-only">, {statusWord}</span>}
                    </Link>
                  </th>
                  <td className={cn(stat, 'hidden @md:table-cell')}>{r.played}</td>
                  <td className={stat}>{r.wins}</td>
                  {hasDraws && <td className={cn(stat, 'hidden @md:table-cell')}>{r.draws}</td>}
                  <td className={stat}>{r.losses}</td>
                  <td className={cn(stat, 'hidden @sm:table-cell')}>{r.scoreFor}</td>
                  <td className={cn(stat, 'hidden @sm:table-cell')}>{r.scoreAgainst}</td>
                  <td
                    className={cn(
                      cell,
                      num,
                      muted || r.diff === 0 ? 'text-fg-subtle' : r.diff > 0 ? 'text-win-fg' : 'text-loss-fg',
                    )}
                  >
                    {r.diff === 0 ? '0' : formatSigned(r.diff)}
                  </td>
                  <td className={cn(cell, 'hidden px-2 @lg:table-cell')}>
                    {teamForm.length ? (
                      <span className="flex gap-1">
                        <span className="sr-only">
                          Últimos jogos: {teamForm.map((f) => FORM_CHIP[f.outcome].word).join(', ')}
                        </span>
                        {teamForm.map((f) => (
                          <span
                            key={f.matchId}
                            aria-hidden
                            className={cn(
                              'grid size-5 place-items-center rounded-sm text-3xs font-bold',
                              FORM_CHIP[f.outcome].className,
                            )}
                          >
                            {FORM_CHIP[f.outcome].text}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-xs text-fg-faint">–</span>
                    )}
                  </td>
                  <td
                    className={cn(
                      cell,
                      'ps-1 pe-3 text-center font-score text-score-sm',
                      showCut && 'relative',
                      mine ? 'text-brand-soft' : muted ? 'text-fg-muted' : 'text-fg',
                    )}
                  >
                    {showCut && (
                      <span
                        aria-hidden
                        className="absolute -top-2 right-2 rounded-sm bg-surface-2 px-1.5 font-sans text-2xs leading-4 font-semibold whitespace-nowrap text-win-fg"
                      >
                        {cutLabel}
                      </span>
                    )}
                    {r.points}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && (
          <p className="border-t border-line px-3 py-5 text-center text-sm text-fg-subtle">
            Os times aparecem aqui quando o grupo for sorteado.
          </p>
        )}
      </div>

      <p id={`${uid}-legend`} className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-2xs text-fg-subtle">
        {cut > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-[3px] rounded-full bg-win" />
            {advance > 0
              ? `${plural(cut, 'primeiro avança', 'primeiros avançam')}${stage.groups.length > 1 ? ' por grupo' : ''}`
              : 'O 1º colocado fica com o título'}
          </span>
        )}
        <span>
          3 pontos por vitória{hasDraws ? ', 1 por empate' : ''}. Desempate: confronto direto, saldo de {unit} e {unit} pró.
        </span>
      </p>

      {showMatches && own.length > 0 && (
        <GroupMatches
          matches={own}
          rounds={totalRounds}
          initialRound={roundNow}
          teams={teams}
          now={nowMs}
          context={context}
          myTeamId={highlightTeamId}
        />
      )}
    </section>
  )
}

/* ───────── jogos do grupo, por rodada ───────── */

function GroupMatches({
  matches,
  rounds,
  initialRound,
  teams,
  now,
  context,
  myTeamId,
}: {
  matches: Match[]
  rounds: number[]
  initialRound: number | null
  teams: Record<ID, Team>
  now: number
  context: string
  myTeamId?: ID | null
}) {
  const [round, setRound] = useState<number | 'all'>(initialRound ?? 'all')
  const shown = round === 'all' ? rounds : [round]
  return (
    <div className="mt-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="text-overline text-fg-subtle uppercase">Jogos</h4>
      </div>
      {rounds.length > 1 && (
        <ChipRail label={`Rodadas: ${context}`} className="mb-3">
          {rounds.map((r) => (
            <FilterChip key={r} pressed={round === r} onClick={() => setRound(r)}>
              Rodada {r}
            </FilterChip>
          ))}
          <FilterChip pressed={round === 'all'} onClick={() => setRound('all')}>
            Todas
          </FilterChip>
        </ChipRail>
      )}
      <div className="grid gap-4">
        {shown.map((r) => {
          const list = matches.filter((m) => m.round === r)
          if (!list.length) return null
          return (
            <section key={r} aria-label={`Rodada ${r}`}>
              {(round === 'all' || rounds.length === 1) && (
                <h5 className="mb-2 px-1 text-xs font-semibold text-fg-muted">Rodada {r}</h5>
              )}
              <ol className="grid gap-2">
                {list.map((m) => (
                  <li key={m.id}>
                    <MatchRow match={m} teams={teams} now={now} context={`${context}, rodada ${r}`} myTeamId={myTeamId} />
                  </li>
                ))}
              </ol>
            </section>
          )
        })}
      </div>
    </div>
  )
}
