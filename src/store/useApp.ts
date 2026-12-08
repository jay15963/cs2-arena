/**
 * Store principal (zustand + persist em `localStorage`, chave `cs2arena-db-v1`).
 *
 * - `db`: o banco inteiro (começa com os dados de demonstração de `src/mock/seed.ts`).
 * - `session`: usuário logado (mock de Steam).
 * - `toasts`: avisos da interface (não persistem).
 *
 * Todas as ações validam permissões e regras e devolvem `Result` com erro em pt-BR. Elas rodam numa
 * transação: em caso de erro nada é gravado. Use os hooks de `./selectors` para ler dados derivados.
 */
import { create } from 'zustand'
import { createJSONStorage, persist, type PersistStorage, type StateStorage, type StorageValue } from 'zustand/middleware'
import { beginTx, commitTx, createEmptyDb, DB_VERSION } from '@/domain/db'
import type { TournamentDraft } from '@/domain/draft'
import { createEngineContext } from '@/domain/engine/context'
import { processDeadlines as processDeadlinesDb } from '@/domain/engine/deadlines'
import { createIdFactory, type IdFactory } from '@/domain/ids'
import { err, ok, type Result } from '@/domain/result'
import type { Database, ID, RegistrationStatus, RosterSlot, TournamentStatus, User, UserRole } from '@/domain/types'
import { buildSeed } from '@/mock/seed'
import * as A from './actions'
import type {
  ActionEnv,
  AdminResultInput,
  AdminTeamPatch,
  ContestScoreInput,
  CreateTeamInput,
  FreeAgentPostInput,
  OpenTicketInput,
  ProfilePatch,
  ReportScoreInput,
  TeamPatch,
} from './actions'

export type { Result } from '@/domain/result'
export type { TournamentDraft, StageDraft } from '@/domain/draft'
export type {
  AdminResultInput,
  AdminTeamPatch,
  ContestScoreInput,
  CreateTeamInput,
  FreeAgentPostInput,
  OpenTicketInput,
  ProfilePatch,
  ReportScoreInput,
  TeamPatch,
} from './actions'

export const STORAGE_KEY = 'cs2arena-db-v1'
/** Versão do estado persistido: se mudar, os dados locais são recriados a partir do seed. */
export const PERSIST_VERSION = DB_VERSION

export type ToastKind = 'success' | 'error' | 'info' | 'warning'

export interface ToastAction {
  label: string
  /** Rota interna (ex.: "/partidas/m_1"). */
  href?: string
  onClick?: () => void
}

export interface Toast {
  id: ID
  kind: ToastKind
  title: string
  description?: string
  action?: ToastAction
}

export interface Session {
  userId: ID | null
}

export interface AppState {
  db: Database
  session: Session
  toasts: Toast[]

  // auth
  login(userId: ID): void
  logout(): void

  // generic
  toast(t: Omit<Toast, 'id'>): void
  dismissToast(id: ID): void
  resetDemo(): void
  exportDb(): string
  importDb(json: string): Result
  /** Abre check-ins, aplica W.O. e auto-confirma placares vencidos. Idempotente. */
  processDeadlines(now?: Date): void

  // profile
  updateProfile(patch: ProfilePatch): Result

  // teams
  createTeam(input: CreateTeamInput): Result<ID>
  updateTeam(teamId: ID, patch: TeamPatch): Result
  inviteToTeam(teamId: ID, userId: ID, message?: string): Result
  cancelInvite(inviteId: ID): Result
  respondInvite(inviteId: ID, accept: boolean): Result
  requestToJoin(teamId: ID, message?: string): Result
  cancelJoinRequest(requestId: ID): Result
  respondJoinRequest(requestId: ID, accept: boolean): Result
  removeMember(teamId: ID, userId: ID): Result
  setMemberSlot(teamId: ID, userId: ID, slot: RosterSlot): Result
  transferCaptain(teamId: ID, userId: ID): Result
  leaveTeam(): Result

  // free agents
  upsertFreeAgentPost(input: FreeAgentPostInput): Result<ID>
  closeFreeAgentPost(id: ID): Result

  // tournaments (player side)
  registerTeam(tournamentId: ID, rosterUserIds: ID[]): Result
  withdrawRegistration(registrationId: ID): Result

  // matches
  checkIn(matchId: ID): Result
  setLobbyRoomUrl(matchId: ID, url: string): Result
  reportScore(matchId: ID, input: ReportScoreInput): Result
  confirmScore(matchId: ID): Result
  contestScore(matchId: ID, input: ContestScoreInput): Result
  /** Mensagem de capitão/jogador na disputa da partida. */
  disputeMessage(disputeId: ID, body: string): Result

  // notifications
  markNotificationRead(id: ID): void
  markAllNotificationsRead(): void

  // support
  openTicket(input: OpenTicketInput): Result<ID>
  replyTicket(ticketId: ID, body: string): Result
  closeTicket(ticketId: ID): Result

  // admin (todas checam role === 'admin' e gravam auditoria)
  adminSaveTournament(input: TournamentDraft): Result<ID>
  adminSetTournamentStatus(id: ID, status: TournamentStatus): Result
  adminDeleteTournament(id: ID, reason: string): Result
  adminRestoreTournament(id: ID): Result
  adminDuplicateTournament(id: ID): Result<ID>
  adminSetRegistrationStatus(registrationId: ID, status: RegistrationStatus): Result
  adminSetSeeds(tournamentId: ID, orderedTeamIds: ID[]): Result
  adminGenerateStage(stageId: ID): Result
  adminAdvanceStage(tournamentId: ID): Result
  adminFinishTournament(id: ID): Result
  adminSimulateMatch(matchId: ID): Result
  adminSimulateRound(stageId: ID): Result
  adminSetMatchResult(matchId: ID, input: AdminResultInput): Result
  adminApplyWalkover(matchId: ID, winnerTeamId: ID | null): Result
  adminRescheduleMatch(matchId: ID, isoDate: string): Result
  adminResolveDispute(disputeId: ID, input: AdminResultInput): Result
  adminDisputeMessage(disputeId: ID, body: string, internal: boolean): Result
  adminSetUserRole(userId: ID, role: UserRole): Result
  adminBanUser(userId: ID, banned: boolean): Result
  adminBanTeam(teamId: ID, banned: boolean): Result
  adminUpdateTeam(teamId: ID, patch: AdminTeamPatch): Result
  adminDisbandTeam(teamId: ID): Result
}

type PersistedState = Pick<AppState, 'db' | 'session'>

/** Storage em memória (testes, SSR ou navegador sem `localStorage`). */
export function createMemoryStorage(initial: Record<string, string> = {}): StateStorage & { dump(): Record<string, string> } {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (name) => data.get(name) ?? null,
    setItem: (name, value) => {
      data.set(name, value)
    },
    removeItem: (name) => {
      data.delete(name)
    },
    dump: () => Object.fromEntries(data),
  }
}

function browserStorage(): StateStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__cs2arena_probe__'
      window.localStorage.setItem(probe, '1')
      window.localStorage.removeItem(probe)
      return window.localStorage
    }
  } catch {
    // modo privado/cota: cai para memória
  }
  return createMemoryStorage()
}

/** Formato mínimo esperado de um banco importado/persistido. */
export function isDatabaseShape(value: unknown): value is Database {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  const records = ['users', 'teams', 'invites', 'joinRequests', 'freeAgentPosts', 'seasons', 'tournaments', 'stages', 'registrations', 'matches', 'disputes', 'tickets', 'notifications']
  const arrays = ['memberships', 'rankingSnapshots', 'audit']
  return (
    typeof v.version === 'number' &&
    records.every((k) => !!v[k] && typeof v[k] === 'object' && !Array.isArray(v[k])) &&
    arrays.every((k) => Array.isArray(v[k]))
  )
}

/**
 * JSON storage do persist que só grava quando `db` ou a sessão mudaram. O zustand chama `setItem` em
 * todo `set` (toasts inclusive), e o banco serializado passa de 600 KB. O que acabou de ser lido do
 * storage (outra aba) também não é regravado — evita eco entre abas. Falha de gravação (cota cheia,
 * modo privado) não derruba a ação: vira um aviso via `onError`.
 */
function changeOnlyJSONStorage(storage: StateStorage, onError?: (error: unknown) => void): PersistStorage<PersistedState> {
  const json = createJSONStorage<PersistedState>(() => storage)
  if (!json) throw new Error('Storage indisponível.')
  type Snapshot = { db: Database; userId: ID | null; version: number | undefined }
  let last: Snapshot | null = null
  const remember = (value: StorageValue<PersistedState> | null) => {
    if (value?.state?.db) last = { db: value.state.db, userId: value.state.session?.userId ?? null, version: value.version }
    return value
  }
  return {
    getItem: (name) => {
      const value = json.getItem(name)
      if (value && typeof (value as PromiseLike<unknown>).then === 'function') {
        return Promise.resolve(value as PromiseLike<StorageValue<PersistedState> | null>).then(remember)
      }
      return remember(value as StorageValue<PersistedState> | null)
    },
    setItem: (name, value) => {
      const { db, session } = value.state
      if (last && last.db === db && last.userId === session.userId && last.version === value.version) return
      last = { db, userId: session.userId, version: value.version }
      try {
        return json.setItem(name, value)
      } catch (error) {
        onError?.(error)
      }
    },
    removeItem: (name) => {
      last = null
      return json.removeItem(name)
    },
  }
}

function readPersisted(storage: StateStorage, name: string): PersistedState | null {
  try {
    const raw = storage.getItem(name)
    if (typeof raw !== 'string') return null
    const parsed = JSON.parse(raw) as { state?: Partial<PersistedState>; version?: number }
    if (parsed.version !== PERSIST_VERSION || !parsed.state || !isDatabaseShape(parsed.state.db)) return null
    return { db: parsed.state.db, session: { userId: parsed.state.session?.userId ?? null } }
  } catch {
    return null
  }
}

export interface AppStoreOptions {
  /** Storage do persist (padrão: `localStorage`, ou memória se indisponível). */
  storage?: StateStorage
  /** Chave do persist (padrão: `cs2arena-db-v1`). */
  name?: string
  /** Relógio (testes). */
  now?: () => Date
  /** Gerador de ids (testes). */
  ids?: IdFactory
  /** Banco inicial quando não há dados salvos (padrão: seed de demonstração relativo a agora). */
  initialDb?: (now: Date) => Database
  /** Sessão inicial quando não há dados salvos. */
  initialSession?: Session
}

export function createAppStore(options: AppStoreOptions = {}) {
  const clock = options.now ?? (() => new Date())
  const ids = options.ids ?? createIdFactory()
  const makeDb = options.initialDb ?? ((now: Date) => buildSeed(now))
  const storage = options.storage ?? browserStorage()
  const name = options.name ?? STORAGE_KEY
  const persisted = readPersisted(storage, name)
  let toastSeq = 0
  /** Aviso (no máximo 1 por minuto) quando o navegador recusa gravar os dados. */
  let warnStorage: () => void = () => {}
  let lastStorageWarning = 0
  const onStorageError = (error: unknown) => {
    console.warn('[cs2-arena] não foi possível salvar os dados neste aparelho', error)
    const now = Date.now()
    if (now - lastStorageWarning < 60_000) return
    lastStorageWarning = now
    warnStorage()
  }

  const fresh = (): PersistedState => ({ db: makeDb(clock()), session: options.initialSession ?? { userId: null } })

  return create<AppState>()(
    persist(
      (set, get) => {
        warnStorage = () =>
          get().toast({
            kind: 'warning',
            title: 'Não foi possível salvar neste aparelho',
            description: 'O armazenamento do navegador está cheio ou bloqueado. As mudanças valem até você fechar o app.',
          })
        const run = <T>(fn: (env: ActionEnv) => Result<T>): Result<T> => {
          const { db, session } = get()
          const work = beginTx(db)
          const me: User | undefined = session.userId ? db.users[session.userId] : undefined
          const ctx = createEngineContext({ now: clock(), ids, notify: true, ...(me ? { actorId: me.id } : {}) })
          let result: Result<T>
          try {
            result = fn({ w: work, me, ctx })
          } catch (e) {
            console.error('[cs2-arena] falha na ação', e)
            return err('Algo deu errado ao salvar. Tente de novo.')
          }
          if (result.ok) {
            const next = commitTx(db, work)
            if (next !== db) set({ db: next })
          }
          return result
        }

        return {
          db: persisted ? createEmptyDb() : fresh().db,
          session: persisted ? { userId: null } : (options.initialSession ?? { userId: null }),
          toasts: [],

          login(userId) {
            if (!get().db.users[userId]) return
            set({ session: { userId } })
          },
          logout() {
            set({ session: { userId: null } })
          },

          toast(t) {
            const toast: Toast = { ...t, id: `toast_${++toastSeq}` }
            set((s) => ({ toasts: [...s.toasts, toast].slice(-5) }))
          },
          dismissToast(id) {
            set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
          },
          resetDemo() {
            const db = makeDb(clock())
            const userId = get().session.userId
            set({ db, session: { userId: userId && db.users[userId] ? userId : null }, toasts: [] })
          },
          exportDb() {
            return JSON.stringify(get().db, null, 2)
          },
          importDb(json) {
            let parsed: unknown
            try {
              parsed = JSON.parse(json)
            } catch {
              return err('Arquivo inválido: o conteúdo não é um JSON.')
            }
            if (!isDatabaseShape(parsed)) return err('Arquivo inválido: não parece um backup do CS2 Arena.')
            if (parsed.version !== DB_VERSION) {
              return err(`Este backup é de outra versão dos dados (v${parsed.version}). Exporte de novo nesta versão do app.`)
            }
            const userId = get().session.userId
            set({ db: parsed, session: { userId: userId && parsed.users[userId] ? userId : null } })
            return ok()
          },
          processDeadlines(now) {
            const { db } = get()
            const work = beginTx(db)
            const ctx = createEngineContext({ now: now ?? clock(), ids, notify: true })
            const changes = processDeadlinesDb(work, ctx)
            if (!changes) return
            const next = commitTx(db, work)
            if (next !== db) set({ db: next })
          },

          updateProfile: (patch) => run((env) => A.updateProfile(env, patch)),

          createTeam: (input) => run((env) => A.createTeam(env, input)),
          updateTeam: (teamId, patch) => run((env) => A.updateTeam(env, teamId, patch)),
          inviteToTeam: (teamId, userId, message) => run((env) => A.inviteToTeam(env, teamId, userId, message)),
          cancelInvite: (inviteId) => run((env) => A.cancelInvite(env, inviteId)),
          respondInvite: (inviteId, accept) => run((env) => A.respondInvite(env, inviteId, accept)),
          requestToJoin: (teamId, message) => run((env) => A.requestToJoin(env, teamId, message)),
          cancelJoinRequest: (requestId) => run((env) => A.cancelJoinRequest(env, requestId)),
          respondJoinRequest: (requestId, accept) => run((env) => A.respondJoinRequest(env, requestId, accept)),
          removeMember: (teamId, userId) => run((env) => A.removeMember(env, teamId, userId)),
          setMemberSlot: (teamId, userId, slot) => run((env) => A.setMemberSlot(env, teamId, userId, slot)),
          transferCaptain: (teamId, userId) => run((env) => A.transferCaptain(env, teamId, userId)),
          leaveTeam: () => run((env) => A.leaveTeam(env)),

          upsertFreeAgentPost: (input) => run((env) => A.upsertFreeAgentPost(env, input)),
          closeFreeAgentPost: (id) => run((env) => A.closeFreeAgentPost(env, id)),

          registerTeam: (tournamentId, rosterUserIds) => run((env) => A.registerTeam(env, tournamentId, rosterUserIds)),
          withdrawRegistration: (registrationId) => run((env) => A.withdrawRegistration(env, registrationId)),

          checkIn: (matchId) => run((env) => A.checkIn(env, matchId)),
          setLobbyRoomUrl: (matchId, url) => run((env) => A.setLobbyRoomUrl(env, matchId, url)),
          reportScore: (matchId, input) => run((env) => A.reportScore(env, matchId, input)),
          confirmScore: (matchId) => run((env) => A.confirmScore(env, matchId)),
          contestScore: (matchId, input) => run((env) => A.contestScore(env, matchId, input)),
          disputeMessage: (disputeId, body) => run((env) => A.disputeMessage(env, disputeId, body)),

          markNotificationRead(id) {
            run((env) => A.markNotificationRead(env, id))
          },
          markAllNotificationsRead() {
            run((env) => A.markAllNotificationsRead(env))
          },

          openTicket: (input) => run((env) => A.openTicket(env, input)),
          replyTicket: (ticketId, body) => run((env) => A.replyTicket(env, ticketId, body)),
          closeTicket: (ticketId) => run((env) => A.closeTicket(env, ticketId)),

          adminSaveTournament: (input) => run((env) => A.adminSaveTournament(env, input)),
          adminSetTournamentStatus: (id, status) => run((env) => A.adminSetTournamentStatus(env, id, status)),
          adminDeleteTournament: (id, reason) => run((env) => A.adminDeleteTournament(env, id, reason)),
          adminRestoreTournament: (id) => run((env) => A.adminRestoreTournament(env, id)),
          adminDuplicateTournament: (id) => run((env) => A.adminDuplicateTournament(env, id)),
          adminSetRegistrationStatus: (registrationId, status) =>
            run((env) => A.adminSetRegistrationStatus(env, registrationId, status)),
          adminSetSeeds: (tournamentId, orderedTeamIds) => run((env) => A.adminSetSeeds(env, tournamentId, orderedTeamIds)),
          adminGenerateStage: (stageId) => run((env) => A.adminGenerateStage(env, stageId)),
          adminAdvanceStage: (tournamentId) => run((env) => A.adminAdvanceStage(env, tournamentId)),
          adminFinishTournament: (id) => run((env) => A.adminFinishTournament(env, id)),
          adminSimulateMatch: (matchId) => run((env) => A.adminSimulateMatch(env, matchId)),
          adminSimulateRound: (stageId) => run((env) => A.adminSimulateRound(env, stageId)),
          adminSetMatchResult: (matchId, input) => run((env) => A.adminSetMatchResult(env, matchId, input)),
          adminApplyWalkover: (matchId, winnerTeamId) => run((env) => A.adminApplyWalkover(env, matchId, winnerTeamId)),
          adminRescheduleMatch: (matchId, isoDate) => run((env) => A.adminRescheduleMatch(env, matchId, isoDate)),
          adminResolveDispute: (disputeId, input) => run((env) => A.adminResolveDispute(env, disputeId, input)),
          adminDisputeMessage: (disputeId, body, internal) => run((env) => A.adminDisputeMessage(env, disputeId, body, internal)),
          adminSetUserRole: (userId, role) => run((env) => A.adminSetUserRole(env, userId, role)),
          adminBanUser: (userId, banned) => run((env) => A.adminBanUser(env, userId, banned)),
          adminBanTeam: (teamId, banned) => run((env) => A.adminBanTeam(env, teamId, banned)),
          adminUpdateTeam: (teamId, patch) => run((env) => A.adminUpdateTeam(env, teamId, patch)),
          adminDisbandTeam: (teamId) => run((env) => A.adminDisbandTeam(env, teamId)),
        }
      },
      {
        name,
        version: PERSIST_VERSION,
        storage: changeOnlyJSONStorage(storage, onStorageError),
        partialize: (s): PersistedState => ({ db: s.db, session: s.session }),
        // Versão diferente: o estado inicial já veio dos dados de demonstração (`readPersisted` recusou o
        // salvo), então não há o que migrar — o `merge` mantém o atual sem gerar o seed de novo.
        migrate: () => undefined as unknown as PersistedState,
        merge: (persistedState, current) => {
          const p = persistedState as Partial<PersistedState> | undefined
          if (p && isDatabaseShape(p.db) && p.db.version === DB_VERSION) {
            const userId = p.session?.userId ?? null
            return { ...current, db: p.db, session: { userId: userId && p.db.users[userId] ? userId : null } }
          }
          const isPlaceholder = Object.keys(current.db.users).length === 0
          return isPlaceholder ? { ...current, ...fresh() } : current
        },
      },
    ),
  )
}

export type AppStore = ReturnType<typeof createAppStore>

export const useApp: AppStore = createAppStore()

/**
 * Sincronização entre abas: quando outra aba grava o banco, esta relê o storage. Sem isso, uma aba
 * ociosa (ex.: processando prazos) regravaria um banco antigo por cima das mudanças da outra.
 * Devolve a função que desliga a escuta.
 */
export function bindCrossTabSync(store: AppStore, target: EventTarget, key: string = STORAGE_KEY): () => void {
  const onStorage = (event: Event) => {
    const { key: changed, newValue } = event as StorageEvent
    if (changed !== key || newValue == null) return
    void store.persist.rehydrate()
  }
  target.addEventListener('storage', onStorage)
  return () => target.removeEventListener('storage', onStorage)
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  bindCrossTabSync(useApp, window)
}
