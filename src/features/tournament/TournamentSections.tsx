import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarClock, ChevronDown, Flag, ListChecks, Medal, Network, ScrollText, Swords, Trophy, Users } from 'lucide-react'
import type { ID, Match, Stage, Team, Tournament, User } from '@/domain/types'
import { MatchCard, PlayerAvatar, SectionHeader, TeamLogo } from '@/components/shared'
import { Card, CardHeader, EmptyState, FormatChip, PlacementPill, RegistrationStatusPill, SegmentedControl, Tag, YouChip } from '@/components/ui'
import { StageSummary, StageView } from '@/components/bracket'
import type { RegistrationEntry } from '@/store/queries'
import { formatNumber, formatOverlineDate, formatPlacementRange } from '@/lib/format'
import { rosterSlotLabel, seedingMethodLabel, stageStatusLabel } from '@/lib/labels'
import { cn } from '@/lib/cn'

const DONE: Match['status'][] = ['finished', 'walkover', 'cancelled']

/* ───────────── Visão geral ───────────── */

export function OverviewTab({
  tournament: t,
  stages,
  teams,
  myTeamId,
}: {
  tournament: Tournament
  stages: Stage[]
  teams: Record<ID, Team>
  myTeamId: ID | null
}) {
  const champion = t.championTeamId ? teams[t.championTeamId] : undefined
  const placements = [...(t.placements ?? [])].sort((a, b) => a.placement - b.placement)
  const schedule = [
    { label: 'Abertura das inscrições', at: t.registrationOpensAt },
    { label: 'Encerramento das inscrições', at: t.registrationClosesAt },
    { label: 'Início do campeonato', at: t.startsAt },
    ...stages.filter((s) => s.startsAt).map((s) => ({ label: `Início · ${s.name}`, at: s.startsAt! })),
    ...(t.endsAt ? [{ label: 'Encerramento', at: t.endsAt }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at))

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {t.status === 'finished' && champion && (
          <Card variant="gold" className="flex items-center gap-4">
            <Trophy className="size-10 shrink-0 text-gold" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-wide text-fg-muted">Campeão</p>
              <Link to={`/times/${champion.id}`} className="flex items-center gap-2 font-heading text-h3 hover:underline">
                <TeamLogo team={champion} size={36} />
                <span className="truncate">{champion.name}</span>
              </Link>
            </div>
          </Card>
        )}

        <Card>
          <CardHeader title="Sobre o campeonato" as="h2" />
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{t.description || 'Sem descrição.'}</p>
        </Card>

        <Card>
          <CardHeader title="Formato" as="h2" />
          {stages.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">Os estágios ainda não foram definidos.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {stages.map((s, i) => (
                <li key={s.id} className="flex gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-inset ring-line">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/15 font-heading text-brand-soft">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{s.name}</p>
                      <FormatChip format={s.format} size="sm" />
                      <Tag size="sm">{stageStatusLabel[s.status]}</Tag>
                    </div>
                    <StageSummary stage={s} variant="chips" detailed teamCount={i === 0 ? t.maxTeams : undefined} />
                    <p className="text-xs text-fg-muted">Seeding: {seedingMethodLabel[s.seeding]}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        {placements.length > 0 && (
          <Card>
            <CardHeader title="Colocações finais" as="h2" />
            <ol className="mt-3 divide-y divide-line">
              {placements.map((p) => {
                const team = teams[p.teamId]
                return (
                  <li key={p.teamId} className={cn('flex items-center gap-3 py-2.5', p.teamId === myTeamId && 'text-brand-soft')}>
                    <PlacementPill place={p.placement} />
                    <TeamLogo team={team} size={28} />
                    <Link to={`/times/${p.teamId}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                      {team?.name ?? 'Time removido'}
                    </Link>
                    {p.teamId === myTeamId && <YouChip />}
                    <span className="text-sm tabular-nums text-fg-muted">{formatNumber(p.points)} pts</span>
                  </li>
                )
              })}
            </ol>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Cronograma" as="h2" />
          <ol className="mt-3 space-y-3">
            {schedule.map((item) => (
              <li key={item.label + item.at} className="flex items-start gap-3">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand-soft" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-fg-muted">{formatOverlineDate(item.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <CardHeader title="Pontos por colocação" as="h2" />
          {t.placementPoints.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">Este campeonato não distribui pontos de ranking.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {t.placementPoints.map((p) => (
                <li key={`${p.from}-${p.to}`} className="flex items-center justify-between py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <Medal className="size-4 text-fg-muted" aria-hidden />
                    {formatPlacementRange(p.from, p.to)}
                  </span>
                  <span className="font-semibold tabular-nums">{formatNumber(p.points)} pts</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ───────────── Chaves ───────────── */

export function BracketsTab({
  stages,
  matches,
  teams,
  myTeamId,
  now,
  stageId,
  onStageChange,
}: {
  stages: Stage[]
  matches: Match[]
  teams: Record<ID, Team>
  myTeamId: ID | null
  now: number
  stageId: ID | null
  onStageChange: (id: ID) => void
}) {
  const stage = stages.find((s) => s.id === stageId) ?? stages[0]
  const stageMatches = useMemo(() => (stage ? matches.filter((m) => m.stageId === stage.id) : []), [matches, stage])
  if (!stage) return <EmptyState icon={Network} title="Sem chaves ainda" description="As chaves aparecem quando a organização definir os estágios." />

  return (
    <div className="space-y-4">
      {stages.length > 1 && (
        <div className="max-w-full overflow-x-auto">
          <SegmentedControl
            label="Estágio"
            value={stage.id}
            onChange={onStageChange}
            options={stages.map((s) => ({ value: s.id, label: s.name }))}
          />
        </div>
      )}
      {stageMatches.length === 0 && stage.status === 'pending' ? (
        <EmptyState
          icon={Network}
          title={`${stage.name} ainda não foi gerado`}
          description="A chave deste estágio será publicada quando a organização gerar os confrontos."
        />
      ) : (
        <StageView stage={stage} matches={stageMatches} teams={teams} highlightTeamId={myTeamId} now={now} />
      )}
    </div>
  )
}

/* ───────────── Partidas ───────────── */

type MatchFilterKey = 'all' | 'upcoming' | 'finished' | 'mine'

export function MatchesTab({
  stages,
  matches,
  teams,
  myTeamId,
  now,
}: {
  stages: Stage[]
  matches: Match[]
  teams: Record<ID, Team>
  myTeamId: ID | null
  now: number
}) {
  const [filter, setFilter] = useState<MatchFilterKey>('all')
  const filtered = matches.filter((m) => {
    if (filter === 'upcoming') return !DONE.includes(m.status)
    if (filter === 'finished') return m.status === 'finished' || m.status === 'walkover'
    if (filter === 'mine') return !!myTeamId && (m.teamAId === myTeamId || m.teamBId === myTeamId)
    return true
  })

  const groups = stages
    .map((stage) => {
      const byRound = new Map<string, Match[]>()
      for (const m of filtered.filter((x) => x.stageId === stage.id)) {
        const group = stage.groups.find((g) => g.id === m.groupId)
        const key = group && stage.groups.length > 1 ? `${group.name} · Rodada ${m.round}` : m.label || `Rodada ${m.round}`
        byRound.set(key, [...(byRound.get(key) ?? []), m])
      }
      return { stage, rounds: [...byRound.entries()] }
    })
    .filter((g) => g.rounds.length > 0)

  const options: { value: MatchFilterKey; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'upcoming', label: 'Próximas' },
    { value: 'finished', label: 'Finalizadas' },
    ...(myTeamId ? [{ value: 'mine' as const, label: 'Minhas' }] : []),
  ]

  return (
    <div className="space-y-5">
      <SegmentedControl label="Filtrar partidas" value={filter} onChange={setFilter} options={options} />
      {groups.length === 0 ? (
        <EmptyState
          icon={Swords}
          title="Nenhuma partida encontrada"
          description={matches.length === 0 ? 'As partidas aparecem quando as chaves forem geradas.' : 'Nenhuma partida corresponde a este filtro.'}
        />
      ) : (
        groups.map(({ stage, rounds }) => (
          <section key={stage.id} aria-labelledby={`st-${stage.id}`} className="space-y-3">
            <SectionHeader id={`st-${stage.id}`} title={stage.name} count={rounds.reduce((n, [, ms]) => n + ms.length, 0)} />
            {rounds.map(([label, ms]) => (
              <div key={label} className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{label}</h3>
                <div className="grid gap-2 xl:grid-cols-2">
                  {ms.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      variant="row"
                      teamA={m.teamAId ? teams[m.teamAId] : null}
                      teamB={m.teamBId ? teams[m.teamBId] : null}
                      myTeamId={myTeamId}
                      highlight={!!myTeamId && (m.teamAId === myTeamId || m.teamBId === myTeamId)}
                      to={`/partidas/${m.id}`}
                      now={now}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  )
}

/* ───────────── Times ───────────── */

export function TeamsTab({ entries, users, myTeamId }: { entries: RegistrationEntry[]; users: Record<ID, User>; myTeamId: ID | null }) {
  const visible = entries.filter((e) => e.registration.status !== 'withdrawn')
  if (visible.length === 0)
    return <EmptyState icon={Users} title="Nenhum time inscrito" description="Os times inscritos aparecem aqui assim que as inscrições forem feitas." />

  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {visible.map(({ registration: r, team }) => {
        const roster = r.rosterUserIds.map((id) => users[id]).filter(Boolean)
        const slotOf = (uid: ID) => team?.members.find((m) => m.userId === uid)?.slot
        return (
          <li key={r.id}>
            <Card variant={r.teamId === myTeamId ? 'highlight' : undefined} className="h-full">
              <div className="flex items-center gap-3">
                <span className="w-8 shrink-0 text-center font-heading text-fg-muted tabular-nums" title="Seed">
                  {r.seed != null ? `#${r.seed}` : '–'}
                </span>
                <TeamLogo team={team} size={40} />
                <div className="min-w-0 flex-1">
                  <Link to={`/times/${r.teamId}`} className="block truncate font-semibold hover:underline">
                    {team?.name ?? 'Time removido'}
                  </Link>
                  <p className="text-xs text-fg-muted">Elo {team ? formatNumber(team.elo) : '–'}</p>
                </div>
                {r.teamId === myTeamId && <YouChip />}
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <RegistrationStatusPill status={r.status} />
                <span className="text-xs text-fg-muted">{roster.length} jogadores</span>
              </div>
              <details className="group mt-3">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-brand-soft">
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                  Ver elenco
                </summary>
                <ul className="mt-2 space-y-2">
                  {roster.map((u) => {
                    const slot = slotOf(u.id)
                    return (
                      <li key={u.id} className="flex items-center gap-2 text-sm">
                        <PlayerAvatar user={u} size={28} captain={team?.captainId === u.id} />
                        <Link to={`/jogadores/${u.id}`} className="min-w-0 flex-1 truncate hover:underline">
                          {u.nickname}
                        </Link>
                        {slot && <span className="text-xs text-fg-muted">{rosterSlotLabel[slot]}</span>}
                      </li>
                    )
                  })}
                </ul>
              </details>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}

/* ───────────── Regras ───────────── */

export function RulesTab({ tournament: t }: { tournament: Tournament }) {
  const derived = [
    {
      icon: Flag,
      title: 'Check-in',
      text: `Abre ${t.checkInOpensMinutes} min antes de cada partida e fecha ${t.checkInClosesMinutes} min antes do horário marcado. Os dois capitães (ou jogadores do elenco) precisam confirmar presença.`,
    },
    {
      icon: Swords,
      title: 'W.O.',
      text: `Time que não fizer check-in até ${t.checkInClosesMinutes} min antes da partida perde por W.O. Se nenhum dos dois fizer, a organização decide o resultado.`,
    },
    {
      icon: ListChecks,
      title: 'Reporte de placar',
      text: `Após jogar na GamersClub, um capitão reporta o placar com o link da partida. O outro tem ${t.reportConfirmMinutes} min para confirmar ou contestar; sem resposta, o placar é confirmado automaticamente.`,
    },
    {
      icon: Users,
      title: 'Elenco',
      text: `De ${t.minRoster} a ${t.maxRoster} jogadores por time${t.minGcLevel != null ? `, todos com nível GC ${t.minGcLevel} ou superior` : ''}. O elenco fica travado durante o campeonato.`,
    },
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Regulamento" as="h2" />
        {t.rules ? (
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{t.rules}</p>
        ) : (
          <EmptyState variant="inline" icon={ScrollText} title="Regulamento não publicado" />
        )}
      </Card>
      <div className="space-y-3">
        {derived.map((d) => (
          <Card key={d.title}>
            <div className="flex items-center gap-2">
              <d.icon className="size-4 text-brand-soft" aria-hidden />
              <h3 className="font-semibold">{d.title}</h3>
            </div>
            <p className="mt-1.5 text-sm text-fg-muted">{d.text}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
