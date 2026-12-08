import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, History, Percent, Swords, Trophy, Users } from 'lucide-react'
import { MatchCard, PageHeader } from '@/components/shared'
import { ButtonLink, Card, EmptyState, FormTracker, SegmentedControl, Select, StatCard, StatGrid } from '@/components/ui'
import {
  useApp,
  useClock,
  useMyNextMatches,
  useMyPendingActions,
  useMyTeam,
  useTeamHistory,
  useTeamStats,
  useTeamsById,
} from '@/store'
import { formatRecord, plural } from '@/lib/format'
import type { Match, Team } from '@/domain/types'

type View = 'action' | 'upcoming' | 'history'
type OutcomeFilter = 'all' | 'W' | 'L'

export default function MyMatchesPage() {
  const team = useMyTeam()
  return (
    <>
      <PageHeader title="Minhas partidas" description="Pendências, próximos jogos e histórico do seu time" />
      {team ? (
        <MyMatchesContent team={team} />
      ) : (
        <Card>
          <EmptyState
            icon={Users}
            invite
            title="Você ainda não está em um time"
            description="Crie um time ou encontre uma equipe para disputar campeonatos e acompanhar suas partidas aqui."
            actions={
              <>
                <ButtonLink to="/times/novo" variant="primary">
                  Criar time
                </ButtonLink>
                <ButtonLink to="/free-agents">Procurar time</ButtonLink>
              </>
            }
          />
        </Card>
      )}
    </>
  )
}

function MyMatchesContent({ team }: { team: Team }) {
  const pending = useMyPendingActions()
  const upcoming = useMyNextMatches()
  const history = useTeamHistory(team.id)
  const stats = useTeamStats(team.id)
  const teams = useTeamsById()
  const tournaments = useApp((s) => s.db.tournaments)
  const stages = useApp((s) => s.db.stages)
  const now = useClock()

  const [view, setView] = useState<View>(pending.length ? 'action' : 'upcoming')
  const [tournamentFilter, setTournamentFilter] = useState('all')
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all')

  const teamOf = (id: string | null) => (id ? teams[id] : null)
  const contextOf = (m: Match) => {
    const t = tournaments[m.tournamentId]
    const s = stages[m.stageId]
    return [t?.name, s?.name].filter(Boolean).join(' · ')
  }

  const historyTournaments = useMemo(() => {
    const seen = new Map<string, string>()
    for (const h of history) if (h.tournament && !seen.has(h.tournament.id)) seen.set(h.tournament.id, h.tournament.name)
    return [...seen.entries()].map(([value, label]) => ({ value, label }))
  }, [history])

  const filteredHistory = useMemo(
    () =>
      history.filter((h) => {
        if (tournamentFilter !== 'all' && h.match.tournamentId !== tournamentFilter) return false
        const won = h.outcome === 'W' || h.outcome === 'WO_W'
        if (outcomeFilter === 'W' && !won) return false
        if (outcomeFilter === 'L' && won) return false
        return true
      }),
    [history, tournamentFilter, outcomeFilter],
  )

  const pendingIds = new Set(pending.map((p) => p.matchId))
  const upcomingOnly = upcoming.filter((m) => !pendingIds.has(m.id))

  return (
    <div className="grid gap-6">
      <StatGrid>
        <StatCard label="Vitórias e derrotas" value={formatRecord(stats.wins, stats.losses)} icon={Swords} note={plural(stats.played, 'partida', 'partidas')} />
        <StatCard label="Aproveitamento" value={stats.winRate} format={(n) => `${n}%`} icon={Percent} />
        <StatCard label="Títulos" value={stats.titles} icon={Trophy} note={plural(stats.tournamentsPlayed, 'campeonato', 'campeonatos')} />
        <Card className="flex flex-col justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Forma recente</p>
          {stats.form.length ? (
            <FormTracker results={stats.form} />
          ) : (
            <p className="text-sm text-fg-muted">Sem partidas disputadas</p>
          )}
          {stats.streak && stats.streak.count > 1 && (
            <p className="text-xs text-fg-muted">
              {stats.streak.count} {stats.streak.kind === 'W' ? 'vitórias' : 'derrotas'} seguidas
            </p>
          )}
        </Card>
      </StatGrid>

      <SegmentedControl<View>
        label="Filtrar partidas"
        block
        className="sm:max-w-xl"
        value={view}
        onChange={setView}
        options={[
          { value: 'action', label: `Precisa de ação${pending.length ? ` (${pending.length})` : ''}`, icon: AlertTriangle },
          { value: 'upcoming', label: 'Próximas', icon: CalendarClock },
          { value: 'history', label: 'Histórico', icon: History },
        ]}
      />

      {view === 'action' &&
        (pending.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((a) => (
              <MatchCard
                key={a.id}
                variant="card"
                match={a.match}
                teamA={teamOf(a.match.teamAId)}
                teamB={teamOf(a.match.teamBId)}
                myTeamId={team.id}
                overline={contextOf(a.match)}
                deadline={a.deadline ? { at: a.deadline, label: a.urgent ? 'Prazo urgente' : 'Prazo' } : undefined}
                highlight={a.urgent}
                now={now}
                to={`/partidas/${a.matchId}`}
                action={
                  <div className="grid gap-2">
                    <p className="text-sm text-fg-muted">{a.description}</p>
                    <ButtonLink to={a.href} variant="primary" size="lg" block>
                      {a.title}
                    </ButtonLink>
                  </div>
                }
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={AlertTriangle}
              title="Tudo em dia"
              description="Nenhum check-in, placar ou confirmação pendente para você agora."
            />
          </Card>
        ))}

      {view === 'upcoming' &&
        (upcomingOnly.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {upcomingOnly.map((m) => (
              <MatchCard
                key={m.id}
                variant="card"
                match={m}
                teamA={teamOf(m.teamAId)}
                teamB={teamOf(m.teamBId)}
                myTeamId={team.id}
                overline={contextOf(m)}
                now={now}
                to={`/partidas/${m.id}`}
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={CalendarClock}
              invite
              title="Nenhuma partida marcada"
              description="Inscreva seu time em um campeonato para ver os próximos jogos aqui."
              actions={
                <ButtonLink to="/campeonatos" variant="primary">
                  Ver campeonatos
                </ButtonLink>
              }
            />
          </Card>
        ))}

      {view === 'history' && (
        <section aria-label="Histórico de partidas" className="grid gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              aria-label="Filtrar por campeonato"
              wrapperClassName="sm:w-72"
              value={tournamentFilter}
              onChange={(e) => setTournamentFilter(e.target.value)}
              options={[{ value: 'all', label: 'Todos os campeonatos' }, ...historyTournaments]}
            />
            <SegmentedControl<OutcomeFilter>
              label="Filtrar por resultado"
              value={outcomeFilter}
              onChange={setOutcomeFilter}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'W', label: 'Vitórias' },
                { value: 'L', label: 'Derrotas' },
              ]}
            />
            <p className="text-sm text-fg-muted sm:ml-auto">{plural(filteredHistory.length, 'partida', 'partidas')}</p>
          </div>
          {filteredHistory.length ? (
            <div className="grid gap-2">
              {filteredHistory.map((h) => (
                <MatchCard
                  key={h.match.id}
                  match={h.match}
                  teamA={teamOf(h.match.teamAId)}
                  teamB={teamOf(h.match.teamBId)}
                  perspective={team.id}
                  context={[contextOf(h.match), h.archived ? 'Arquivada' : null].filter(Boolean).join(' · ')}
                  now={now}
                  to={`/partidas/${h.match.id}`}
                />
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={History}
                title={history.length ? 'Nenhuma partida com esses filtros' : 'Seu time ainda não jogou'}
                description={history.length ? 'Ajuste os filtros para ver outras partidas.' : 'Os resultados aparecem aqui assim que as partidas forem encerradas.'}
              />
            </Card>
          )}
        </section>
      )}
    </div>
  )
}
