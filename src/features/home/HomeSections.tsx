import { useMemo } from 'react'
import { Link } from 'react-router'
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Gavel,
  LogIn,
  Mail,
  ShieldCheck,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import type { Team } from '@/domain/types'
import { Button, ButtonLink, Card, CardList, CardListItem, Countdown, EmptyState, StatusPill } from '@/components/ui'
import {
  Calendar,
  MatchCard,
  MatchCarousel,
  PlayerAvatar,
  SectionHeader,
  TeamLogo,
  TournamentCard,
  matchCircleItem,
} from '@/components/shared'
import {
  useAdminOverview,
  useApp,
  useCalendarItems,
  useClock,
  useMatchesOf,
  useMyInvites,
  useMyNextMatches,
  useMyPendingActions,
  useNotifications,
  useRanking,
  useTeamsById,
  useTournaments,
  type PendingAction,
} from '@/store'
import { addMonths, formatRelative, startOfDay, startOfMonth } from '@/lib/format'
import { cn } from '@/lib/cn'
import { greeting, formatHeroDate, teamLite, toCalendarEvents, useRegisteredCounts, useStageFormats } from './useHomeData'

/* ───────────── Herói ───────────── */

export function HomeHero({
  nickname,
  avatar,
  team,
}: {
  nickname?: string
  avatar?: { nickname: string; avatarUrl: string | null; avatarHue: number }
  team?: Team
}) {
  const now = useClock()
  return (
    <Card className="hud-corners flex flex-wrap items-center gap-4 overflow-hidden">
      {team ? (
        <TeamLogo team={team} size={56} />
      ) : avatar ? (
        <PlayerAvatar user={avatar} size={56} />
      ) : (
        <span className="grid size-14 place-items-center rounded-2xl bg-brand/15 text-brand" aria-hidden>
          <Trophy className="size-7" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-overline text-fg-subtle uppercase">{formatHeroDate(now)}</p>
        <p className="truncate font-heading text-xl font-bold md:text-2xl">
          {greeting(now)}
          {nickname ? `, ${nickname}` : ''}
        </p>
        {team ? (
          <Link to={`/times/${team.id}`} className="text-sm text-fg-muted hover:text-brand-soft">
            {team.name} · <span className="font-score">{team.elo}</span> Elo
          </Link>
        ) : (
          <p className="text-sm text-fg-muted">Campeonatos de CS2 com chaves, check-in e ranking.</p>
        )}
      </div>
      {!nickname && (
        <ButtonLink to="/login" variant="primary" icon={LogIn}>
          Entrar
        </ButtonLink>
      )}
    </Card>
  )
}

/* ───────────── Carrossel de partidas ───────────── */

export function MyMatchesCarousel({ team }: { team: Team }) {
  const now = useClock()
  const matches = useMatchesOf({ teamId: team.id })
  const teams = useTeamsById()
  const { upcoming, recent } = useMemo(() => {
    const done = matches.filter((m) => m.status === 'finished' || m.status === 'walkover' || m.status === 'cancelled')
    const open = matches.filter((m) => !done.includes(m))
    const opp = (m: (typeof matches)[number]) => {
      const id = m.teamAId === team.id ? m.teamBId : m.teamAId
      return teamLite(id ? teams[id] : undefined)
    }
    const recentList = [...done]
      .sort((a, b) => (a.result?.decidedAt ?? a.scheduledAt ?? '').localeCompare(b.result?.decidedAt ?? b.scheduledAt ?? ''))
      .slice(-6)
      .map((m) => matchCircleItem(m, { myTeamId: team.id, opponent: opp(m), now }))
    let marked = false
    const upcomingList = open.slice(0, 8).map((m) => {
      const isNext = !marked && m.status === 'scheduled'
      if (isNext) marked = true
      return matchCircleItem(m, { myTeamId: team.id, opponent: opp(m), now, isNext })
    })
    return { upcoming: upcomingList, recent: recentList }
  }, [matches, teams, team.id, now])

  if (!upcoming.length && !recent.length) return null
  return (
    <section aria-labelledby="home-carousel">
      <SectionHeader id="home-carousel" title="Suas partidas" to="/minhas-partidas" />
      <MatchCarousel upcoming={upcoming} recent={recent} />
    </section>
  )
}

/* ───────────── Precisa da sua atenção ───────────── */

const actionIcon: Record<PendingAction['kind'], typeof Swords> = {
  checkin: CheckCircle2,
  host_room: Swords,
  report: ClipboardCheck,
  confirm: ClipboardCheck,
}

export function AttentionBlock() {
  const actions = useMyPendingActions()
  const invites = useMyInvites()
  const teams = useTeamsById()
  const respondInvite = useApp((s) => s.respondInvite)
  const total = actions.length + invites.length
  if (!total) return null

  const respond = (id: string, accept: boolean) => {
    const r = respondInvite(id, accept)
    useApp.getState().toast(
      r.ok
        ? { kind: 'success', title: accept ? 'Convite aceito' : 'Convite recusado', description: accept ? 'Bem-vindo ao time!' : undefined }
        : { kind: 'error', title: 'Não foi possível responder', description: r.error },
    )
  }

  return (
    <section aria-labelledby="home-attention">
      <SectionHeader id="home-attention" title="Precisa da sua atenção" count={total} />
      <div className="grid gap-3 sm:grid-cols-2">
        {actions.map((a) => {
          const Icon = actionIcon[a.kind]
          const opp = a.opponentId ? teams[a.opponentId] : undefined
          return (
            <Card key={a.id} variant={a.urgent ? 'highlight' : undefined} className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', a.urgent ? 'bg-live/15 text-live-fg' : 'bg-brand/15 text-brand')} aria-hidden>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-fg">{a.title}</p>
                  <p className="text-sm text-fg-muted">{a.description}</p>
                  {opp && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-subtle">
                      <TeamLogo team={opp} size={16} /> vs {opp.name}
                    </p>
                  )}
                </div>
              </div>
              {a.deadline && (
                <Countdown to={a.deadline} label={a.kind === 'checkin' ? 'Check-in fecha em' : 'Prazo em'} className="text-sm" />
              )}
              <ButtonLink to={a.href} variant={a.kind === 'checkin' || a.kind === 'confirm' ? 'primary' : 'secondary'} block>
                {a.kind === 'checkin' ? 'Ir para a sala e fazer check-in' : a.title}
              </ButtonLink>
            </Card>
          )
        })}
        {invites.map((inv) => {
          const t = teams[inv.teamId]
          return (
            <Card key={inv.id} className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                {t ? <TeamLogo team={t} size={40} /> : <Mail className="size-10 text-brand" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-fg">Convite para {t?.name ?? 'um time'}</p>
                  <p className="text-sm text-fg-muted">{inv.message || 'Você foi convidado para entrar no elenco.'}</p>
                  <p className="mt-1 text-xs text-fg-subtle">{formatRelative(inv.createdAt)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" className="flex-1" onClick={() => respond(inv.id, true)}>
                  Aceitar
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => respond(inv.id, false)}>
                  Recusar
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}

/* ───────────── Próxima partida ───────────── */

export function NextMatch({ team }: { team: Team }) {
  const next = useMyNextMatches()[0]
  const teams = useTeamsById()
  const tournaments = useApp((s) => s.db.tournaments)
  const now = useClock()
  return (
    <section aria-labelledby="home-next">
      <SectionHeader id="home-next" title="Próxima partida" />
      {next ? (
        <MatchCard
          variant="card"
          match={next}
          teamA={teamLite(next.teamAId ? teams[next.teamAId] : undefined)}
          teamB={teamLite(next.teamBId ? teams[next.teamBId] : undefined)}
          myTeamId={team.id}
          overline={tournaments[next.tournamentId]?.name}
          now={now}
        />
      ) : (
        <Card>
          <EmptyState
            variant="inline"
            icon={Swords}
            invite
            title="Nenhuma partida marcada"
            description="Inscreva seu time num campeonato para entrar na chave."
            actions={
              <ButtonLink to="/campeonatos" variant="primary">
                Ver campeonatos
              </ButtonLink>
            }
          />
        </Card>
      )}
    </section>
  )
}

/* ───────────── Agenda ───────────── */

export function HomeCalendar({ teamId }: { teamId?: string }) {
  const now = useClock()
  const dayMs = startOfDay(now).getTime()
  const from = useMemo(() => startOfMonth(addMonths(dayMs, -1)).getTime(), [dayMs])
  const to = useMemo(() => addMonths(dayMs, 2).getTime(), [dayMs])
  const items = useCalendarItems({ from, to, teamId })
  const events = useMemo(() => toCalendarEvents(items), [items])
  return (
    <section aria-labelledby="home-agenda">
      <SectionHeader id="home-agenda" title="Agenda" />
      <Calendar
        events={events}
        label="Agenda de partidas e campeonatos"
        emptyDescription="Partidas do seu time, check-ins e prazos de inscrição aparecem aqui."
      />
    </section>
  )
}

/* ───────────── Campeonatos ───────────── */

export function TournamentGrid({
  title,
  id,
  phase,
  teamId,
  to,
  limit = 4,
  emptyText,
}: {
  title: string
  id: string
  phase: 'live' | 'open'
  teamId?: string
  to?: string
  limit?: number
  emptyText?: string
}) {
  const list = useTournaments({ phase, teamId, limit })
  const formats = useStageFormats()
  const counts = useRegisteredCounts()
  if (!list.length && !emptyText) return null
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={title} to={to} count={list.length} />
      {list.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((t) => (
            <TournamentCard key={t.id} tournament={t} formats={formats[t.id]} registeredCount={counts[t.id] ?? 0} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState variant="inline" icon={Trophy} title={emptyText} />
        </Card>
      )}
    </section>
  )
}

/* ───────────── Ranking ───────────── */

export function MiniRanking({ highlightTeamId }: { highlightTeamId?: string }) {
  const rows = useRanking()
  const teams = useTeamsById()
  const top = rows.slice(0, 5)
  return (
    <section aria-labelledby="home-ranking">
      <SectionHeader id="home-ranking" title="Top 5" to="/ranking" linkLabel="Ranking" />
      <Card>
        {top.length ? (
          <CardList>
            {top.map((r) => {
              const t = teams[r.teamId]
              if (!t) return null
              const mine = r.teamId === highlightTeamId
              return (
                <CardListItem key={r.teamId} className={cn('relative flex items-center gap-3', mine && 'bg-brand/8')}>
                  <span className={cn('w-6 text-center font-score text-lg', r.position === 1 ? 'text-brand' : 'text-fg-subtle')}>{r.position}</span>
                  <TeamLogo team={t} size={32} />
                  <Link to={`/times/${t.id}`} className="min-w-0 flex-1 after:absolute after:inset-0">
                    <span className="block truncate font-semibold text-fg">{t.name}</span>
                    <span className="block text-xs text-fg-subtle">
                      {r.wins}V {r.losses}D{r.titles ? ` · ${r.titles} ${r.titles === 1 ? 'título' : 'títulos'}` : ''}
                    </span>
                  </Link>
                  <span className="text-right">
                    <span className="block font-score text-base text-fg">{r.points}</span>
                    <span className="block text-[11px] text-fg-subtle uppercase">pts</span>
                  </span>
                </CardListItem>
              )
            })}
          </CardList>
        ) : (
          <EmptyState variant="inline" icon={Trophy} title="Ranking ainda vazio" description="Os pontos aparecem quando os campeonatos terminarem." />
        )}
      </Card>
    </section>
  )
}

/* ───────────── Notificações ───────────── */

export function LatestNotifications() {
  const list = useNotifications().slice(0, 5)
  const markRead = useApp((s) => s.markNotificationRead)
  return (
    <section aria-labelledby="home-notifs">
      <SectionHeader id="home-notifs" title="Notificações" to="/notificacoes" />
      <Card>
        {list.length ? (
          <CardList>
            {list.map((n) => {
              const body = (
                <>
                  <span className="flex items-center gap-2">
                    {!n.readAt && <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="Não lida" />}
                    <span className="truncate font-medium text-fg">{n.title}</span>
                  </span>
                  <span className="line-clamp-2 text-sm text-fg-muted">{n.body}</span>
                  <span className="text-xs text-fg-subtle">{formatRelative(n.createdAt)}</span>
                </>
              )
              return (
                <CardListItem key={n.id} className="relative">
                  {n.href ? (
                    <Link to={n.href} onClick={() => !n.readAt && markRead(n.id)} className="flex flex-col gap-0.5 after:absolute after:inset-0">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex flex-col gap-0.5">{body}</div>
                  )}
                </CardListItem>
              )
            })}
          </CardList>
        ) : (
          <EmptyState variant="inline" icon={Bell} title="Tudo em dia" description="Avisos de partidas, convites e resultados aparecem aqui." />
        )}
      </Card>
    </section>
  )
}

/* ───────────── Estados especiais ───────────── */

export function NoTeamCard() {
  return (
    <Card variant="highlight">
      <EmptyState
        variant="inline"
        icon={Users}
        invite
        title="Você ainda não tem time"
        description="Crie seu time para se inscrever nos campeonatos, ou encontre uma equipe entre os free agents."
        actions={
          <>
            <ButtonLink to="/times/novo" variant="primary" icon={UserPlus}>
              Criar time
            </ButtonLink>
            <ButtonLink to="/free-agents" variant="secondary">
              Free agents
            </ButtonLink>
          </>
        }
      />
    </Card>
  )
}

export function VisitorCta() {
  return (
    <Card variant="highlight">
      <EmptyState
        variant="inline"
        icon={LogIn}
        invite
        title="Entre para jogar"
        description="Monte seu time, inscreva-se nos campeonatos e acompanhe suas partidas com check-in e placar."
        actions={
          <>
            <ButtonLink to="/login" variant="primary" icon={LogIn}>
              Entrar
            </ButtonLink>
            <ButtonLink to="/campeonatos" variant="secondary">
              Ver campeonatos
            </ButtonLink>
          </>
        }
      />
    </Card>
  )
}

export function AdminSummary() {
  const o = useAdminOverview()
  const items = [
    { label: 'Disputas abertas', value: o.disputes.length, icon: Gavel, to: '/admin/disputas', alert: o.disputes.length > 0 },
    { label: 'Placares aguardando', value: o.awaitingConfirmation.length, icon: ClipboardCheck, to: '/admin/partidas', alert: false },
    { label: 'Check-ins fechando', value: o.checkinsClosing.length, icon: CalendarClock, to: '/admin/partidas', alert: o.checkinsClosing.length > 0 },
    { label: 'Decisões de W.O.', value: o.needsDecision.length, icon: AlertTriangle, to: '/admin/partidas', alert: o.needsDecision.length > 0 },
    { label: 'Inscrições pendentes', value: o.pendingRegistrations.length, icon: Users, to: '/admin/campeonatos', alert: false },
    { label: 'Tickets abertos', value: o.openTickets.length, icon: Mail, to: '/admin/suporte', alert: false },
  ]
  return (
    <section aria-labelledby="home-admin">
      <SectionHeader
        id="home-admin"
        title={
          <span className="inline-flex items-center gap-2">
            Administração <StatusPill label="Admin" tone="admin" icon={ShieldCheck} />
          </span>
        }
        to="/admin"
        linkLabel="Painel"
      />
      <Card>
        <ul className="grid grid-cols-2 gap-2">
          {items.map((it) => (
            <li key={it.label}>
              <Link
                to={it.to}
                className="flex h-full flex-col gap-1 rounded-xl bg-surface-3 p-3 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <it.icon className={cn('size-4', it.alert ? 'text-live-fg' : 'text-fg-subtle')} aria-hidden />
                <span className={cn('font-score text-2xl', it.alert ? 'text-live-fg' : 'text-fg')}>{it.value}</span>
                <span className="text-xs text-fg-muted">{it.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
