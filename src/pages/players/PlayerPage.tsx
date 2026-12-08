import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CalendarDays, ExternalLink, History, MapPin, Swords, Trophy, UserPlus, UserX } from 'lucide-react'
import { useApp } from '@/store/useApp'
import { useCurrentUserId, useMyTeam, useIsCaptain, useTeamsById, useUser, useUserMemberships } from '@/store/selectors'
import { getMatchesOf, getTeamTitles } from '@/store/queries'
import { PageHeader, SectionHeader } from '@/components/shared/PageHeader'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { PositionBadges } from '@/components/shared/PositionBadges'
import { MatchCard } from '@/components/shared/MatchCard'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Button, ButtonAnchor } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusPill } from '@/components/ui/StatusPill'
import { GcChip, YouChip } from '@/components/ui/Badge'
import { TitleTimeline } from '@/components/ui/Timeline'
import { formatDateShort, formatMonthYear } from '@/lib/format'
import { BRAZIL_STATES, userRoleLabel } from '@/lib/labels'
import { InviteSheet } from '@/features/roster/shared'

export default function PlayerPage() {
  const { id } = useParams()
  const user = useUser(id)
  const meId = useCurrentUserId()
  const myTeam = useMyTeam()
  const iAmCaptain = useIsCaptain()
  const teamsById = useTeamsById()
  const memberships = useUserMemberships(id)
  const tournaments = useApp((s) => s.db.tournaments)
  const seasons = useApp((s) => s.db.seasons)
  const matches = useApp((s) => s.db.matches)
  const hasPendingInvite = useApp((s) =>
    Object.values(s.db.invites).some((i) => i.userId === id && i.teamId === myTeam?.id && i.status === 'pending'),
  )
  const [inviteOpen, setInviteOpen] = useState(false)

  const currentTeam = user?.teamId ? teamsById[user.teamId] : undefined

  /** Títulos conquistados enquanto o jogador estava no time. */
  const titles = useMemo(() => {
    const out: { id: string; date: string; placement: number; title: string; href: string; description: string }[] = []
    const seen = new Set<string>()
    for (const m of memberships) {
      if (!m.team) continue
      for (const t of getTeamTitles({ tournaments, seasons }, m.team.id)) {
        const at = t.at
        if (at < m.record.joinedAt || (m.record.leftAt && at > m.record.leftAt)) continue
        if (seen.has(t.tournament.id)) continue
        seen.add(t.tournament.id)
        out.push({
          id: t.tournament.id,
          date: at,
          placement: 1,
          title: t.tournament.name,
          href: `/campeonatos/${t.tournament.id}`,
          description: `Campeão por ${m.team.name}`,
        })
      }
    }
    return out.sort((a, b) => b.date.localeCompare(a.date))
  }, [memberships, tournaments, seasons])

  const recent = useMemo(
    () => (currentTeam ? getMatchesOf({ matches, tournaments }, { teamId: currentTeam.id, status: ['finished', 'walkover'], sort: 'recent', limit: 5 }) : []),
    [currentTeam, matches, tournaments],
  )

  if (!user) {
    return (
      <>
        <PageHeader title="Jogador" back="/free-agents" />
        <EmptyState icon={UserX} title="Jogador não encontrado" description="O perfil pode ter sido removido ou o link está incorreto." variant="page" />
      </>
    )
  }

  const isMe = user.id === meId
  const canInvite = !!myTeam && iAmCaptain && !user.teamId && !user.bannedAt && user.role !== 'admin' && !isMe
  const ufName = BRAZIL_STATES.find((s) => s.uf === user.state)?.name

  return (
    <>
      <PageHeader title={user.nickname} description="Perfil público do jogador" back avatar={<PlayerAvatar user={user} size={36} />} />

      <div className="space-y-6">
        {/* Cabeçalho do perfil */}
        <Card variant="highlight" className="overflow-hidden">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <PlayerAvatar user={user} size={96} ring captain={!!currentTeam && currentTeam.captainId === user.id} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-heading text-2xl font-bold text-fg sm:text-3xl">{user.nickname}</h2>
                {isMe && <YouChip />}
                {user.role !== 'player' && <StatusPill label={userRoleLabel[user.role]} tone="info" />}
                {user.bannedAt && <StatusPill label="Suspenso" tone="loss" />}
              </div>
              {user.realName && <p className="text-sm text-fg-muted">{user.realName}</p>}
              <div className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
                <GcChip level={user.gcLevel} />
                {user.state && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-4" aria-hidden />
                    {ufName ?? user.state}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-4" aria-hidden />
                  Desde {formatMonthYear(user.createdAt)}
                </span>
              </div>
              <PositionBadges positions={user.positions} size="md" />
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              {canInvite &&
                (hasPendingInvite ? (
                  <StatusPill label="Convite pendente" tone="info" />
                ) : (
                  <Button variant="primary" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                    Convidar para meu time
                  </Button>
                ))}
              {user.gcProfileUrl && (
                <ButtonAnchor href={user.gcProfileUrl} target="_blank" rel="noopener noreferrer" variant="secondary" iconRight={ExternalLink}>
                  Perfil GamersClub
                </ButtonAnchor>
              )}
            </div>
          </div>
          {user.bio && <p className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-fg-muted">{user.bio}</p>}
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Time atual */}
            <section aria-labelledby="time-atual" className="space-y-3">
              <SectionHeader id="time-atual" title="Time atual" />
              {currentTeam ? (
                <Card as={Link} to={`/times/${currentTeam.id}`} interactive className="flex items-center gap-4">
                  <TeamLogo team={currentTeam} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-lg font-bold text-fg">{currentTeam.name}</p>
                    <p className="text-sm text-fg-muted">
                      [{currentTeam.tag}] · Elo {currentTeam.elo}
                      {currentTeam.captainId === user.id ? ' · Capitão' : ''}
                    </p>
                  </div>
                </Card>
              ) : (
                <EmptyState
                  icon={UserPlus}
                  title="Sem time no momento"
                  description="Este jogador está livre para receber convites."
                  variant="inline"
                  actions={
                    <Link to="/free-agents" className="text-sm font-semibold text-brand-soft hover:underline">
                      Ver free agents
                    </Link>
                  }
                />
              )}
            </section>

            {/* Partidas recentes */}
            <section aria-labelledby="partidas-recentes" className="space-y-3">
              <SectionHeader id="partidas-recentes" title="Partidas recentes" />
              {recent.length === 0 ? (
                <EmptyState icon={Swords} title="Nenhuma partida recente" description="As partidas do time atual aparecem aqui." variant="inline" />
              ) : (
                <div className="space-y-2">
                  {recent.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      variant="row"
                      teamA={m.teamAId ? teamsById[m.teamAId] : null}
                      teamB={m.teamBId ? teamsById[m.teamBId] : null}
                      perspective={currentTeam?.id}
                      context={tournaments[m.tournamentId]?.name}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section aria-labelledby="titulos" className="space-y-3">
              <SectionHeader id="titulos" title="Títulos" count={titles.length} />
              {titles.length ? (
                <TitleTimeline items={titles} />
              ) : (
                <EmptyState icon={Trophy} title="Nenhum título ainda" variant="inline" />
              )}
            </section>

            <section aria-labelledby="historico" className="space-y-3">
              <SectionHeader id="historico" title="Histórico de times" />
              {memberships.length === 0 ? (
                <EmptyState icon={History} title="Sem histórico de times" variant="inline" />
              ) : (
                <ol className="relative space-y-4 border-l border-line pl-5">
                  {memberships.map(({ record, team }) => (
                    <li key={`${record.teamId}-${record.joinedAt}`} className="relative">
                      <span
                        className={`absolute top-3 -left-[26px] size-2.5 rounded-full ring-4 ring-bg ${record.leftAt ? 'bg-fg-subtle' : 'bg-brand'}`}
                        aria-hidden
                      />
                      <div className="flex items-center gap-3">
                        <TeamLogo team={team ?? null} size={32} />
                        <div className="min-w-0">
                          {team ? (
                            <Link to={`/times/${team.id}`} className="block truncate font-semibold text-fg hover:underline">
                              {team.name}
                            </Link>
                          ) : (
                            <span className="font-semibold text-fg-muted">Time removido</span>
                          )}
                          <p className="text-xs text-fg-muted">
                            {formatDateShort(record.joinedAt)} – {record.leftAt ? formatDateShort(record.leftAt) : 'atual'}
                          </p>
                        </div>
                        {!record.leftAt && <StatusPill label="Atual" tone="success" className="ml-auto" />}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      </div>

      {canInvite && myTeam && <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} teamId={myTeam.id} presetUserId={user.id} />}
    </>
  )
}
