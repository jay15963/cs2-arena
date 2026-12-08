/**
 * Fixtures dos testes do store: cria um store isolado (storage em memória, relógio controlado e ids
 * sequenciais) a partir de um banco montado com `src/domain/testing/fixtures`. Usado só pelos `*.test.ts`.
 */
import { stageMatches } from '@/domain/db'
import { createSequentialIdFactory } from '@/domain/ids'
import { DAY, MINUTE } from '@/domain/time'
import { T0 } from '@/domain/testing/fixtures'
import type { Database, ID, Match, User } from '@/domain/types'
import { createAppStore, createMemoryStorage, type AppState, type AppStore, type Session } from '../useApp'

export const GC_URL = 'https://gamersclub.com.br/lobby/partida/987654'

export interface TestStore {
  store: AppStore
  storage: ReturnType<typeof createMemoryStorage>
  /** Banco atual do store. */
  db(): Database
  now(): number
  setNow(time: number): void
  advance(ms: number): void
  /** Entra como o usuário (ou sai, com `null`) e devolve o estado para chamar as ações. */
  as(userId: ID | null): AppState
}

export interface TestStoreOptions {
  now?: number
  storage?: ReturnType<typeof createMemoryStorage>
  name?: string
  session?: Session
}

export function createTestStore(initial: Database, opts: TestStoreOptions = {}): TestStore {
  let clock = opts.now ?? T0
  const storage = opts.storage ?? createMemoryStorage()
  const store = createAppStore({
    storage,
    name: opts.name ?? 'cs2arena-test',
    now: () => new Date(clock),
    ids: createSequentialIdFactory('s'),
    initialDb: () => structuredClone(initial),
    initialSession: opts.session ?? { userId: null },
  })
  return {
    store,
    storage,
    db: () => store.getState().db,
    now: () => clock,
    setNow(time) {
      clock = time
    },
    advance(ms) {
      clock += ms
    },
    as(userId) {
      if (userId) store.getState().login(userId)
      else store.getState().logout()
      return store.getState()
    },
  }
}

/** Jogador sem time (free agent). */
export function addFreeAgent(db: Database, id: ID, overrides: Partial<User> = {}): User {
  const user: User = {
    id,
    steamId: `7656119800${id.length}${Object.keys(db.users).length}`,
    nickname: `Free agent ${id}`,
    avatarUrl: null,
    avatarHue: 200,
    role: 'player',
    country: 'BR',
    positions: ['entry'],
    gcLevel: 14,
    createdAt: new Date(T0 - 100 * DAY).toISOString(),
    teamId: null,
    ...overrides,
  }
  db.users[id] = user
  return user
}

/** Primeira partida do estágio com os dois times definidos. */
export function firstPlayable(db: Database, stageId: ID): Match {
  const m = stageMatches(db, stageId).find((x) => x.teamAId && x.teamBId && x.status !== 'finished' && x.status !== 'walkover')
  if (!m) throw new Error('Nenhuma partida jogável no estágio.')
  return m
}

export function captainOf(db: Database, teamId: ID | null | undefined): ID {
  const team = teamId ? db.teams[teamId] : undefined
  if (!team) throw new Error(`Time ${teamId} não encontrado.`)
  return team.captainId
}

/** Um jogador do elenco que não é o capitão. */
export function playerOf(db: Database, teamId: ID | null | undefined): ID {
  const team = teamId ? db.teams[teamId] : undefined
  const member = team?.members.find((m) => m.userId !== team.captainId)
  if (!member) throw new Error(`Time ${teamId} sem jogadores além do capitão.`)
  return member.userId
}

export const scheduledMs = (m: Match): number => Date.parse(m.scheduledAt as string)
export const minutes = (n: number): number => n * MINUTE
