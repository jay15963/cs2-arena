/**
 * Utilitários sobre o `Database`.
 *
 * Imutabilidade: operações recebem um **db de trabalho** criado por `beginTx` (coleções copiadas em
 * nível raso) e **nunca alteram uma entidade no lugar** — sempre substituem (`w.matches[id] = {...m}`).
 * `commitTx` devolve o db original quando nada mudou e reaproveita as coleções intactas, para que
 * seletores memoizados não recalculem à toa.
 */
import type { Database, ID, Match, Registration, Stage, Team, Tournament, User } from './types'

export const DB_VERSION = 1

export function createEmptyDb(): Database {
  return {
    version: DB_VERSION,
    users: {},
    teams: {},
    memberships: [],
    invites: {},
    joinRequests: {},
    freeAgentPosts: {},
    seasons: {},
    rankingSnapshots: [],
    tournaments: {},
    stages: {},
    registrations: {},
    matches: {},
    disputes: {},
    tickets: {},
    notifications: {},
    audit: [],
  }
}

const RECORD_KEYS = [
  'users',
  'teams',
  'invites',
  'joinRequests',
  'freeAgentPosts',
  'seasons',
  'tournaments',
  'stages',
  'registrations',
  'matches',
  'disputes',
  'tickets',
  'notifications',
] as const satisfies readonly (keyof Database)[]

const ARRAY_KEYS = ['memberships', 'rankingSnapshots', 'audit'] as const satisfies readonly (keyof Database)[]

/** Cópia rasa de todas as coleções: o db de trabalho de uma transação. */
export function beginTx(db: Database): Database {
  return {
    version: db.version,
    users: { ...db.users },
    teams: { ...db.teams },
    memberships: [...db.memberships],
    invites: { ...db.invites },
    joinRequests: { ...db.joinRequests },
    freeAgentPosts: { ...db.freeAgentPosts },
    seasons: { ...db.seasons },
    rankingSnapshots: [...db.rankingSnapshots],
    tournaments: { ...db.tournaments },
    stages: { ...db.stages },
    registrations: { ...db.registrations },
    matches: { ...db.matches },
    disputes: { ...db.disputes },
    tickets: { ...db.tickets },
    notifications: { ...db.notifications },
    audit: [...db.audit],
  }
}

function sameRecord(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  if (a === b) return true
  const keysA = Object.keys(a)
  if (keysA.length !== Object.keys(b).length) return false
  for (const k of keysA) if (a[k] !== b[k]) return false
  return true
}

function sameArray(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** Finaliza a transação: reaproveita coleções sem mudança; devolve `original` se nada mudou. */
export function commitTx(original: Database, work: Database): Database {
  let changed = original.version !== work.version
  const out = { ...work }
  for (const key of RECORD_KEYS) {
    if (sameRecord(original[key], work[key])) (out as Record<string, unknown>)[key] = original[key]
    else changed = true
  }
  for (const key of ARRAY_KEYS) {
    if (sameArray(original[key], work[key])) (out as Record<string, unknown>)[key] = original[key]
    else changed = true
  }
  return changed ? out : original
}

/** Executa `fn` sobre uma cópia e devolve o novo db (ou o original, se nada mudou). */
export function produce(db: Database, fn: (work: Database) => void): Database {
  const work = beginTx(db)
  fn(work)
  return commitTx(db, work)
}

/* ───────────────────────── Leitura ───────────────────────── */

const SIDE_ORDER: Record<string, number> = { upper: 0, lower: 1, grand_final: 2, third_place: 3 }

/** Ordem estável das partidas de um estágio: grupo → lado → rodada → posição. */
export function compareMatches(a: Match, b: Match): number {
  return (
    (a.groupId ?? '').localeCompare(b.groupId ?? '') ||
    (SIDE_ORDER[a.side ?? 'upper'] ?? 0) - (SIDE_ORDER[b.side ?? 'upper'] ?? 0) ||
    a.round - b.round ||
    a.position - b.position
  )
}

export function stageMatches(db: Pick<Database, 'matches'>, stageId: ID): Match[] {
  return Object.values(db.matches)
    .filter((m) => m.stageId === stageId)
    .sort(compareMatches)
}

export function tournamentMatches(db: Pick<Database, 'matches'>, tournamentId: ID): Match[] {
  return Object.values(db.matches).filter((m) => m.tournamentId === tournamentId)
}

export function tournamentStages(db: Pick<Database, 'stages'>, tournamentId: ID): Stage[] {
  return Object.values(db.stages)
    .filter((s) => s.tournamentId === tournamentId)
    .sort((a, b) => a.order - b.order)
}

export function tournamentRegistrations(db: Pick<Database, 'registrations'>, tournamentId: ID): Registration[] {
  return Object.values(db.registrations)
    .filter((r) => r.tournamentId === tournamentId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** Status de inscrição que ocupam vaga ou fila (pendente, aprovada, em espera). */
export const ACTIVE_REGISTRATION_STATUSES: ReadonlySet<Registration['status']> = new Set(['pending', 'approved', 'waitlist'])

/** Campeonato que ainda não começou: inscrições e elenco inscrito podem mudar. */
export function tournamentNotStarted(t: Pick<Tournament, 'status'> | undefined): boolean {
  return !!t && (t.status === 'draft' || t.status === 'registration' || t.status === 'registration_closed')
}

/** Inscrição ativa (pendente, aprovada ou em espera) de um time num campeonato. */
export function activeRegistration(
  db: Pick<Database, 'registrations'>,
  tournamentId: ID,
  teamId: ID,
): Registration | undefined {
  return Object.values(db.registrations).find(
    (r) =>
      r.tournamentId === tournamentId &&
      r.teamId === teamId &&
      (r.status === 'pending' || r.status === 'approved' || r.status === 'waitlist'),
  )
}

export function teamMemberIds(team: Team | undefined): ID[] {
  return team ? team.members.map((m) => m.userId) : []
}

export function userTeam(db: Pick<Database, 'users' | 'teams'>, userId: ID | null | undefined): Team | undefined {
  if (!userId) return undefined
  const user = db.users[userId]
  return user?.teamId ? db.teams[user.teamId] : undefined
}

export function isCaptainOf(db: Pick<Database, 'teams'>, userId: ID | null | undefined, teamId: ID | null | undefined): boolean {
  if (!userId || !teamId) return false
  return db.teams[teamId]?.captainId === userId
}

export function isAdmin(user: User | undefined | null): boolean {
  return !!user && user.role === 'admin' && !user.bannedAt
}

/**
 * Campeonato `ongoing` (não apagado) em que o time tem inscrição aprovada: o elenco fica travado.
 */
export function teamLockingTournament(
  db: Pick<Database, 'registrations' | 'tournaments'>,
  teamId: ID,
): Tournament | undefined {
  for (const r of Object.values(db.registrations)) {
    if (r.teamId !== teamId || r.status !== 'approved') continue
    const t = db.tournaments[r.tournamentId]
    if (t && t.status === 'ongoing' && !t.deletedAt) return t
  }
  return undefined
}

/**
 * Elenco de um lado da partida: o inscrito no campeonato (só quem ainda está no time) mais os membros
 * atuais. Quem saiu do time não age mais por ele.
 */
export function matchRosterIds(
  db: Pick<Database, 'registrations' | 'teams' | 'users'>,
  match: Pick<Match, 'tournamentId' | 'teamAId' | 'teamBId'>,
  side: 'A' | 'B',
): ID[] {
  const teamId = side === 'A' ? match.teamAId : match.teamBId
  if (!teamId) return []
  const reg = Object.values(db.registrations).find(
    (r) => r.tournamentId === match.tournamentId && r.teamId === teamId && r.status === 'approved',
  )
  const team = db.teams[teamId]
  const ids = new Set<ID>((reg?.rosterUserIds ?? []).filter((id) => db.users[id]?.teamId === teamId))
  // membros atuais também podem agir (ex.: capitão transferido durante o campeonato)
  for (const id of teamMemberIds(team)) ids.add(id)
  return [...ids]
}

/** Lado do time na partida. */
export function sideOfTeam(match: Pick<Match, 'teamAId' | 'teamBId'>, teamId: ID | null | undefined): 'A' | 'B' | null {
  if (!teamId) return null
  if (match.teamAId === teamId) return 'A'
  if (match.teamBId === teamId) return 'B'
  return null
}

export function teamLabel(db: Pick<Database, 'teams'>, teamId: ID | null | undefined): string {
  if (!teamId) return 'A definir'
  return db.teams[teamId]?.tag ?? 'Time removido'
}

export function teamName(db: Pick<Database, 'teams'>, teamId: ID | null | undefined): string {
  if (!teamId) return 'A definir'
  return db.teams[teamId]?.name ?? 'Time removido'
}
