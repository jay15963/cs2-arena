/**
 * Hooks de leitura do store. Regras para não causar loops/re-renders no zustand v5:
 * - o seletor passado ao `useApp` só devolve referências já existentes no estado (entidades, coleções) ou primitivos;
 * - listas/objetos derivados são montados em `useMemo` sobre essas fatias estáveis (o store reaproveita as
 *   coleções que não mudaram em cada ação);
 * - filtros passados como objeto literal são normalizados por `JSON.stringify` (pode passar `{...}` inline).
 */
import { useMemo, useRef } from 'react'
import { useNow } from '@/lib/hooks/useNow'
import { isAdmin } from '@/domain/db'
import type { SeasonScope } from '@/domain/ranking'
import type {
  AuditLogEntry,
  Dispute,
  ID,
  Match,
  Notification,
  Season,
  Stage,
  StandingRow,
  SupportTicket,
  Team,
  TeamRankingRow,
  Tournament,
  User,
} from '@/domain/types'
import {
  countTournamentsByPhase,
  getActiveSeason,
  getAdminOverview,
  getArchivedTournaments,
  getAuditLog,
  getCalendarItems,
  getCurrentStage,
  getDisputes,
  getFinishedTournaments,
  getFormerMembers,
  getFreeAgentPosts,
  getHallOfFame,
  getInvitableUsers,
  getMatchesOf,
  getMatchRoster,
  getMyNextMatches,
  getNotifications,
  getPendingActions,
  getRanking,
  getRegistrations,
  getSeasons,
  getStagesOf,
  getStandings,
  getTeamHistory,
  getTeamInvites,
  getTeamJoinRequests,
  getTeamLock,
  getTeamMembers,
  getTeamPlacements,
  getTeamRankingTrend,
  getTeamRegistration,
  getTeams,
  getTeamStats,
  getTeamTitles,
  getTeamTournaments,
  getTickets,
  getTournaments,
  getTournamentSlots,
  getUnreadCount,
  getUserInvites,
  getUserJoinRequests,
  getUserMemberships,
  type AdminOverview,
  type CalendarItem,
  type DisputeFilter,
  type FreeAgentFilter,
  type HallOfFame,
  type MatchFilter,
  type MembershipEntry,
  type PendingAction,
  type RegistrationEntry,
  type TeamFilter,
  type TeamHistoryEntry,
  type TeamMemberEntry,
  type TeamPlacementEntry,
  type TeamStats,
  type TeamTournamentEntry,
  type TicketScope,
  type TournamentFilter,
  type TournamentPhase,
} from './queries'
import { useApp, type Session } from './useApp'

export type {
  AdminOverview,
  CalendarItem,
  CalendarItemKind,
  DisputeFilter,
  FreeAgentFilter,
  HallOfFame,
  HallOfFameChampion,
  HallOfFameTeam,
  MatchFilter,
  MembershipEntry,
  PendingAction,
  PendingActionKind,
  RegistrationEntry,
  TeamFilter,
  TeamHistoryEntry,
  TeamMatchOutcome,
  TeamMemberEntry,
  TeamPlacementEntry,
  TeamStats,
  TeamTournamentEntry,
  TicketScope,
  TournamentFilter,
  TournamentPhase,
} from './queries'

type Maybe<T> = T | null | undefined

/* ───────────────────────── Utilidades internas ───────────────────────── */

/** Chave estável para filtros passados como objeto literal. */
function useStableKey<T>(value: T): T {
  const key = JSON.stringify(value ?? null)
  const ref = useRef<{ key: string; value: T }>({ key, value })
  if (ref.current.key !== key) ref.current = { key, value }
  return ref.current.value
}

const CLOCK_INTERVAL = 30_000

/**
 * "Agora" (ms), quantizado e atualizado a cada 30 s. Usa o relógio único do app (`useNow`), então todos os
 * hooks e componentes que pedem o mesmo intervalo enxergam exatamente o mesmo instante.
 */
export function useClock(): number {
  return useNow(CLOCK_INTERVAL)
}

/** Devolve a lista anterior quando os itens são equivalentes (evita re-render a cada tique do relógio). */
function useStableList<T>(list: T[], same: (a: T, b: T) => boolean): T[] {
  const ref = useRef<T[]>(list)
  const prev = ref.current
  if (prev !== list && (prev.length !== list.length || prev.some((p, i) => !same(p, list[i] as T)))) {
    ref.current = list
  }
  return ref.current
}

/* ───────────────────────── Sessão ───────────────────────── */

export function useSession(): Session {
  return useApp((s) => s.session)
}

export function useCurrentUserId(): ID | null {
  return useApp((s) => s.session.userId)
}

export function useCurrentUser(): User | undefined {
  return useApp((s) => (s.session.userId ? s.db.users[s.session.userId] : undefined))
}

export function useIsAdmin(): boolean {
  return useApp((s) => isAdmin(s.session.userId ? s.db.users[s.session.userId] : undefined))
}

/** Time atual do usuário logado (ignora time dissolvido). */
export function useMyTeam(): Team | undefined {
  return useApp((s) => {
    const user = s.session.userId ? s.db.users[s.session.userId] : undefined
    const team = user?.teamId ? s.db.teams[user.teamId] : undefined
    return team && !team.disbandedAt ? team : undefined
  })
}

/** O usuário logado é capitão do time informado (ou do próprio time, se omitido)? */
export function useIsCaptain(teamId?: Maybe<ID>): boolean {
  return useApp((s) => {
    const userId = s.session.userId
    if (!userId) return false
    const id = teamId ?? s.db.users[userId]?.teamId
    return !!id && s.db.teams[id]?.captainId === userId
  })
}

export function useUnreadCount(): number {
  return useApp((s) => getUnreadCount(s.db, s.session.userId))
}

/* ───────────────────────── Entidades por id ───────────────────────── */

export function useUser(id: Maybe<ID>): User | undefined {
  return useApp((s) => (id ? s.db.users[id] : undefined))
}

export function useTeam(id: Maybe<ID>): Team | undefined {
  return useApp((s) => (id ? s.db.teams[id] : undefined))
}

export function useTournament(id: Maybe<ID>): Tournament | undefined {
  return useApp((s) => (id ? s.db.tournaments[id] : undefined))
}

export function useStage(id: Maybe<ID>): Stage | undefined {
  return useApp((s) => (id ? s.db.stages[id] : undefined))
}

export function useMatch(id: Maybe<ID>): Match | undefined {
  return useApp((s) => (id ? s.db.matches[id] : undefined))
}

export function useDispute(id: Maybe<ID>): Dispute | undefined {
  return useApp((s) => (id ? s.db.disputes[id] : undefined))
}

export function useTicket(id: Maybe<ID>): SupportTicket | undefined {
  return useApp((s) => (id ? s.db.tickets[id] : undefined))
}

export function useSeason(id: Maybe<ID>): Season | undefined {
  return useApp((s) => (id ? s.db.seasons[id] : undefined))
}

/** Usuários por id (para listas que já têm os ids). */
export function useUsersById(): Record<ID, User> {
  return useApp((s) => s.db.users)
}

/** Times por id. */
export function useTeamsById(): Record<ID, Team> {
  return useApp((s) => s.db.teams)
}

/* ───────────────────────── Campeonatos ───────────────────────── */

export function useTournaments(filter: TournamentFilter = {}): Tournament[] {
  const tournaments = useApp((s) => s.db.tournaments)
  const registrations = useApp((s) => s.db.registrations)
  const f = useStableKey(filter)
  return useMemo(() => getTournaments({ tournaments, registrations }, f), [tournaments, registrations, f])
}

export function useTournamentPhaseCounts(): Record<TournamentPhase, number> {
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => countTournamentsByPhase({ tournaments }), [tournaments])
}

export function useArchivedTournaments(): Tournament[] {
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => getArchivedTournaments({ tournaments }), [tournaments])
}

export function useFinishedTournaments(seasonId?: Maybe<ID>): Tournament[] {
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => getFinishedTournaments({ tournaments }, seasonId ?? undefined), [tournaments, seasonId])
}

export function useStagesOf(tournamentId: Maybe<ID>): Stage[] {
  const stages = useApp((s) => s.db.stages)
  return useMemo(() => getStagesOf({ stages }, tournamentId), [stages, tournamentId])
}

export function useCurrentStage(tournamentId: Maybe<ID>): Stage | undefined {
  const stages = useApp((s) => s.db.stages)
  return useMemo(() => getCurrentStage({ stages }, tournamentId), [stages, tournamentId])
}

export function useRegistrations(tournamentId: Maybe<ID>, status?: RegistrationEntry['registration']['status']): RegistrationEntry[] {
  const registrations = useApp((s) => s.db.registrations)
  const teams = useApp((s) => s.db.teams)
  return useMemo(() => getRegistrations({ registrations, teams }, tournamentId, status), [registrations, teams, tournamentId, status])
}

/** Inscrição ativa do time (padrão: meu time) no campeonato. */
export function useTeamRegistration(tournamentId: Maybe<ID>, teamId?: Maybe<ID>) {
  const myTeam = useMyTeam()
  const id = teamId ?? myTeam?.id
  return useApp((s) => getTeamRegistration(s.db, tournamentId, id))
}

export function useTournamentSlots(tournamentId: Maybe<ID>) {
  const registrations = useApp((s) => s.db.registrations)
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => getTournamentSlots({ registrations, tournaments }, tournamentId), [registrations, tournaments, tournamentId])
}

/* ───────────────────────── Partidas ───────────────────────── */

export function useMatchesOf(filter: MatchFilter = {}): Match[] {
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  const f = useStableKey(filter)
  return useMemo(() => getMatchesOf({ matches, tournaments }, f), [matches, tournaments, f])
}

/** Próximas partidas do meu time (não encerradas), por horário. */
export function useMyNextMatches(): Match[] {
  const userId = useApp((s) => s.session.userId)
  const users = useApp((s) => s.db.users)
  const teams = useApp((s) => s.db.teams)
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => getMyNextMatches({ users, teams, matches, tournaments }, userId), [users, teams, matches, tournaments, userId])
}

/** Check-ins, salas a criar, placares a informar e a confirmar do usuário logado (prazo mais próximo primeiro). */
export function useMyPendingActions(): PendingAction[] {
  const userId = useApp((s) => s.session.userId)
  const users = useApp((s) => s.db.users)
  const teams = useApp((s) => s.db.teams)
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  const registrations = useApp((s) => s.db.registrations)
  const now = useClock()
  const list = useMemo(
    () => getPendingActions({ users, teams, matches, tournaments, registrations }, userId, now),
    [users, teams, matches, tournaments, registrations, userId, now],
  )
  return useStableList(list, (a, b) => a.id === b.id && a.match === b.match && a.urgent === b.urgent && a.deadline === b.deadline)
}

export function useMatchRoster(match: Maybe<Match>, side: 'A' | 'B'): User[] {
  const registrations = useApp((s) => s.db.registrations)
  const teams = useApp((s) => s.db.teams)
  const users = useApp((s) => s.db.users)
  return useMemo(() => getMatchRoster({ registrations, teams, users }, match ?? undefined, side), [registrations, teams, users, match, side])
}

/* ───────────────────────── Classificação e ranking ───────────────────────── */

export function useStandings(stageId: Maybe<ID>, groupId?: Maybe<ID>): StandingRow[] {
  const stages = useApp((s) => s.db.stages)
  const matches = useApp((s) => s.db.matches)
  return useMemo(() => getStandings({ stages, matches }, stageId, groupId ?? undefined), [stages, matches, stageId, groupId])
}

/** Ranking da temporada (`undefined` = ativa; `'all'` = todas). */
export function useRanking(seasonId?: Maybe<SeasonScope>): TeamRankingRow[] {
  const seasons = useApp((s) => s.db.seasons)
  const tournaments = useApp((s) => s.db.tournaments)
  const matches = useApp((s) => s.db.matches)
  const teams = useApp((s) => s.db.teams)
  const rankingSnapshots = useApp((s) => s.db.rankingSnapshots)
  return useMemo(
    () => getRanking({ seasons, tournaments, matches, teams, rankingSnapshots }, seasonId),
    [seasons, tournaments, matches, teams, rankingSnapshots, seasonId],
  )
}

export function useActiveSeason(): Season | undefined {
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(() => getActiveSeason({ seasons }), [seasons])
}

export function useSeasons(): Season[] {
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(() => getSeasons({ seasons }), [seasons])
}

export function useTeamRankingTrend(teamId: Maybe<ID>, seasonId?: Maybe<ID>) {
  const rankingSnapshots = useApp((s) => s.db.rankingSnapshots)
  return useMemo(() => getTeamRankingTrend({ rankingSnapshots }, teamId, seasonId ?? undefined), [rankingSnapshots, teamId, seasonId])
}

/* ───────────────────────── Times ───────────────────────── */

export function useTeams(filter: TeamFilter = {}): Team[] {
  const teams = useApp((s) => s.db.teams)
  const f = useStableKey(filter)
  return useMemo(() => getTeams({ teams }, f), [teams, f])
}

export function useTeamMembers(teamId: Maybe<ID>): TeamMemberEntry[] {
  const teams = useApp((s) => s.db.teams)
  const users = useApp((s) => s.db.users)
  return useMemo(() => getTeamMembers({ teams, users }, teamId), [teams, users, teamId])
}

export function useFormerMembers(teamId: Maybe<ID>): MembershipEntry[] {
  const teams = useApp((s) => s.db.teams)
  const users = useApp((s) => s.db.users)
  const memberships = useApp((s) => s.db.memberships)
  return useMemo(() => getFormerMembers({ teams, users, memberships }, teamId), [teams, users, memberships, teamId])
}

export function useUserMemberships(userId: Maybe<ID>): MembershipEntry[] {
  const teams = useApp((s) => s.db.teams)
  const users = useApp((s) => s.db.users)
  const memberships = useApp((s) => s.db.memberships)
  return useMemo(() => getUserMemberships({ teams, users, memberships }, userId), [teams, users, memberships, userId])
}

/** Campeonato que trava o elenco do time (ou `undefined`). */
export function useTeamLock(teamId: Maybe<ID>): Tournament | undefined {
  return useApp((s) => getTeamLock(s.db, teamId))
}

/** Partidas do time em ordem cronológica (padrão: mais recentes primeiro). */
export function useTeamHistory(teamId: Maybe<ID>, opts: { order?: 'asc' | 'desc'; limit?: number } = {}): TeamHistoryEntry[] {
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  const stages = useApp((s) => s.db.stages)
  const { order, limit } = opts
  return useMemo(
    () => getTeamHistory({ matches, tournaments, stages }, teamId, { order, limit }),
    [matches, tournaments, stages, teamId, order, limit],
  )
}

/** Títulos do time em ordem cronológica (padrão: mais recentes primeiro). */
export function useTeamTitles(teamId: Maybe<ID>, order: 'asc' | 'desc' = 'desc'): TeamPlacementEntry[] {
  const tournaments = useApp((s) => s.db.tournaments)
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(() => getTeamTitles({ tournaments, seasons }, teamId, { order }), [tournaments, seasons, teamId, order])
}

export function useTeamPlacements(teamId: Maybe<ID>): TeamPlacementEntry[] {
  const tournaments = useApp((s) => s.db.tournaments)
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(() => getTeamPlacements({ tournaments, seasons }, teamId), [tournaments, seasons, teamId])
}

export function useTeamTournaments(teamId: Maybe<ID>): TeamTournamentEntry[] {
  const tournaments = useApp((s) => s.db.tournaments)
  const registrations = useApp((s) => s.db.registrations)
  return useMemo(() => getTeamTournaments({ tournaments, registrations }, teamId), [tournaments, registrations, teamId])
}

export function useTeamStats(teamId: Maybe<ID>, seasonId?: Maybe<ID>): TeamStats {
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  const stages = useApp((s) => s.db.stages)
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(
    () => getTeamStats({ matches, tournaments, stages, seasons }, teamId, seasonId ?? undefined),
    [matches, tournaments, stages, seasons, teamId, seasonId],
  )
}

/* ───────────────────────── Convites, pedidos e free agents ───────────────────────── */

/** Convites pendentes recebidos pelo usuário logado. */
export function useMyInvites() {
  const invites = useApp((s) => s.db.invites)
  const userId = useApp((s) => s.session.userId)
  return useMemo(() => getUserInvites({ invites }, userId), [invites, userId])
}

/** Pedidos de entrada pendentes feitos pelo usuário logado. */
export function useMyJoinRequests() {
  const joinRequests = useApp((s) => s.db.joinRequests)
  const userId = useApp((s) => s.session.userId)
  return useMemo(() => getUserJoinRequests({ joinRequests }, userId), [joinRequests, userId])
}

export function useTeamInvites(teamId: Maybe<ID>, onlyPending = true) {
  const invites = useApp((s) => s.db.invites)
  return useMemo(() => getTeamInvites({ invites }, teamId, onlyPending), [invites, teamId, onlyPending])
}

export function useTeamJoinRequests(teamId: Maybe<ID>, onlyPending = true) {
  const joinRequests = useApp((s) => s.db.joinRequests)
  return useMemo(() => getTeamJoinRequests({ joinRequests }, teamId, onlyPending), [joinRequests, teamId, onlyPending])
}

export function useFreeAgentPosts(filter: FreeAgentFilter = {}) {
  const freeAgentPosts = useApp((s) => s.db.freeAgentPosts)
  const users = useApp((s) => s.db.users)
  const teams = useApp((s) => s.db.teams)
  const f = useStableKey(filter)
  return useMemo(() => getFreeAgentPosts({ freeAgentPosts, users, teams }, f), [freeAgentPosts, users, teams, f])
}

export function useInvitableUsers(teamId: Maybe<ID>, search = ''): User[] {
  const users = useApp((s) => s.db.users)
  const invites = useApp((s) => s.db.invites)
  return useMemo(() => getInvitableUsers({ users, invites }, teamId, search), [users, invites, teamId, search])
}

/* ───────────────────────── Notificações, disputas, suporte ───────────────────────── */

export function useNotifications(): Notification[] {
  const notifications = useApp((s) => s.db.notifications)
  const userId = useApp((s) => s.session.userId)
  return useMemo(() => getNotifications({ notifications }, userId), [notifications, userId])
}

/** Disputas (`active` = abertas + em análise; padrão: todas). */
export function useDisputes(status: DisputeFilter = 'all'): Dispute[] {
  const disputes = useApp((s) => s.db.disputes)
  return useMemo(() => getDisputes({ disputes }, status), [disputes, status])
}

/** Tickets do usuário logado (`mine`) ou de todos (`all`, admin). */
export function useTickets(scope: TicketScope = 'mine'): SupportTicket[] {
  const tickets = useApp((s) => s.db.tickets)
  const userId = useApp((s) => s.session.userId)
  return useMemo(() => getTickets({ tickets }, scope, userId), [tickets, scope, userId])
}

export function useAuditLog(filter: Parameters<typeof getAuditLog>[1] = {}): AuditLogEntry[] {
  const audit = useApp((s) => s.db.audit)
  const f = useStableKey(filter)
  return useMemo(() => getAuditLog({ audit }, f), [audit, f])
}

/* ───────────────────────── Hall da fama, admin, agenda ───────────────────────── */

export function useHallOfFame(): HallOfFame {
  const tournaments = useApp((s) => s.db.tournaments)
  const seasons = useApp((s) => s.db.seasons)
  return useMemo(() => getHallOfFame({ tournaments, seasons }), [tournaments, seasons])
}

export function useAdminOverview(): AdminOverview {
  const tournaments = useApp((s) => s.db.tournaments)
  const teams = useApp((s) => s.db.teams)
  const users = useApp((s) => s.db.users)
  const matches = useApp((s) => s.db.matches)
  const disputes = useApp((s) => s.db.disputes)
  const registrations = useApp((s) => s.db.registrations)
  const tickets = useApp((s) => s.db.tickets)
  const now = useClock()
  return useMemo(
    () => getAdminOverview({ tournaments, teams, users, matches, disputes, registrations, tickets }, now),
    [tournaments, teams, users, matches, disputes, registrations, tickets, now],
  )
}

/** Agenda entre `from` e `to` (ms). Com `teamId`, só as partidas/check-ins do time. */
export function useCalendarItems(opts: { from: number; to: number; teamId?: Maybe<ID> }): CalendarItem[] {
  const matches = useApp((s) => s.db.matches)
  const tournaments = useApp((s) => s.db.tournaments)
  const teams = useApp((s) => s.db.teams)
  const stages = useApp((s) => s.db.stages)
  const { from, to, teamId } = opts
  return useMemo(
    () => getCalendarItems({ matches, tournaments, teams, stages }, { from, to, teamId }),
    [matches, tournaments, teams, stages, from, to, teamId],
  )
}
