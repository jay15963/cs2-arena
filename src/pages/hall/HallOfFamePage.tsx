import { useMemo } from 'react'
import { Link } from 'react-router'
import { Crown, Medal, Trophy } from 'lucide-react'
import { PageHeader, SectionHeader, TeamLogo, TitleBadge, TrophyIcon } from '@/components/shared'
import { ButtonLink, Card, EmptyState } from '@/components/ui'
import { useApp, useHallOfFame, useTeamsById } from '@/store'
import { formatDateLong, formatNumber, plural } from '@/lib/format'
import type { HallOfFameChampion } from '@/store'
import type { Match, Team } from '@/domain/types'

interface FinalScore {
  matchId: string
  champion: number
  runnerUp: number
}

function TeamLink({ team, size = 28, muted }: { team: Team | undefined; size?: number; muted?: boolean }) {
  if (!team) return <span className="text-fg-subtle">Time removido</span>
  return (
    <Link to={`/times/${team.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
      <TeamLogo team={team} size={size} />
      <span className={muted ? 'truncate text-fg-muted' : 'truncate font-semibold text-fg'}>{team.name}</span>
    </Link>
  )
}

export default function HallOfFamePage() {
  const hall = useHallOfFame()
  const teams = useTeamsById()
  const matches = useApp((s) => s.db.matches)

  const finals = useMemo(() => {
    const out: Record<string, FinalScore> = {}
    const byTournament = new Map<string, Match[]>()
    for (const m of Object.values(matches)) {
      const list = byTournament.get(m.tournamentId) ?? []
      list.push(m)
      byTournament.set(m.tournamentId, list)
    }
    for (const c of hall.champions) {
      if (!c.runnerUpTeamId) continue
      const pair = new Set([c.championTeamId, c.runnerUpTeamId])
      const final = (byTournament.get(c.tournament.id) ?? [])
        .filter((m) => m.result && m.teamAId && m.teamBId && pair.has(m.teamAId) && pair.has(m.teamBId) && m.result.winnerId === c.championTeamId)
        .sort((a, b) => (b.result!.decidedAt ?? '').localeCompare(a.result!.decidedAt ?? ''))[0]
      if (final?.result) {
        const champIsA = final.teamAId === c.championTeamId
        out[c.tournament.id] = {
          matchId: final.id,
          champion: champIsA ? final.result.scoreA : final.result.scoreB,
          runnerUp: champIsA ? final.result.scoreB : final.result.scoreA,
        }
      }
    }
    return out
  }, [matches, hall.champions])

  const seasons = useMemo(() => {
    const groups: { id: string; name: string; items: HallOfFameChampion[] }[] = []
    for (const c of hall.champions) {
      const id = c.season?.id ?? 'sem-temporada'
      let g = groups.find((x) => x.id === id)
      if (!g) {
        g = { id, name: c.season?.name ?? 'Sem temporada', items: [] }
        groups.push(g)
      }
      g.items.push(c)
    }
    return groups
  }, [hall.champions])

  const top = hall.mostTitles.slice(0, 6)

  return (
    <>
      <PageHeader title="Hall da Fama" description="Os campeões de cada campeonato da CS2 Arena" />

      {hall.champions.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="Nenhum campeão ainda"
            description="Assim que o primeiro campeonato for finalizado, o campeão aparece aqui."
            actions={
              <ButtonLink to="/campeonatos" variant="primary">
                Ver campeonatos
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-8">
          <Card variant="gold" className="overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(234,179,8,0.18),transparent_65%)]"
            />
            <div className="relative flex flex-col items-center gap-4 py-4 text-center sm:flex-row sm:text-left">
              <TrophyIcon size={72} title="Troféu" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Glória eterna</p>
                <h2 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">
                  {plural(hall.champions.length, 'campeonato decidido', 'campeonatos decididos')}
                </h2>
                <p className="mt-1 text-sm text-fg-muted">
                  {plural(hall.mostTitles.length, 'time já levantou', 'times já levantaram', { withNumber: true })} o troféu. Último campeão:{' '}
                  <strong className="text-fg">{teams[hall.champions[0]!.championTeamId]?.name ?? 'Time removido'}</strong> em{' '}
                  {hall.champions[0]!.tournament.name}.
                </p>
              </div>
            </div>
          </Card>

          <section aria-labelledby="hof-top">
            <SectionHeader id="hof-top" title="Maiores campeões" />
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {top.map((entry, i) => {
                const team = teams[entry.teamId]
                return (
                  <Card key={entry.teamId} variant={i === 0 ? 'gold' : undefined} className="flex items-center gap-3">
                    <span className="w-6 text-center font-heading text-lg font-bold tabular-nums text-fg-muted">{i + 1}</span>
                    {team ? <TeamLogo team={team} size={44} /> : null}
                    <div className="min-w-0 flex-1">
                      {team ? (
                        <Link to={`/times/${team.id}`} className="block truncate font-semibold hover:underline">
                          {team.name}
                        </Link>
                      ) : (
                        <span className="text-fg-subtle">Time removido</span>
                      )}
                      <p className="text-xs text-fg-muted">
                        {plural(entry.finals, 'final', 'finais')} · último título em {formatDateLong(entry.lastTitleAt)}
                      </p>
                    </div>
                    <TitleBadge count={entry.titles} />
                  </Card>
                )
              })}
            </div>
          </section>

          <section aria-labelledby="hof-timeline" className="grid gap-6">
            <SectionHeader id="hof-timeline" title="Linha do tempo dos campeões" count={hall.champions.length} />
            {seasons.map((s) => (
              <div key={s.id} className="grid gap-3">
                <h3 className="flex items-center gap-2 font-heading text-sm font-bold uppercase tracking-wider text-fg-muted">
                  <Medal className="size-4" aria-hidden /> {s.name}
                </h3>
                <ol className="relative grid gap-3 border-l border-line pl-5 sm:pl-6">
                  {s.items.map((c) => {
                    const final = finals[c.tournament.id]
                    const champion = teams[c.championTeamId]
                    const runnerUp = c.runnerUpTeamId ? teams[c.runnerUpTeamId] : undefined
                    return (
                      <li key={c.tournament.id} className="relative">
                        <span aria-hidden className="absolute -left-[27px] top-5 grid size-3 place-items-center rounded-full bg-gold ring-4 ring-bg sm:-left-[31px]" />
                        <Card className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
                          <div className="min-w-0">
                            <p className="text-xs text-fg-muted">{formatDateLong(c.at)}</p>
                            <Link to={`/campeonatos/${c.tournament.id}`} className="block truncate font-heading text-lg font-bold hover:underline">
                              {c.tournament.name}
                            </Link>
                            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                              <div className="flex min-w-0 items-center gap-2">
                                <Crown className="size-4 shrink-0 text-gold" aria-label="Campeão" />
                                <TeamLink team={champion} />
                              </div>
                              {c.runnerUpTeamId && (
                                <div className="flex min-w-0 items-center gap-2 text-sm">
                                  <span className="shrink-0 text-xs uppercase text-fg-subtle">Vice</span>
                                  <TeamLink team={runnerUp} size={22} muted />
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 md:flex-col md:items-end">
                            {final ? (
                              <Link
                                to={`/partidas/${final.matchId}`}
                                className="rounded-lg bg-white/5 px-3 py-1.5 font-heading text-lg font-bold tabular-nums hover:bg-white/10"
                                aria-label={`Final: ${final.champion} a ${final.runnerUp}. Ver partida`}
                              >
                                <span className="text-win-fg">{formatNumber(final.champion)}</span>
                                <span className="mx-1.5 text-fg-subtle">–</span>
                                <span>{formatNumber(final.runnerUp)}</span>
                              </Link>
                            ) : null}
                            <Link to={`/campeonatos/${c.tournament.id}`} className="text-sm font-semibold text-brand-soft hover:underline">
                              Ver campeonato
                            </Link>
                          </div>
                        </Card>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  )
}
