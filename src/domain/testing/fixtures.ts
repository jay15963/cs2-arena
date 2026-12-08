/**
 * Fixtures dos testes do motor: banco com times/jogadores, campeonato com estágios e um "jogador
 * automático" que decide todas as partidas jogáveis de um estágio. Usado só pelos arquivos `*.test.ts`.
 */
import { isSettled } from '../bracket/progression'
import { DEFAULT_PLACEMENT_POINTS, defaultStageConfig } from '../constants'
import { createEmptyDb, stageMatches } from '../db'
import { createEngineContext, type EngineContext } from '../engine/context'
import { finalizeMatch } from '../engine/matches'
import { generateStage } from '../engine/stages'
import { createSequentialIdFactory } from '../ids'
import { DAY, HOUR } from '../time'
import type {
  BestOf,
  Database,
  ID,
  Match,
  Registration,
  SeedingMethod,
  Stage,
  StageConfig,
  StageFormat,
  Team,
  Tournament,
  User,
} from '../types'

/** Instante de referência dos testes (domingo, 19:00 em Brasília). */
export const T0 = Date.parse('2026-03-01T22:00:00.000Z')

export function ctxAt(time: number = T0, ids = createSequentialIdFactory('x')): EngineContext {
  return createEngineContext({ now: new Date(time), ids, notify: false })
}

export interface FixtureOptions {
  /** Elo inicial do 1º time; os demais descem `eloStep` (seed 1 = maior Elo). */
  topElo?: number
  eloStep?: number
  /** Jogadores por time (padrão 5). */
  playersPerTeam?: number
}

/** Banco com `teamCount` times (`t_01`, `t_02`...) de 5 jogadores e um admin (`u_admin`). */
export function fixtureDb(teamCount: number, opts: FixtureOptions = {}): { db: Database; teamIds: ID[] } {
  const db = createEmptyDb()
  const created = new Date(T0 - 365 * DAY).toISOString()
  const admin: User = {
    id: 'u_admin',
    steamId: '76561190000000000',
    nickname: 'Admin',
    avatarUrl: null,
    avatarHue: 0,
    role: 'admin',
    country: 'BR',
    positions: [],
    gcLevel: 10,
    createdAt: created,
    teamId: null,
  }
  db.users[admin.id] = admin
  db.seasons.s_1 = {
    id: 's_1',
    name: 'Temporada de testes',
    startsAt: new Date(T0 - 200 * DAY).toISOString(),
    endsAt: new Date(T0 + 200 * DAY).toISOString(),
    active: true,
  }
  const teamIds: ID[] = []
  const players = opts.playersPerTeam ?? 5
  for (let i = 1; i <= teamCount; i++) {
    const n = String(i).padStart(2, '0')
    const teamId = `t_${n}`
    const members = Array.from({ length: players }, (_, p) => `u_${n}_${p + 1}`)
    members.forEach((userId, p) => {
      db.users[userId] = {
        id: userId,
        steamId: `7656119${n}${p}`,
        nickname: `Jogador ${n}.${p + 1}`,
        avatarUrl: null,
        avatarHue: 10 * i,
        role: 'player',
        country: 'BR',
        positions: ['rifler'],
        gcLevel: 12,
        createdAt: created,
        teamId,
      }
      db.memberships.push({ userId, teamId, joinedAt: created, leftAt: null })
    })
    const team: Team = {
      id: teamId,
      name: `Time ${n}`,
      tag: `T${n}`,
      logoUrl: null,
      color: '#FFB21A',
      captainId: members[0] as ID,
      members: members.map((userId) => ({ userId, slot: 'starter', joinedAt: created })),
      createdAt: created,
      elo: (opts.topElo ?? 1400) - (i - 1) * (opts.eloStep ?? 10),
    }
    db.teams[teamId] = team
    teamIds.push(teamId)
  }
  return { db, teamIds }
}

export interface FixtureStage {
  format: StageFormat
  name?: string
  config?: Partial<StageConfig>
  seeding?: SeedingMethod
  startsAt?: number
}

/**
 * Campeonato `registration_closed` com inscrições aprovadas para `teamIds` (na ordem) e os estágios
 * informados (pendentes). Início em T0 + 1 dia.
 */
export function addTournament(
  db: Database,
  teamIds: readonly ID[],
  stages: readonly FixtureStage[],
  opts: { id?: ID; status?: Tournament['status']; startsAt?: number; minTeams?: number; maxTeams?: number } = {},
): { tournament: Tournament; stages: Stage[] } {
  const id = opts.id ?? `tn_${Object.keys(db.tournaments).length + 1}`
  const startsAt = opts.startsAt ?? T0 + DAY
  const iso = (t: number) => new Date(t).toISOString()
  const stageList: Stage[] = stages.map((s, order) => {
    const stage: Stage = {
      id: `st_${id}_${order + 1}`,
      tournamentId: id,
      name: s.name ?? `Estágio ${order + 1}`,
      order,
      format: s.format,
      config: defaultStageConfig(s.format, s.config ?? {}),
      seeding: s.seeding ?? (order === 0 ? 'elo' : 'previous_stage'),
      status: 'pending',
      groups: [],
      participantIds: [],
      advancedIds: [],
    }
    if (s.startsAt != null) stage.startsAt = iso(s.startsAt)
    return stage
  })
  const tournament: Tournament = {
    id,
    slug: id,
    name: `Campeonato ${id}`,
    description: 'Campeonato de teste.',
    rules: 'Regras de teste.',
    seasonId: 's_1',
    status: opts.status ?? 'registration_closed',
    bannerColors: ['#FFB21A', '#FF5A1F'],
    tier: 'open',
    region: 'Brasil',
    minTeams: opts.minTeams ?? 2,
    maxTeams: opts.maxTeams ?? Math.max(64, teamIds.length),
    minRoster: 5,
    maxRoster: 8,
    registrationOpensAt: iso(startsAt - 10 * DAY),
    registrationClosesAt: iso(startsAt - DAY),
    startsAt: iso(startsAt),
    checkInOpensMinutes: 30,
    checkInClosesMinutes: 5,
    reportConfirmMinutes: 60,
    placementPoints: DEFAULT_PLACEMENT_POINTS.map((p) => ({ ...p })),
    stageIds: stageList.map((s) => s.id),
    createdBy: 'u_admin',
    createdAt: iso(startsAt - 20 * DAY),
    updatedAt: iso(startsAt - 20 * DAY),
  }
  db.tournaments[id] = tournament
  for (const s of stageList) db.stages[s.id] = s
  teamIds.forEach((teamId, i) => {
    const reg: Registration = {
      id: `reg_${id}_${i + 1}`,
      tournamentId: id,
      teamId,
      rosterUserIds: (db.teams[teamId]?.members ?? []).map((m) => m.userId),
      status: 'approved',
      createdAt: iso(startsAt - 9 * DAY + i * HOUR),
      checkedInAt: null,
    }
    db.registrations[reg.id] = reg
  })
  return { tournament, stages: stageList }
}

/** Placar válido para o formato com o vencedor informado. */
export function scoreFor(bestOf: BestOf, winner: 'A' | 'B', variant = 0): { scoreA: number; scoreB: number } {
  const [w, l] = bestOf === 1 ? [13, 5 + (variant % 7)] : bestOf === 3 ? [2, variant % 2] : [3, variant % 3]
  return winner === 'A' ? { scoreA: w, scoreB: l } : { scoreA: l, scoreB: w }
}

export type Picker = (m: Match, db: Database) => 'A' | 'B'

/** Vence quem tem mais Elo (seed melhor). */
export const higherElo: Picker = (m, db) =>
  (db.teams[m.teamAId as ID]?.elo ?? 0) >= (db.teams[m.teamBId as ID]?.elo ?? 0) ? 'A' : 'B'

/** Vence quem tem o id menor (t_01 > t_02 > ...), independente do Elo atual. */
export const lowerId: Picker = (m) => ((m.teamAId as ID) < (m.teamBId as ID) ? 'A' : 'B')

/** Partidas do estágio que podem ser decididas agora. */
export function playableMatches(db: Database, stageId: ID): Match[] {
  return stageMatches(db, stageId).filter(
    (m) => !!m.teamAId && !!m.teamBId && !isSettled(m) && m.status !== 'pending' && m.status !== 'disputed',
  )
}

/**
 * Decide todas as partidas jogáveis do estágio (inclusive as que surgem na sequência: próximas rodadas,
 * chave inferior, rodadas do suíço) até não sobrar nenhuma. Retorna quantas partidas foram decididas.
 */
export function playStage(db: Database, stageId: ID, ctx: EngineContext, pick: Picker = lowerId): number {
  let played = 0
  for (let guard = 0; guard < 1000; guard++) {
    const next = playableMatches(db, stageId)[0]
    if (!next) return played
    const result = finalizeMatch(
      db,
      next.id,
      { ...scoreFor(next.bestOf, pick(next, db), played), source: 'agreement', decidedAt: ctx.now.toISOString() },
      ctx,
    )
    if (!result.ok) throw new Error(`Falha ao decidir ${next.id}: ${result.error}`)
    played++
  }
  throw new Error('playStage: limite de partidas atingido')
}

/** Gera o estágio (ou lança erro com a mensagem do motor). */
export function mustGenerate(db: Database, stageId: ID, ctx: EngineContext): void {
  const r = generateStage(db, stageId, ctx)
  if (!r.ok) throw new Error(r.error)
}
