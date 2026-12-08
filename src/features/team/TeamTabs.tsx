import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDownUp, CalendarDays, Crown, Flame, History, Medal, Percent, Swords, Trophy, Users } from 'lucide-react'
import { MatchCard, PlayerAvatar, PositionBadges } from '@/components/shared'
import { Card, CardHeader, EmptyState, FormTracker, SegmentedControl, Select, Sparkline, StatCard, StatusPill, TournamentStatusPill } from '@/components/ui'
import { formatDateShort, formatMonthYear, formatNumber, formatOrdinal, formatSigned, rosterSlotPluralLabel } from '@/lib'
import type { RosterSlot, Team } from '@/domain/types'
import type { TeamHistoryEntry } from '@/store/queries'
import {
  useFormerMembers,
  useTeamHistory,
  useTeamMembers,
  useTeamRankingTrend,
  useTeamsById,
  useTeamStats,
  useTeamTitles,
  useTeamTournaments,
} from '@/store/selectors'

const won = (h: TeamHistoryEntry) => h.outcome === 'W' || h.outcome === 'WO_W'

/** Série de Elo reconstruída do histórico (mais antigo → atual). */
function useEloSeries(team: Team): number[] {
  const history = useTeamHistory(team.id, { order: 'desc' })
  const trend = useTeamRankingTrend(team.id)
  return useMemo(() => {
    const withDelta = history.filter((h) => h.eloDelta != null)
    if (withDelta.length >= 1) {
      const out = [team.elo]
      let elo = team.elo
      for (const h of withDelta) {
        elo -= h.eloDelta ?? 0
        out.push(elo)
      }
      return out.reverse()
    }
    return trend.map((t) => t.elo)
  }, [history, trend, team.elo])
}

export function TeamOverview({ team, onShowTitles }: { team: Team; onShowTitles: () => void }) {
  const stats = useTeamStats(team.id)
  const elo = useEloSeries(team)
  const titles = useTeamTitles(team.id)
  const eloChange = elo.length >= 2 ? elo[elo.length - 1] - elo[0] : null
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Partidas" value={stats.played} icon={Swords} />
        <StatCard label="Vitórias / derrotas" value={`${stats.wins}-${stats.losses}`} icon={Medal} />
        <StatCard label="Aproveitamento" value={`${stats.winRate}%`} icon={Percent} />
        <StatCard label="Títulos" value={stats.titles} icon={Trophy} note={stats.finals > 0 ? `${stats.finals} finais` : undefined} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Forma recente" />
          {stats.form.length ? (
            <div className="flex flex-wrap items-center gap-3">
              <FormTracker results={stats.form} />
              {stats.streak && stats.streak.count >= 2 && (
                <StatusPill
                  icon={Flame}
                  tone={stats.streak.kind === 'W' ? 'win' : 'loss'}
                  label={`${stats.streak.count} ${stats.streak.kind === 'W' ? 'vitórias' : 'derrotas'} seguidas`}
                />
              )}
            </div>
          ) : (
            <p className="text-sm text-fg-muted">Sem partidas decididas ainda.</p>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-fg-subtle">Campeonatos</dt>
              <dd className="font-score text-lg">{stats.tournamentsPlayed}</dd>
            </div>
            <div>
              <dt className="text-fg-subtle">Melhor colocação</dt>
              <dd className="font-score text-lg">{stats.bestPlacement ? formatOrdinal(stats.bestPlacement) : '—'}</dd>
            </div>
          </dl>
        </Card>
        <Card>
          <CardHeader
            title="Evolução do Elo"
            action={
              eloChange != null ? (
                <span className={eloChange >= 0 ? 'font-score text-sm text-win-fg' : 'font-score text-sm text-loss-fg'}>{formatSigned(eloChange)}</span>
              ) : undefined
            }
          />
          {elo.length >= 2 ? (
            <div aria-label={`Elo foi de ${elo[0]} para ${elo[elo.length - 1]}`} role="img">
              <Sparkline data={elo} height={64} color={team.color} />
              <div className="mt-1 flex justify-between font-score text-xs text-fg-subtle">
                <span>{formatNumber(elo[0])}</span>
                <span>{formatNumber(elo[elo.length - 1])}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">O gráfico aparece depois das primeiras partidas valendo Elo.</p>
          )}
        </Card>
      </div>
      {titles.length > 0 && (
        <Card>
          <CardHeader
            title="Últimos títulos"
            action={
              <button type="button" onClick={onShowTitles} className="text-sm font-medium text-brand-soft hover:underline">
                Ver todos
              </button>
            }
          />
          <ul className="grid gap-2 sm:grid-cols-3">
            {titles.slice(0, 3).map((t) => (
              <li key={t.tournament.id} className="flex items-center gap-2 text-sm">
                <Trophy className="size-4 shrink-0 text-gold" aria-hidden />
                <Link to={`/campeonatos/${t.tournament.id}`} className="truncate hover:text-brand-soft">
                  {t.tournament.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

const SLOTS: RosterSlot[] = ['starter', 'reserve', 'coach']

export function TeamRoster({ team }: { team: Team }) {
  const members = useTeamMembers(team.id)
  const former = useFormerMembers(team.id)
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="grid gap-4">
        {SLOTS.map((slot) => {
          const list = members.filter((m) => m.member.slot === slot)
          if (slot !== 'starter' && list.length === 0) return null
          return (
            <Card key={slot}>
              <CardHeader title={`${rosterSlotPluralLabel[slot]} (${list.length})`} />
              {list.length === 0 ? (
                <p className="text-sm text-fg-muted">Nenhum jogador nesta função.</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {list.map(({ user, isCaptain, member }) => (
                    <li key={user.id}>
                      <Link
                        to={`/jogadores/${user.id}`}
                        className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/5"
                      >
                        <PlayerAvatar user={user} size={40} captain={isCaptain} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 truncate font-semibold">
                            {user.nickname}
                            {isCaptain && <Crown className="size-3.5 shrink-0 text-gold" aria-label="Capitão" />}
                          </p>
                          <p className="text-xs text-fg-subtle">Desde {formatDateShort(member.joinedAt)}</p>
                        </div>
                        {user.positions.length > 0 && <PositionBadges positions={user.positions} max={2} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
      <Card>
        <CardHeader title="Ex-jogadores" />
        {former.length === 0 ? (
          <p className="text-sm text-fg-muted">Ninguém saiu do elenco até agora.</p>
        ) : (
          <ul className="grid gap-1">
            {former.map(({ record, user }) =>
              user ? (
                <li key={record.userId}>
                  <Link to={`/jogadores/${user.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5">
                    <PlayerAvatar user={user} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{user.nickname}</p>
                      <p className="text-xs text-fg-subtle">
                        {formatDateShort(record.joinedAt)} – {record.leftAt ? formatDateShort(record.leftAt) : ''}
                      </p>
                    </div>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </Card>
    </div>
  )
}

export function TeamTitles({ team }: { team: Team }) {
  const [order, setOrder] = useState<'desc' | 'asc'>('desc')
  const titles = useTeamTitles(team.id, order)
  if (!titles.length) return <EmptyState icon={Trophy} title="Nenhum título ainda" description="Os campeonatos vencidos pelo time aparecem aqui." />
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-fg-muted">
          {titles.length} {titles.length === 1 ? 'título' : 'títulos'}
        </p>
        <SegmentedControl
          label="Ordem"
          value={order}
          onChange={setOrder}
          options={[
            { value: 'desc', label: 'Mais recentes', icon: ArrowDownUp },
            { value: 'asc', label: 'Mais antigos' },
          ]}
        />
      </div>
      <ol className="relative grid gap-3 border-s border-line ps-5">
        {titles.map((t) => (
          <li key={t.tournament.id} className="relative">
            <span aria-hidden className="absolute top-5 -left-[27px] size-3 rounded-full bg-gold ring-4 ring-bg" />
            <Card variant="gold" className="flex items-center gap-4">
              <Trophy className="size-8 shrink-0 text-gold" aria-hidden />
              <div className="min-w-0 flex-1">
                <Link to={`/campeonatos/${t.tournament.id}`} className="block truncate font-heading text-lg font-bold hover:text-brand-soft">
                  {t.tournament.name}
                </Link>
                <p className="text-sm text-fg-muted">
                  {formatDateShort(t.at)}
                  {t.season && ` · ${t.season.name}`}
                </p>
              </div>
              <span className="shrink-0 font-score text-sm text-fg-subtle">{formatNumber(t.points)} pts</span>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}

type ResultFilter = 'all' | 'W' | 'L'

export function TeamMatches({ team }: { team: Team }) {
  const history = useTeamHistory(team.id, { order: 'desc' })
  const teams = useTeamsById()
  const [tournamentId, setTournamentId] = useState('')
  const [result, setResult] = useState<ResultFilter>('all')

  const tournamentOptions = useMemo(() => {
    const seen = new Map<string, string>()
    for (const h of history) if (h.tournament && !seen.has(h.tournament.id)) seen.set(h.tournament.id, h.tournament.name)
    return [...seen].map(([value, label]) => ({ value, label }))
  }, [history])

  const groups = useMemo(() => {
    const list = history.filter(
      (h) => (!tournamentId || h.tournament?.id === tournamentId) && (result === 'all' || (result === 'W' ? won(h) : !won(h))),
    )
    const out: { key: string; label: string; items: TeamHistoryEntry[] }[] = []
    for (const h of list) {
      const label = formatMonthYear(h.at)
      const last = out[out.length - 1]
      if (last && last.label === label) last.items.push(h)
      else out.push({ key: `${label}-${out.length}`, label, items: [h] })
    }
    return out
  }, [history, tournamentId, result])

  if (!history.length) return <EmptyState icon={History} title="Sem partidas no histórico" description="As partidas decididas do time aparecem aqui." />

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Select
          aria-label="Filtrar por campeonato"
          value={tournamentId}
          onChange={(e) => setTournamentId(e.target.value)}
          options={[{ value: '', label: 'Todos os campeonatos' }, ...tournamentOptions]}
        />
        <SegmentedControl
          label="Resultado"
          value={result}
          onChange={setResult}
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'W', label: 'Vitórias' },
            { value: 'L', label: 'Derrotas' },
          ]}
        />
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={Swords} variant="inline" title="Nenhuma partida com esses filtros" />
      ) : (
        groups.map((g) => (
          <section key={g.key} aria-label={g.label}>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-fg-subtle uppercase">
              <CalendarDays className="size-3.5" aria-hidden />
              {g.label}
              <span className="font-score">· {g.items.length}</span>
            </h3>
            <ul className="grid gap-2">
              {g.items.map((h) => {
                const a = h.match.teamAId ? teams[h.match.teamAId] : null
                const b = h.match.teamBId ? teams[h.match.teamBId] : null
                return (
                  <li key={h.match.id}>
                    <MatchCard
                      match={h.match}
                      variant="row"
                      perspective={team.id}
                      teamA={a}
                      teamB={b}
                      context={[h.tournament?.name, h.stage?.name].filter(Boolean).join(' · ')}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

export function TeamTournaments({ team }: { team: Team }) {
  const entries = useTeamTournaments(team.id)
  if (!entries.length) return <EmptyState icon={Users} title="Nenhum campeonato disputado" description="Os campeonatos em que o time se inscreveu aparecem aqui." />
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {entries.map(({ tournament, placement }) => (
        <li key={tournament.id}>
          <Card interactive className="flex items-center gap-4">
            <div
              className={
                placement === 1
                  ? 'grid size-12 shrink-0 place-items-center rounded-xl bg-gold/15 font-score text-lg font-bold text-gold'
                  : 'grid size-12 shrink-0 place-items-center rounded-xl bg-white/6 font-score text-lg font-bold'
              }
              aria-label={placement ? `Colocação: ${formatOrdinal(placement)}` : 'Sem colocação final'}
            >
              {placement ? formatOrdinal(placement) : '—'}
            </div>
            <div className="min-w-0 flex-1">
              <Link to={`/campeonatos/${tournament.id}`} className="block truncate font-semibold after:absolute after:inset-0 hover:text-brand-soft">
                {tournament.name}
              </Link>
              <p className="text-xs text-fg-subtle">{formatDateShort(tournament.startsAt)}</p>
            </div>
            <TournamentStatusPill tournament={tournament} />
          </Card>
        </li>
      ))}
    </ul>
  )
}

