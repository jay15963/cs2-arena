/**
 * Consultas puras sobre o banco (sem React). Os hooks de `./selectors` só memoizam estas funções.
 * Todas recebem apenas as coleções de que precisam (`Pick<Database, ...>`), o que permite memoizar por fatia.
 */
import { isSettled, needsAdminDecision } from '@/domain/bracket/progression'
import { computeStandings } from '@/domain/bracket/standings'
import { compareMatches, isAdmin, matchRosterIds, sideOfTeam, stageMatches, teamLockingTournament } from '@/domain/db'
import { computeRanking, isCountedMatch, type RankingSource, type SeasonScope } from '@/domain/ranking'
import { confirmDeadline } from '@/domain/engine/deadlines'
import { MINUTE } from '@/domain/time'
import type {
  AuditLogEntry,
  Database,
  Dispute,
  DisputeStatus,
  FreeAgentPost,
  ID,
  ISODate,
  JoinRequest,
  Match,
  MatchStatus,
  Notification,
  PlayerPosition,
  Registration,
  RegistrationStatus,
  RosterSlot,
  Season,
  Stage,
  StandingRow,
  SupportTicket,
  Team,
  TeamInvite,
  TeamMember,
  TeamMembershipRecord,
  TeamRankingRow,
  Tournament,
  TournamentStatus,
  User,
} from '@/domain/types'

const ACTIVE_MATCH_STATUSES: readonly MatchStatus[] = ['scheduled', 'checkin', 'ready', 'awaiting_confirmation', 'disputed']

const ms = (iso: ISODate | null | undefined, fallback = Number.POSITIVE_INFINITY): number => {
  if (!iso) return fallback
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : fallback
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()

const asArray = <T>(v: T | readonly T[] | undefined): readonly T[] | undefined =>
  v === undefined ? undefined : Array.isArray(v) ? (v as readonly T[]) : [v as T]

/* ───────────────────────── Sessão ───────────────────────── */

export function getCurrentUser(db: Pick<Database, 'users'>, userId: ID | null | undefined): User | undefined {
  return userId ? db.users[userId] : undefined
}

export function getUserTeam(db: Pick<Database, 'users' | 'teams'>, userId: ID | null | undefined): Team | undefined {
  const user = getCurrentUser(db, userId)
  const team = user?.teamId ? db.teams[user.teamId] : undefined
  return team && !team.disbandedAt ? team : undefined
}

export function isUserAdmin(db: Pick<Database, 'users'>, userId: ID | null | undefined): boolean {
  return isAdmin(getCurrentUser(db, userId))
}

/* ───────────────────────── Campeonatos ───────────────────────── */

/**
 * Fase de exibição de um campeonato (filtros da lista):
 * `open` inscrições abertas · `upcoming` em breve (inscrições ainda não abriram ou já fecharam, antes do início) ·
 * `live` em andamento · `finished` · `cancelled` · `draft` (só admin) · `archived` (apagado).
 */
export type TournamentPhase = 'draft' | 'open' | 'upcoming' | 'live' | 'finished' | 'cancelled' | 'archived'

export function tournamentPhase(t: Tournament, now: number = Date.now()): TournamentPhase {
  if (t.deletedAt) return 'archived'
  switch (t.status) {
    case 'draft':
      return 'draft'
    case 'registration':
      return now < ms(t.registrationOpensAt, 0) ? 'upcoming' : 'open'
    case 'registration_closed':
      return 'upcoming'
    case 'ongoing':
      return 'live'
    case 'finished':
      return 'finished'
    case 'cancelled':
      return 'cancelled'
  }
}

export const TOURNAMENT_PHASE_LABELS: Record<TournamentPhase, string> = {
  open: 'Inscrições abertas',
  live: 'Em andamento',
  upcoming: 'Em breve',
  finished: 'Finalizados',
  cancelled: 'Cancelados',
  draft: 'Rascunhos',
  archived: 'Arquivados',
}

export interface TournamentFilter {
  /** Fase(s) de exibição. `all` = todas (respeitando drafts/arquivados). */
  phase?: TournamentPhase | readonly TournamentPhase[] | 'all'
  status?: TournamentStatus | readonly TournamentStatus[]
  seasonId?: ID
  /** Busca por nome, tagline ou região (sem acento). */
  search?: string
  /** Inclui rascunhos (admin). Padrão: não. */
  includeDrafts?: boolean
  /** Inclui apagados (arquivados). Padrão: não. */
  includeArchived?: boolean
  /** Só campeonatos em que este time tem inscrição (pendente, aprovada ou em espera). */
  teamId?: ID
  featured?: boolean
  /** `smart` (padrão): ao vivo → inscrições → em breve → finalizados; `start_asc`; `start_desc`; `recent` (criação). */
  sort?: 'smart' | 'start_asc' | 'start_desc' | 'recent'
  limit?: number
}

const PHASE_ORDER: Record<TournamentPhase, number> = {
  live: 0,
  open: 1,
  upcoming: 2,
  draft: 3,
  finished: 4,
  cancelled: 5,
  archived: 6,
}

export function getTournaments(
  db: Pick<Database, 'tournaments' | 'registrations'>,
  filter: TournamentFilter = {},
  now: number = Date.now(),
): Tournament[] {
  const phases = filter.phase === 'all' ? undefined : asArray(filter.phase)
  const statuses = asArray(filter.status)
  const needle = filter.search ? normalize(filter.search) : ''
  const teamTournaments = filter.teamId
    ? new Set(
        Object.values(db.registrations)
          .filter((r) => r.teamId === filter.teamId && (r.status === 'approved' || r.status === 'pending' || r.status === 'waitlist'))
          .map((r) => r.tournamentId),
      )
    : undefined

  const list = Object.values(db.tournaments).filter((t) => {
    const phase = tournamentPhase(t, now)
    if (phase === 'archived' && !filter.includeArchived && !phases?.includes('archived')) return false
    if (phase === 'draft' && !filter.includeDrafts && !phases?.includes('draft')) return false
    if (phases && !phases.includes(phase)) return false
    if (statuses && !statuses.includes(t.status)) return false
    if (filter.seasonId && t.seasonId !== filter.seasonId) return false
    if (filter.featured !== undefined && !!t.featured !== filter.featured) return false
    if (teamTournaments && !teamTournaments.has(t.id)) return false
    if (needle && !normalize(`${t.name} ${t.tagline ?? ''} ${t.region}`).includes(needle)) return false
    return true
  })

  const sort = filter.sort ?? 'smart'
  list.sort((a, b) => {
    if (sort === 'start_asc') return ms(a.startsAt) - ms(b.startsAt)
    if (sort === 'start_desc') return ms(b.startsAt, 0) - ms(a.startsAt, 0)
    if (sort === 'recent') return ms(b.createdAt, 0) - ms(a.createdAt, 0)
    const pa = tournamentPhase(a, now)
    const pb = tournamentPhase(b, now)
    if (pa !== pb) return PHASE_ORDER[pa] - PHASE_ORDER[pb]
    if (pa === 'finished' || pa === 'cancelled' || pa === 'archived') {
      return ms(b.endsAt ?? b.startsAt, 0) - ms(a.endsAt ?? a.startsAt, 0)
    }
    return Number(!!b.featured) - Number(!!a.featured) || ms(a.startsAt) - ms(b.startsAt)
  })
  return filter.limit ? list.slice(0, filter.limit) : list
}

/** Contagem por fase (chips de filtro). */
export function countTournamentsByPhase(
  db: Pick<Database, 'tournaments'>,
  now: number = Date.now(),
): Record<TournamentPhase, number> {
  const counts: Record<TournamentPhase, number> = { draft: 0, open: 0, upcoming: 0, live: 0, finished: 0, cancelled: 0, archived: 0 }
  for (const t of Object.values(db.tournaments)) counts[tournamentPhase(t, now)]++
  return counts
}

/** Competições apagadas (aba "Arquivadas" do histórico), mais recentes primeiro. */
export function getArchivedTournaments(db: Pick<Database, 'tournaments'>): Tournament[] {
  return Object.values(db.tournaments)
    .filter((t) => !!t.deletedAt)
    .sort((a, b) => ms(b.deletedAt, 0) - ms(a.deletedAt, 0))
}

/** Competições finalizadas (aba "Finalizadas"), mais recentes primeiro. */
export function getFinishedTournaments(db: Pick<Database, 'tournaments'>, seasonId?: ID): Tournament[] {
  return Object.values(db.tournaments)
    .filter((t) => !t.deletedAt && t.status === 'finished' && (!seasonId || t.seasonId === seasonId))
    .sort((a, b) => ms(b.endsAt ?? b.startsAt, 0) - ms(a.endsAt ?? a.startsAt, 0))
}

export function getStagesOf(db: Pick<Database, 'stages'>, tournamentId: ID | null | undefined): Stage[] {
  if (!tournamentId) return []
  return Object.values(db.stages)
    .filter((s) => s.tournamentId === tournamentId)
    .sort((a, b) => a.order - b.order)
}

/** Estágio em andamento (ou o último finalizado, ou o primeiro pendente). */
export function getCurrentStage(db: Pick<Database, 'stages'>, tournamentId: ID | null | undefined): Stage | undefined {
  const stages = getStagesOf(db, tournamentId)
  return (
    stages.find((s) => s.status === 'ongoing') ??
    [...stages].reverse().find((s) => s.status === 'finished') ??
    stages[0]
  )
}

export interface RegistrationEntry {
  registration: Registration
  team: Team | undefined
}

/** Inscrições de um campeonato (com o time), por seed e depois por data. */
export function getRegistrations(
  db: Pick<Database, 'registrations' | 'teams'>,
  tournamentId: ID | null | undefined,
  status?: RegistrationStatus | readonly RegistrationStatus[],
): RegistrationEntry[] {
  if (!tournamentId) return []
  const statuses = asArray(status)
  return Object.values(db.registrations)
    .filter((r) => r.tournamentId === tournamentId && (!statuses || statuses.includes(r.status)))
    .sort((a, b) => (a.seed ?? Infinity) - (b.seed ?? Infinity) || a.createdAt.localeCompare(b.createdAt))
    .map((registration) => ({ registration, team: db.teams[registration.teamId] }))
}

/** Inscrição ativa (pendente, aprovada ou em espera) do time no campeonato. */
export function getTeamRegistration(
  db: Pick<Database, 'registrations'>,
  tournamentId: ID | null | undefined,
  teamId: ID | null | undefined,
): Registration | undefined {
  if (!tournamentId || !teamId) return undefined
  return Object.values(db.registrations).find(
    (r) =>
      r.tournamentId === tournamentId &&
      r.teamId === teamId &&
      (r.status === 'pending' || r.status === 'approved' || r.status === 'waitlist'),
  )
}

/** Vagas: aprovadas / máximo, pendentes e lista de espera. */
export function getTournamentSlots(
  db: Pick<Database, 'registrations' | 'tournaments'>,
  tournamentId: ID | null | undefined,
): { approved: number; pending: number; waitlist: number; max: number; min: number; full: boolean } {
  const t = tournamentId ? db.tournaments[tournamentId] : undefined
  let approved = 0
  let pending = 0
  let waitlist = 0
  for (const r of Object.values(db.registrations)) {
    if (r.tournamentId !== tournamentId) continue
    if (r.status === 'approved') approved++
    else if (r.status === 'pending') pending++
    else if (r.status === 'waitlist') waitlist++
  }
  const max = t?.maxTeams ?? 0
  return { approved, pending, waitlist, max, min: t?.minTeams ?? 0, full: max > 0 && approved >= max }
}

/* ───────────────────────── Partidas ───────────────────────── */

export interface MatchFilter {
  tournamentId?: ID
  stageId?: ID
  groupId?: ID
  teamId?: ID
  status?: MatchStatus | readonly MatchStatus[]
  /** Inclui partidas de campeonatos apagados (padrão: só quando filtrado por campeonato/estágio). */
  includeArchived?: boolean
  /** `schedule` (padrão): por horário; `bracket`: ordem da chave (grupo → lado → rodada → posição); `recent`: decididas por último primeiro. */
  sort?: 'schedule' | 'bracket' | 'recent'
  limit?: number
}

const decidedMs = (m: Match) => ms(m.result?.decidedAt ?? m.scheduledAt, 0)

export function getMatchesOf(db: Pick<Database, 'matches' | 'tournaments'>, filter: MatchFilter = {}): Match[] {
  const statuses = asArray(filter.status)
  const scoped = !!filter.tournamentId || !!filter.stageId
  const includeArchived = filter.includeArchived ?? scoped
  const list = Object.values(db.matches).filter((m) => {
    if (filter.tournamentId && m.tournamentId !== filter.tournamentId) return false
    if (filter.stageId && m.stageId !== filter.stageId) return false
    if (filter.groupId && m.groupId !== filter.groupId) return false
    if (filter.teamId && m.teamAId !== filter.teamId && m.teamBId !== filter.teamId) return false
    if (statuses && !statuses.includes(m.status)) return false
    if (!includeArchived && db.tournaments[m.tournamentId]?.deletedAt) return false
    return true
  })
  const sort = filter.sort ?? 'schedule'
  if (sort === 'bracket') list.sort(compareMatches)
  else if (sort === 'recent') list.sort((a, b) => decidedMs(b) - decidedMs(a) || compareMatches(a, b))
  else list.sort((a, b) => ms(a.scheduledAt) - ms(b.scheduledAt) || compareMatches(a, b))
  return filter.limit ? list.slice(0, filter.limit) : list
}

/** Partidas ainda não encerradas do time do usuário (inclusive aguardando adversário), por horário. */
export function getMyNextMatches(db: Pick<Database, 'users' | 'teams' | 'matches' | 'tournaments'>, userId: ID | null | undefined): Match[] {
  const team = getUserTeam(db, userId)
  if (!team) return []
  return Object.values(db.matches)
    .filter((m) => {
      if (m.teamAId !== team.id && m.teamBId !== team.id) return false
      const t = db.tournaments[m.tournamentId]
      if (!t || t.deletedAt || t.status !== 'ongoing') return false
      return ACTIVE_MATCH_STATUSES.includes(m.status) || (m.status === 'pending' && !!m.scheduledAt)
    })
    .sort((a, b) => ms(a.scheduledAt) - ms(b.scheduledAt) || compareMatches(a, b))
}

export type PendingActionKind = 'checkin' | 'host_room' | 'report' | 'confirm'

/** Algo que o usuário precisa fazer numa partida agora. */
export interface PendingAction {
  /** `${kind}:${matchId}` */
  id: string
  kind: PendingActionKind
  matchId: ID
  match: Match
  tournamentId: ID
  teamId: ID
  opponentId: ID | null
  /** Rótulo curto ("Fazer check-in", "Confirmar placar"...). */
  title: string
  /** Frase explicativa em pt-BR. */
  description: string
  href: string
  /** Prazo da ação (fechamento do check-in, auto-confirmação). */
  deadline: ISODate | null
  /** Prazo em menos de 15 minutos. */
  urgent: boolean
}

const PENDING_ORDER: Record<PendingActionKind, number> = { checkin: 0, confirm: 1, host_room: 2, report: 3 }

/**
 * Pendências do usuário: check-in aberto (qualquer jogador do elenco), sala a criar (capitão anfitrião),
 * placar a informar (capitão, depois do horário) e placar do adversário a confirmar (capitão).
 */
export function getPendingActions(
  db: Pick<Database, 'users' | 'teams' | 'matches' | 'tournaments' | 'registrations'>,
  userId: ID | null | undefined,
  now: number = Date.now(),
): PendingAction[] {
  const user = getCurrentUser(db, userId)
  if (!user || user.bannedAt) return []
  const myTeam = getUserTeam(db, userId)
  const out: PendingAction[] = []

  for (const m of Object.values(db.matches)) {
    if (!ACTIVE_MATCH_STATUSES.includes(m.status) || !m.teamAId || !m.teamBId) continue
    const t = db.tournaments[m.tournamentId]
    if (!t || t.deletedAt || t.status !== 'ongoing') continue

    let side = sideOfTeam(m, myTeam?.id)
    if (!side) {
      if (matchRosterIds(db, m, 'A').includes(user.id)) side = 'A'
      else if (matchRosterIds(db, m, 'B').includes(user.id)) side = 'B'
    }
    if (!side) continue
    const teamId = (side === 'A' ? m.teamAId : m.teamBId) as ID
    const opponentId = side === 'A' ? m.teamBId : m.teamAId
    const opponent = opponentId ? db.teams[opponentId] : undefined
    const vs = opponent ? ` contra ${opponent.name}` : ''
    const isCaptain = db.teams[teamId]?.captainId === user.id
    const href = `/partidas/${m.id}`
    const scheduled = ms(m.scheduledAt, now)
    const push = (kind: PendingActionKind, title: string, description: string, deadlineMs: number | null) =>
      out.push({
        id: `${kind}:${m.id}`,
        kind,
        matchId: m.id,
        match: m,
        tournamentId: m.tournamentId,
        teamId,
        opponentId,
        title,
        description,
        href,
        deadline: deadlineMs != null ? new Date(deadlineMs).toISOString() : null,
        urgent: deadlineMs != null && deadlineMs - now <= 15 * MINUTE,
      })

    if (m.status === 'checkin' && !m.checkIn[side]) {
      push('checkin', 'Fazer check-in', `O check-in da partida${vs} está aberto.`, scheduled - t.checkInClosesMinutes * MINUTE)
    } else if (m.status === 'ready' && isCaptain) {
      // antes do horário: o anfitrião cria a sala; depois do horário, qualquer capitão informa o placar
      if (m.lobby.hostTeamId === teamId && !m.lobby.gcRoomUrl && now < scheduled) {
        push('host_room', 'Criar a sala', `Seu time é o anfitrião: crie a sala na GamersClub e cole o link${vs ? ` para jogar${vs}` : ''}.`, scheduled)
      }
      if (now >= scheduled && !m.reports[side]) {
        push('report', 'Informar placar', `Terminou a partida${vs}? Informe o placar com o link da GamersClub.`, null)
      }
    } else if (m.status === 'awaiting_confirmation' && isCaptain) {
      const other = side === 'A' ? 'B' : 'A'
      const theirs = m.reports[other]
      if (theirs && !m.reports[side]) {
        push(
          'confirm',
          'Confirmar placar',
          `${opponent?.name ?? 'O adversário'} informou o placar. Confirme ou conteste.`,
          confirmDeadline(m, theirs.at, t.reportConfirmMinutes),
        )
      }
    }
  }

  return out.sort(
    (a, b) =>
      ms(a.deadline) - ms(b.deadline) ||
      PENDING_ORDER[a.kind] - PENDING_ORDER[b.kind] ||
      ms(a.match.scheduledAt) - ms(b.match.scheduledAt),
  )
}

/** Usuários que podem agir pelo lado A/B (elenco inscrito + membros atuais). */
export function getMatchRoster(db: Pick<Database, 'registrations' | 'teams' | 'users'>, match: Match | undefined, side: 'A' | 'B'): User[] {
  if (!match) return []
  const teamId = side === 'A' ? match.teamAId : match.teamBId
  const team = teamId ? db.teams[teamId] : undefined
  const slotOrder: Record<RosterSlot, number> = { starter: 0, reserve: 1, coach: 2 }
  const slotOf = new Map<ID, RosterSlot>((team?.members ?? []).map((m) => [m.userId, m.slot]))
  return matchRosterIds(db, match, side)
    .map((id) => db.users[id])
    .filter((u): u is User => !!u)
    .sort(
      (a, b) =>
        Number(b.id === team?.captainId) - Number(a.id === team?.captainId) ||
        slotOrder[slotOf.get(a.id) ?? 'reserve'] - slotOrder[slotOf.get(b.id) ?? 'reserve'] ||
        a.nickname.localeCompare(b.nickname, 'pt-BR'),
    )
}

/* ───────────────────────── Classificação e ranking ───────────────────────── */

export function getStandings(
  db: Pick<Database, 'stages' | 'matches'>,
  stageId: ID | null | undefined,
  groupId?: ID,
): StandingRow[] {
  const stage = stageId ? db.stages[stageId] : undefined
  if (!stage) return []
  return computeStandings(stage, stageMatches(db, stage.id), groupId)
}

/** Ranking da temporada (`undefined` = temporada ativa; `'all'` = todas). */
export function getRanking(db: RankingSource, seasonId?: SeasonScope | null): TeamRankingRow[] {
  const scope = seasonId ?? getActiveSeason(db)?.id ?? 'all'
  return computeRanking(db, scope)
}

export function getActiveSeason(db: Pick<Database, 'seasons'>): Season | undefined {
  const seasons = Object.values(db.seasons)
  return seasons.find((s) => s.active) ?? [...seasons].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0]
}

/** Temporadas, da mais recente para a mais antiga. */
export function getSeasons(db: Pick<Database, 'seasons'>): Season[] {
  return Object.values(db.seasons).sort((a, b) => b.startsAt.localeCompare(a.startsAt))
}

/** Série de Elo/posição do time nos snapshots da temporada (gráficos). */
export function getTeamRankingTrend(
  db: Pick<Database, 'rankingSnapshots'>,
  teamId: ID | null | undefined,
  seasonId?: ID,
): { takenAt: ISODate; position: number; points: number; elo: number }[] {
  if (!teamId) return []
  const out: { takenAt: ISODate; position: number; points: number; elo: number }[] = []
  for (const s of db.rankingSnapshots) {
    if (seasonId && s.seasonId !== seasonId) continue
    const e = s.entries.find((x) => x.teamId === teamId)
    if (e) out.push({ takenAt: s.takenAt, position: e.position, points: e.points, elo: e.elo })
  }
  return out.sort((a, b) => a.takenAt.localeCompare(b.takenAt))
}

/* ───────────────────────── Times ───────────────────────── */

export interface TeamFilter {
  search?: string
  state?: string
  /** Inclui times dissolvidos/banidos (padrão: não). */
  includeInactive?: boolean
  /** Só times com vaga no elenco. */
  recruiting?: boolean
  sort?: 'elo' | 'name' | 'recent'
}

export function getTeams(db: Pick<Database, 'teams'>, filter: TeamFilter = {}): Team[] {
  const needle = filter.search ? normalize(filter.search) : ''
  const list = Object.values(db.teams).filter((t) => {
    if (!filter.includeInactive && (t.disbandedAt || t.bannedAt)) return false
    if (filter.state && t.state !== filter.state) return false
    if (filter.recruiting && t.members.filter((m) => m.slot !== 'coach').length >= 7) return false
    if (needle && !normalize(`${t.name} ${t.tag}`).includes(needle)) return false
    return true
  })
  const sort = filter.sort ?? 'elo'
  list.sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name, 'pt-BR')
      : sort === 'recent'
        ? b.createdAt.localeCompare(a.createdAt)
        : b.elo - a.elo || a.name.localeCompare(b.name, 'pt-BR'),
  )
  return list
}

export interface TeamMemberEntry {
  member: TeamMember
  user: User
  isCaptain: boolean
}

const SLOT_ORDER: Record<RosterSlot, number> = { starter: 0, reserve: 1, coach: 2 }

/** Elenco atual: capitão primeiro, depois titulares, reservas e coach. */
export function getTeamMembers(db: Pick<Database, 'teams' | 'users'>, teamId: ID | null | undefined): TeamMemberEntry[] {
  const team = teamId ? db.teams[teamId] : undefined
  if (!team) return []
  return team.members
    .map((member) => ({ member, user: db.users[member.userId] as User, isCaptain: member.userId === team.captainId }))
    .filter((e) => !!e.user)
    .sort(
      (a, b) =>
        SLOT_ORDER[a.member.slot] - SLOT_ORDER[b.member.slot] ||
        Number(b.isCaptain) - Number(a.isCaptain) ||
        a.member.joinedAt.localeCompare(b.member.joinedAt),
    )
}

export interface MembershipEntry {
  record: TeamMembershipRecord
  user: User | undefined
  team: Team | undefined
}

/** Ex-jogadores do time (saíram e não voltaram), saída mais recente primeiro. */
export function getFormerMembers(db: Pick<Database, 'teams' | 'users' | 'memberships'>, teamId: ID | null | undefined): MembershipEntry[] {
  const team = teamId ? db.teams[teamId] : undefined
  if (!team) return []
  const current = new Set(team.members.map((m) => m.userId))
  const latest = new Map<ID, TeamMembershipRecord>()
  for (const r of db.memberships) {
    if (r.teamId !== teamId || !r.leftAt || current.has(r.userId)) continue
    const prev = latest.get(r.userId)
    if (!prev || (prev.leftAt ?? '') < r.leftAt) latest.set(r.userId, r)
  }
  return [...latest.values()]
    .sort((a, b) => (b.leftAt ?? '').localeCompare(a.leftAt ?? ''))
    .map((record) => ({ record, user: db.users[record.userId], team }))
}

/** Times pelos quais o jogador passou (atual primeiro, depois por entrada mais recente). */
export function getUserMemberships(db: Pick<Database, 'teams' | 'users' | 'memberships'>, userId: ID | null | undefined): MembershipEntry[] {
  if (!userId) return []
  return db.memberships
    .filter((r) => r.userId === userId)
    .sort((a, b) => Number(a.leftAt !== null) - Number(b.leftAt !== null) || b.joinedAt.localeCompare(a.joinedAt))
    .map((record) => ({ record, user: db.users[userId], team: db.teams[record.teamId] }))
}

/** Campeonato que trava o elenco do time (em andamento com inscrição aprovada). */
export function getTeamLock(db: Pick<Database, 'registrations' | 'tournaments'>, teamId: ID | null | undefined): Tournament | undefined {
  return teamId ? teamLockingTournament(db, teamId) : undefined
}

export type TeamMatchOutcome = 'W' | 'L' | 'WO_W' | 'WO_L'

export interface TeamHistoryEntry {
  match: Match
  tournament: Tournament | undefined
  stage: Stage | undefined
  side: 'A' | 'B'
  opponentId: ID | null
  outcome: TeamMatchOutcome
  /** Placar do ponto de vista do time. */
  scoreFor: number
  scoreAgainst: number
  /** Quando foi decidida. */
  at: ISODate
  eloDelta: number | null
  /** Campeonato apagado (aparece com selo "Arquivada"). */
  archived: boolean
}

/**
 * Histórico de partidas do time em ordem cronológica (padrão: mais recentes primeiro). Inclui W.O., exclui byes
 * e partidas ainda sem desfecho.
 */
export function getTeamHistory(
  db: Pick<Database, 'matches' | 'tournaments' | 'stages'>,
  teamId: ID | null | undefined,
  opts: { order?: 'asc' | 'desc'; limit?: number; includeArchived?: boolean } = {},
): TeamHistoryEntry[] {
  if (!teamId) return []
  const out: TeamHistoryEntry[] = []
  for (const m of Object.values(db.matches)) {
    const side = sideOfTeam(m, teamId)
    if (!side || !m.result || !isSettled(m) || m.result.source === 'bye' || m.status === 'cancelled') continue
    const tournament = db.tournaments[m.tournamentId]
    const archived = !!tournament?.deletedAt
    if (archived && opts.includeArchived === false) continue
    const r = m.result
    const won = r.winnerId === teamId
    const wo = m.status === 'walkover' || r.source === 'walkover'
    out.push({
      match: m,
      tournament,
      stage: db.stages[m.stageId],
      side,
      opponentId: side === 'A' ? m.teamBId : m.teamAId,
      outcome: wo ? (won ? 'WO_W' : 'WO_L') : won ? 'W' : 'L',
      scoreFor: side === 'A' ? r.scoreA : r.scoreB,
      scoreAgainst: side === 'A' ? r.scoreB : r.scoreA,
      at: r.decidedAt,
      eloDelta: r.eloDelta ? (side === 'A' ? r.eloDelta.A : r.eloDelta.B) : null,
      archived,
    })
  }
  const dir = opts.order === 'asc' ? 1 : -1
  out.sort((a, b) => dir * (ms(a.at, 0) - ms(b.at, 0)) || dir * compareMatches(a.match, b.match))
  return opts.limit ? out.slice(0, opts.limit) : out
}

export interface TeamPlacementEntry {
  tournament: Tournament
  season: Season | undefined
  placement: number
  points: number
  /** Data de término (ou de início, se não houver). */
  at: ISODate
}

/** Colocações finais do time (campeonatos finalizados), mais recentes primeiro. */
export function getTeamPlacements(
  db: Pick<Database, 'tournaments' | 'seasons'>,
  teamId: ID | null | undefined,
  opts: { order?: 'asc' | 'desc' } = {},
): TeamPlacementEntry[] {
  if (!teamId) return []
  const out: TeamPlacementEntry[] = []
  for (const t of Object.values(db.tournaments)) {
    if (t.deletedAt || t.status !== 'finished') continue
    const p = t.placements?.find((x) => x.teamId === teamId)
    if (!p) continue
    out.push({ tournament: t, season: db.seasons[t.seasonId], placement: p.placement, points: p.points, at: t.endsAt ?? t.startsAt })
  }
  const dir = opts.order === 'asc' ? 1 : -1
  return out.sort((a, b) => dir * (ms(a.at, 0) - ms(b.at, 0)))
}

/** Títulos (1º lugar) do time em ordem cronológica (padrão: mais recentes primeiro). */
export function getTeamTitles(
  db: Pick<Database, 'tournaments' | 'seasons'>,
  teamId: ID | null | undefined,
  opts: { order?: 'asc' | 'desc' } = {},
): TeamPlacementEntry[] {
  return getTeamPlacements(db, teamId, opts).filter((p) => p.placement === 1 || p.tournament.championTeamId === teamId)
}

export interface TeamTournamentEntry {
  tournament: Tournament
  registration: Registration
  placement: number | null
}

/** Campeonatos disputados/inscritos pelo time (exceto inscrições recusadas/retiradas), mais recentes primeiro. */
export function getTeamTournaments(
  db: Pick<Database, 'tournaments' | 'registrations'>,
  teamId: ID | null | undefined,
): TeamTournamentEntry[] {
  if (!teamId) return []
  const out: TeamTournamentEntry[] = []
  for (const r of Object.values(db.registrations)) {
    if (r.teamId !== teamId || r.status === 'rejected' || r.status === 'withdrawn') continue
    const t = db.tournaments[r.tournamentId]
    if (!t || t.status === 'draft') continue
    out.push({ tournament: t, registration: r, placement: t.placements?.find((p) => p.teamId === teamId)?.placement ?? null })
  }
  return out.sort((a, b) => ms(b.tournament.startsAt, 0) - ms(a.tournament.startsAt, 0))
}

export interface TeamStats {
  played: number
  wins: number
  losses: number
  /** Vitórias por W.O. (já contadas em `wins`). */
  walkoverWins: number
  walkoverLosses: number
  /** 0–100, arredondado. */
  winRate: number
  /** Mapas (MD3/MD5) ou rounds (MD1) a favor/contra. */
  scoreFor: number
  scoreAgainst: number
  titles: number
  finals: number
  tournamentsPlayed: number
  bestPlacement: number | null
  /** Sequência atual (ex.: 3 vitórias seguidas). */
  streak: { kind: 'W' | 'L'; count: number } | null
  /** Últimos 5 resultados, mais recente primeiro. */
  form: ('W' | 'L')[]
}

export function getTeamStats(
  db: Pick<Database, 'matches' | 'tournaments' | 'stages' | 'seasons'>,
  teamId: ID | null | undefined,
  seasonId?: ID,
): TeamStats {
  const inSeason = (t: Tournament | undefined) => !seasonId || t?.seasonId === seasonId
  const history = getTeamHistory(db, teamId, { order: 'desc', includeArchived: false }).filter(
    (h) => inSeason(h.tournament) && isCountedMatch(h.match),
  )
  const placements = getTeamPlacements(db, teamId).filter((p) => inSeason(p.tournament))
  let wins = 0
  let walkoverWins = 0
  let walkoverLosses = 0
  let scoreFor = 0
  let scoreAgainst = 0
  for (const h of history) {
    const won = h.outcome === 'W' || h.outcome === 'WO_W'
    if (won) wins++
    if (h.outcome === 'WO_W') walkoverWins++
    if (h.outcome === 'WO_L') walkoverLosses++
    if (h.outcome === 'W' || h.outcome === 'L') {
      scoreFor += h.scoreFor
      scoreAgainst += h.scoreAgainst
    }
  }
  const form = history.slice(0, 5).map((h) => (h.outcome === 'W' || h.outcome === 'WO_W' ? 'W' : 'L') as 'W' | 'L')
  let streak: TeamStats['streak'] = null
  for (const h of history) {
    const r: 'W' | 'L' = h.outcome === 'W' || h.outcome === 'WO_W' ? 'W' : 'L'
    if (!streak) streak = { kind: r, count: 1 }
    else if (streak.kind === r) streak.count++
    else break
  }
  const tournaments = new Set(history.map((h) => h.match.tournamentId))
  for (const p of placements) tournaments.add(p.tournament.id)
  const played = history.length
  return {
    played,
    wins,
    losses: played - wins,
    walkoverWins,
    walkoverLosses,
    winRate: played ? Math.round((wins / played) * 100) : 0,
    scoreFor,
    scoreAgainst,
    titles: placements.filter((p) => p.placement === 1).length,
    finals: placements.filter((p) => p.placement <= 2).length,
    tournamentsPlayed: tournaments.size,
    bestPlacement: placements.length ? Math.min(...placements.map((p) => p.placement)) : null,
    streak,
    form,
  }
}

/* ───────────────────────── Convites, pedidos e free agents ───────────────────────── */

/** Convites pendentes recebidos pelo usuário. */
export function getUserInvites(db: Pick<Database, 'invites'>, userId: ID | null | undefined): TeamInvite[] {
  if (!userId) return []
  return Object.values(db.invites)
    .filter((i) => i.userId === userId && i.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Convites enviados pelo time (padrão: só pendentes). */
export function getTeamInvites(db: Pick<Database, 'invites'>, teamId: ID | null | undefined, onlyPending = true): TeamInvite[] {
  if (!teamId) return []
  return Object.values(db.invites)
    .filter((i) => i.teamId === teamId && (!onlyPending || i.status === 'pending'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Pedidos de entrada recebidos pelo time (padrão: só pendentes). */
export function getTeamJoinRequests(db: Pick<Database, 'joinRequests'>, teamId: ID | null | undefined, onlyPending = true): JoinRequest[] {
  if (!teamId) return []
  return Object.values(db.joinRequests)
    .filter((r) => r.teamId === teamId && (!onlyPending || r.status === 'pending'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Pedidos de entrada feitos pelo usuário (padrão: só pendentes). */
export function getUserJoinRequests(db: Pick<Database, 'joinRequests'>, userId: ID | null | undefined, onlyPending = true): JoinRequest[] {
  if (!userId) return []
  return Object.values(db.joinRequests)
    .filter((r) => r.userId === userId && (!onlyPending || r.status === 'pending'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export interface FreeAgentFilter {
  kind?: FreeAgentPost['kind']
  position?: PlayerPosition
  /** Nível GC mínimo do jogador (LFT) ou exigido pelo time (LFP). */
  minGcLevel?: number
  maxGcLevel?: number
  search?: string
  includeInactive?: boolean
}

export function getFreeAgentPosts(
  db: Pick<Database, 'freeAgentPosts' | 'users' | 'teams'>,
  filter: FreeAgentFilter = {},
): FreeAgentPost[] {
  const needle = filter.search ? normalize(filter.search) : ''
  return Object.values(db.freeAgentPosts)
    .filter((p) => {
      if (!filter.includeInactive && !p.active) return false
      if (filter.kind && p.kind !== filter.kind) return false
      if (filter.position && !p.positions.includes(filter.position)) return false
      const author = db.users[p.userId]
      if (!author || author.bannedAt) return false
      const team = p.teamId ? db.teams[p.teamId] : undefined
      if (p.kind === 'lfp' && (!team || team.disbandedAt || team.bannedAt)) return false
      const level = p.kind === 'lft' ? author.gcLevel : (p.minGcLevel ?? 0)
      if (filter.minGcLevel != null && level < filter.minGcLevel) return false
      if (filter.maxGcLevel != null && level > filter.maxGcLevel) return false
      if (needle && !normalize(`${author.nickname} ${team?.name ?? ''} ${team?.tag ?? ''} ${p.message}`).includes(needle)) return false
      return true
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Jogadores que o time pode convidar: sem time, sem suspensão e sem convite pendente deste time. */
export function getInvitableUsers(
  db: Pick<Database, 'users' | 'invites'>,
  teamId: ID | null | undefined,
  search = '',
): User[] {
  const pending = new Set(
    Object.values(db.invites)
      .filter((i) => i.teamId === teamId && i.status === 'pending')
      .map((i) => i.userId),
  )
  const needle = normalize(search)
  return Object.values(db.users)
    .filter(
      (u) =>
        !u.teamId &&
        !u.bannedAt &&
        u.role !== 'admin' &&
        !pending.has(u.id) &&
        (!needle || normalize(`${u.nickname} ${u.realName ?? ''}`).includes(needle)),
    )
    .sort((a, b) => b.gcLevel - a.gcLevel || a.nickname.localeCompare(b.nickname, 'pt-BR'))
}

/* ───────────────────────── Notificações, disputas, suporte ───────────────────────── */

export function getNotifications(db: Pick<Database, 'notifications'>, userId: ID | null | undefined): Notification[] {
  if (!userId) return []
  return Object.values(db.notifications)
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
}

export function getUnreadCount(db: Pick<Database, 'notifications'>, userId: ID | null | undefined): number {
  if (!userId) return 0
  let n = 0
  for (const x of Object.values(db.notifications)) if (x.userId === userId && !x.readAt) n++
  return n
}

/** `active` = abertas + em análise. Ativas primeiro (mais antigas no topo), depois resolvidas (mais recentes). */
export type DisputeFilter = DisputeStatus | 'active' | 'all'

export function getDisputes(db: Pick<Database, 'disputes'>, status: DisputeFilter = 'all'): Dispute[] {
  return Object.values(db.disputes)
    .filter((d) => status === 'all' || (status === 'active' ? d.status !== 'resolved' : d.status === status))
    .sort((a, b) => {
      const ra = a.status === 'resolved'
      const rb = b.status === 'resolved'
      if (ra !== rb) return ra ? 1 : -1
      if (ra) return (b.resolution?.resolvedAt ?? b.createdAt).localeCompare(a.resolution?.resolvedAt ?? a.createdAt)
      return a.createdAt.localeCompare(b.createdAt)
    })
}

export type TicketScope = 'mine' | 'all'

/** Tickets do usuário (`mine`) ou de todos (`all`, admin). Abertos primeiro, depois por atualização. */
export function getTickets(
  db: Pick<Database, 'tickets'>,
  scope: TicketScope,
  userId: ID | null | undefined,
): SupportTicket[] {
  if (scope === 'mine' && !userId) return []
  const order: Record<SupportTicket['status'], number> = { open: 0, answered: 1, closed: 2 }
  return Object.values(db.tickets)
    .filter((t) => scope === 'all' || t.userId === userId)
    .sort((a, b) =>
      scope === 'all'
        ? order[a.status] - order[b.status] || b.updatedAt.localeCompare(a.updatedAt)
        : b.updatedAt.localeCompare(a.updatedAt),
    )
}

export function getAuditLog(
  db: Pick<Database, 'audit'>,
  filter: { targetType?: AuditLogEntry['targetType']; actorId?: ID; search?: string; limit?: number } = {},
): AuditLogEntry[] {
  const needle = filter.search ? normalize(filter.search) : ''
  const list = db.audit
    .filter(
      (e) =>
        (!filter.targetType || e.targetType === filter.targetType) &&
        (!filter.actorId || e.actorId === filter.actorId) &&
        (!needle || normalize(`${e.summary} ${e.action}`).includes(needle)),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
  return filter.limit ? list.slice(0, filter.limit) : list
}

/* ───────────────────────── Hall da fama ───────────────────────── */

export interface HallOfFameChampion {
  tournament: Tournament
  season: Season | undefined
  championTeamId: ID
  runnerUpTeamId: ID | null
  at: ISODate
}

export interface HallOfFameTeam {
  teamId: ID
  titles: number
  finals: number
  /** Campeonatos vencidos, do mais recente ao mais antigo. */
  tournamentIds: ID[]
  lastTitleAt: ISODate
}

export interface HallOfFame {
  /** Campeões por campeonato, do mais recente ao mais antigo. */
  champions: HallOfFameChampion[]
  /** Times com mais títulos (desempate: mais finais, título mais recente). */
  mostTitles: HallOfFameTeam[]
}

export function getHallOfFame(db: Pick<Database, 'tournaments' | 'seasons'>): HallOfFame {
  const champions: HallOfFameChampion[] = []
  const byTeam = new Map<ID, HallOfFameTeam>()
  const finals = new Map<ID, number>()
  for (const t of Object.values(db.tournaments)) {
    if (t.deletedAt || t.status !== 'finished' || !t.championTeamId) continue
    const at = t.endsAt ?? t.updatedAt
    const runnerUp = t.placements?.find((p) => p.placement === 2)?.teamId ?? null
    champions.push({ tournament: t, season: db.seasons[t.seasonId], championTeamId: t.championTeamId, runnerUpTeamId: runnerUp, at })
    for (const id of [t.championTeamId, runnerUp]) if (id) finals.set(id, (finals.get(id) ?? 0) + 1)
  }
  champions.sort((a, b) => ms(b.at, 0) - ms(a.at, 0))
  for (const c of champions) {
    const entry = byTeam.get(c.championTeamId) ?? { teamId: c.championTeamId, titles: 0, finals: 0, tournamentIds: [], lastTitleAt: c.at }
    entry.titles++
    entry.tournamentIds.push(c.tournament.id)
    if (c.at > entry.lastTitleAt) entry.lastTitleAt = c.at
    byTeam.set(c.championTeamId, entry)
  }
  const mostTitles = [...byTeam.values()]
    .map((e) => ({ ...e, finals: finals.get(e.teamId) ?? e.titles }))
    .sort((a, b) => b.titles - a.titles || b.finals - a.finals || b.lastTitleAt.localeCompare(a.lastTitleAt))
  return { champions, mostTitles }
}

/* ───────────────────────── Admin ───────────────────────── */

export interface AdminOverview {
  kpis: {
    liveTournaments: number
    openRegistrations: number
    activeTeams: number
    players: number
    matchesToday: number
    openTickets: number
  }
  /** Disputas abertas/em análise (mais antigas primeiro). */
  disputes: Dispute[]
  /** Placar informado aguardando o outro capitão. */
  awaitingConfirmation: Match[]
  /** Check-ins abertos que fecham nos próximos 30 minutos (ou já abertos com algum time faltando). */
  checkinsClosing: Match[]
  /** W.O. duplo em chave: aguardando decisão do admin. */
  needsDecision: Match[]
  pendingRegistrations: RegistrationEntry[]
  openTickets: SupportTicket[]
}

export function getAdminOverview(
  db: Pick<Database, 'tournaments' | 'teams' | 'users' | 'matches' | 'disputes' | 'registrations' | 'tickets'>,
  now: number = Date.now(),
): AdminOverview {
  const liveTournament = (m: Match) => {
    const t = db.tournaments[m.tournamentId]
    return !!t && !t.deletedAt && t.status === 'ongoing'
  }
  const dayStart = new Date(now)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = dayStart.getTime() + 24 * 60 * MINUTE
  const matches = Object.values(db.matches).filter(liveTournament)
  const bySchedule = (a: Match, b: Match) => ms(a.scheduledAt) - ms(b.scheduledAt)
  const tournaments = Object.values(db.tournaments).filter((t) => !t.deletedAt)
  const openTickets = getTickets(db, 'all', null).filter((t) => t.status === 'open')
  return {
    kpis: {
      liveTournaments: tournaments.filter((t) => t.status === 'ongoing').length,
      openRegistrations: tournaments.filter((t) => t.status === 'registration').length,
      activeTeams: Object.values(db.teams).filter((t) => !t.disbandedAt && !t.bannedAt).length,
      players: Object.values(db.users).filter((u) => !u.bannedAt).length,
      matchesToday: matches.filter((m) => {
        const at = ms(m.scheduledAt, -1)
        return at >= dayStart.getTime() && at < dayEnd
      }).length,
      openTickets: openTickets.length,
    },
    disputes: getDisputes(db, 'active'),
    awaitingConfirmation: matches.filter((m) => m.status === 'awaiting_confirmation').sort(bySchedule),
    checkinsClosing: matches
      .filter((m) => {
        if (m.status !== 'checkin') return false
        const t = db.tournaments[m.tournamentId] as Tournament
        const closes = ms(m.scheduledAt) - t.checkInClosesMinutes * MINUTE
        return closes - now <= 30 * MINUTE && (!m.checkIn.A || !m.checkIn.B)
      })
      .sort(bySchedule),
    needsDecision: matches.filter(needsAdminDecision).sort(bySchedule),
    pendingRegistrations: Object.values(db.registrations)
      .filter((r) => r.status === 'pending' && !db.tournaments[r.tournamentId]?.deletedAt)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((registration) => ({ registration, team: db.teams[registration.teamId] })),
    openTickets,
  }
}

/* ───────────────────────── Agenda ───────────────────────── */

export type CalendarItemKind = 'match' | 'checkin' | 'registration_opens' | 'registration_closes' | 'tournament_start'

export interface CalendarItem {
  id: string
  kind: CalendarItemKind
  at: ISODate
  title: string
  /** Detalhe curto ("MD3 · Fase Suíça"). */
  meta?: string
  tournamentId: ID
  matchId?: ID
  href: string
}

/**
 * Itens de agenda entre `from` e `to`: partidas (do time, se informado; senão todas com os dois times definidos),
 * aberturas de check-in do time, prazos de inscrição e inícios de campeonatos públicos.
 */
export function getCalendarItems(
  db: Pick<Database, 'matches' | 'tournaments' | 'teams' | 'stages'>,
  opts: { from: number; to: number; teamId?: ID | null },
): CalendarItem[] {
  const { from, to, teamId } = opts
  const inRange = (iso: ISODate | null | undefined) => {
    const t = ms(iso, NaN)
    return Number.isFinite(t) && t >= from && t <= to
  }
  const tag = (id: ID | null) => (id ? (db.teams[id]?.tag ?? '?') : 'A definir')
  const items: CalendarItem[] = []
  for (const m of Object.values(db.matches)) {
    const t = db.tournaments[m.tournamentId]
    if (!t || t.deletedAt || t.status !== 'ongoing' || !m.scheduledAt) continue
    if (m.status === 'finished' || m.status === 'walkover' || m.status === 'cancelled') continue
    if (teamId ? m.teamAId !== teamId && m.teamBId !== teamId : !m.teamAId || !m.teamBId) continue
    const stage = db.stages[m.stageId]
    const meta = `MD${m.bestOf} · ${stage?.name ?? m.label}`
    if (inRange(m.scheduledAt)) {
      items.push({
        id: `match:${m.id}`,
        kind: 'match',
        at: m.scheduledAt,
        title: `${tag(m.teamAId)} x ${tag(m.teamBId)}`,
        meta: `${meta} · ${t.name}`,
        tournamentId: t.id,
        matchId: m.id,
        href: `/partidas/${m.id}`,
      })
    }
    if (teamId && m.teamAId && m.teamBId && (m.status === 'scheduled' || m.status === 'checkin')) {
      const opens = new Date(ms(m.scheduledAt) - t.checkInOpensMinutes * MINUTE).toISOString()
      if (inRange(opens)) {
        items.push({
          id: `checkin:${m.id}`,
          kind: 'checkin',
          at: opens,
          title: `Check-in: ${tag(m.teamAId)} x ${tag(m.teamBId)}`,
          meta: `Fecha ${t.checkInClosesMinutes} min antes da partida`,
          tournamentId: t.id,
          matchId: m.id,
          href: `/partidas/${m.id}`,
        })
      }
    }
  }
  for (const t of Object.values(db.tournaments)) {
    if (t.deletedAt || t.status === 'draft' || t.status === 'cancelled') continue
    const href = `/campeonatos/${t.id}`
    if (t.status === 'registration') {
      if (inRange(t.registrationOpensAt) && ms(t.registrationOpensAt) > from) {
        items.push({ id: `regopen:${t.id}`, kind: 'registration_opens', at: t.registrationOpensAt, title: `Inscrições abrem: ${t.name}`, tournamentId: t.id, href })
      }
      if (inRange(t.registrationClosesAt)) {
        items.push({ id: `regclose:${t.id}`, kind: 'registration_closes', at: t.registrationClosesAt, title: `Inscrições fecham: ${t.name}`, tournamentId: t.id, href })
      }
    }
    if ((t.status === 'registration' || t.status === 'registration_closed') && inRange(t.startsAt)) {
      items.push({ id: `start:${t.id}`, kind: 'tournament_start', at: t.startsAt, title: `Começa: ${t.name}`, meta: t.prize, tournamentId: t.id, href })
    }
  }
  return items.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
}
