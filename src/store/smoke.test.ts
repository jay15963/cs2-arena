/**
 * Smoke test de integração da fundação: seed (F2) → store → consultas usadas pelo shell → derivações das chaves (F3).
 * Usa um instante fixo, storage em memória e relógio controlado (nada de `localStorage` ou `Date.now()`).
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { computeStandings } from '@/domain/bracket'
import { createSequentialIdFactory } from '@/domain/ids'
import { DAY, HOUR, MINUTE } from '@/domain/time'
import type { Database, ID, Match } from '@/domain/types'
import { buildSeed, DEMO_ACCOUNTS, DEMO_USER_IDS } from '@/mock/seed'
import { GEOMETRY_COMPACT, GEOMETRY_REGULAR, GEOMETRY_WIDE, layoutTree } from '@/components/bracket/layout'
import { stageSummaryText } from '@/components/bracket/labels'
import { buildBracketModel } from '@/components/bracket/model'
import { buildStageSteps } from '@/components/bracket/StageStepper'
import { buildSwissData } from '@/components/bracket/swiss'
import { needsMyAction, sideOf } from '@/lib/match'
import * as Q from './queries'
import { createAppStore, createMemoryStorage, type AppStore } from './useApp'

/** Terça, 08/12/2026 · 15:42 em Brasília. */
const NOW = Date.parse('2026-12-08T18:42:00.000Z')
const ACTIVE_MATCH: Match['status'][] = ['scheduled', 'checkin', 'ready', 'awaiting_confirmation', 'disputed']

function makeStore(storage = createMemoryStorage(), start = NOW) {
  let clock = start
  const store = createAppStore({
    storage,
    name: 'cs2arena-smoke',
    now: () => new Date(clock),
    ids: createSequentialIdFactory('smoke'),
    initialDb: (now) => buildSeed(now),
  })
  return {
    store,
    storage,
    db: () => store.getState().db,
    setNow: (t: number) => {
      clock = t
    },
  }
}

/** Invariantes de integridade referencial e de elenco (valem para o seed e depois de processar prazos). */
function expectIntegrity(db: Database) {
  const teams = Object.values(db.teams)
  const activeTeams = teams.filter((t) => !t.disbandedAt)

  // partidas apontam para campeonato, estágio, grupo, times e partidas seguintes que existem
  for (const m of Object.values(db.matches)) {
    const stage = db.stages[m.stageId]
    expect(db.tournaments[m.tournamentId], `${m.id}: campeonato`).toBeDefined()
    expect(stage, `${m.id}: estágio`).toBeDefined()
    expect(stage?.tournamentId, `${m.id}: estágio de outro campeonato`).toBe(m.tournamentId)
    if (m.groupId) expect(stage?.groups.some((g) => g.id === m.groupId), `${m.id}: grupo`).toBe(true)
    for (const teamId of [m.teamAId, m.teamBId]) if (teamId) expect(db.teams[teamId], `${m.id}: time ${teamId}`).toBeDefined()
    if (m.teamAId && m.teamBId) expect(m.teamAId, `${m.id}: time contra ele mesmo`).not.toBe(m.teamBId)
    if (m.nextMatchId) expect(db.matches[m.nextMatchId], `${m.id}: nextMatchId`).toBeDefined()
    if (m.loserNextMatchId) expect(db.matches[m.loserNextMatchId], `${m.id}: loserNextMatchId`).toBeDefined()
    if (m.disputeId) expect(db.disputes[m.disputeId]?.matchId, `${m.id}: disputa`).toBe(m.id)
    if (m.status === 'finished' || m.status === 'walkover') expect(m.result, `${m.id}: resultado`).toBeDefined()
    if (m.result?.winnerId) expect([m.teamAId, m.teamBId], `${m.id}: vencedor fora da partida`).toContain(m.result.winnerId)
    if (m.scheduledAt) expect(Number.isFinite(Date.parse(m.scheduledAt)), `${m.id}: data`).toBe(true)
  }

  // estágios e campeonatos
  for (const s of Object.values(db.stages)) {
    expect(db.tournaments[s.tournamentId]?.stageIds, `${s.id}: fora do campeonato`).toContain(s.id)
    for (const teamId of [...s.participantIds, ...s.advancedIds, ...s.groups.flatMap((g) => g.teamIds)]) {
      expect(db.teams[teamId], `${s.id}: time ${teamId}`).toBeDefined()
    }
  }
  for (const t of Object.values(db.tournaments)) {
    expect(db.seasons[t.seasonId], `${t.id}: temporada`).toBeDefined()
    if (t.championTeamId) expect(db.teams[t.championTeamId], `${t.id}: campeão`).toBeDefined()
  }
  for (const r of Object.values(db.registrations)) {
    expect(db.tournaments[r.tournamentId], `${r.id}: campeonato`).toBeDefined()
    expect(db.teams[r.teamId], `${r.id}: time`).toBeDefined()
    for (const userId of r.rosterUserIds) expect(db.users[userId], `${r.id}: jogador ${userId}`).toBeDefined()
  }

  // nenhum time com 2 capitães; capitão é membro do próprio time
  const captainOf = new Map<ID, ID>()
  for (const team of activeTeams) {
    expect(team.members.some((m) => m.userId === team.captainId), `${team.id}: capitão fora do elenco`).toBe(true)
    expect(captainOf.has(team.captainId), `${team.captainId}: capitão de 2 times`).toBe(false)
    captainOf.set(team.captainId, team.id)
    const ids = team.members.map((m) => m.userId)
    expect(new Set(ids).size, `${team.id}: membro repetido`).toBe(ids.length)
  }

  // todo usuário em no máximo 1 time, coerente com `user.teamId`
  const teamOf = new Map<ID, ID>()
  for (const team of activeTeams) {
    for (const member of team.members) {
      expect(teamOf.has(member.userId), `${member.userId}: em 2 times`).toBe(false)
      teamOf.set(member.userId, team.id)
      expect(db.users[member.userId]?.teamId, `${member.userId}: teamId`).toBe(team.id)
    }
  }
  for (const user of Object.values(db.users)) {
    if (user.teamId) expect(teamOf.get(user.id), `${user.id}: teamId sem elenco`).toBe(user.teamId)
  }

  for (const n of Object.values(db.notifications)) expect(db.users[n.userId], `${n.id}: destinatário`).toBeDefined()
  for (const d of Object.values(db.disputes)) expect(db.matches[d.matchId], `${d.id}: partida`).toBeDefined()
}

describe('smoke: seed + store + consultas do shell', () => {
  let app: ReturnType<typeof makeStore>
  let store: AppStore
  let seed: Database

  beforeAll(() => {
    app = makeStore()
    store = app.store
    seed = app.db()
  })

  it('o store inicializa com o seed e persiste o banco na primeira mudança', () => {
    expect(Object.keys(seed.users).length).toBeGreaterThan(100)
    expect(Object.keys(seed.teams).length).toBeGreaterThanOrEqual(30)
    expect(store.getState().session.userId).toBeNull()
    const other = makeStore()
    other.store.getState().login(DEMO_USER_IDS.player)
    const raw = other.storage.getItem('cs2arena-smoke')
    expect(typeof raw).toBe('string')
    expect(JSON.parse(raw as string).state.session.userId).toBe(DEMO_USER_IDS.player)
  })

  it('mantém a integridade referencial e as regras de elenco', () => {
    expectIntegrity(seed)
  })

  it('tem as contas de demonstração e o login funciona com cada uma', () => {
    expect(DEMO_ACCOUNTS).toHaveLength(4)
    for (const account of DEMO_ACCOUNTS) {
      expect(seed.users[account.id], account.id).toBeDefined()
      store.getState().login(account.id)
      expect(store.getState().session.userId).toBe(account.id)
      // consultas que o shell (header, bottom nav, sidebar) faz para qualquer conta
      expect(() => {
        Q.getPendingActions(seed, account.id, NOW)
        Q.getMyNextMatches(seed, account.id)
        Q.getNotifications(seed, account.id)
        Q.getUnreadCount(seed, account.id)
      }).not.toThrow()
    }
    expect(seed.users[DEMO_USER_IDS.admin]?.role).toBe('admin')
    store.getState().login('u_nao_existe')
    expect(store.getState().session.userId).toBe(DEMO_ACCOUNTS[3]?.id)
    store.getState().logout()
    expect(store.getState().session.userId).toBeNull()
  })

  it('o capitão demo tem partida hoje com check-in aberto (e o botão central aponta para ela)', () => {
    const userId = DEMO_USER_IDS.captain
    const team = Q.getUserTeam(seed, userId)
    expect(team?.captainId).toBe(userId)
    const pending = Q.getPendingActions(seed, userId, NOW)
    const checkin = pending.find((p) => p.kind === 'checkin')
    expect(checkin, 'pendência de check-in').toBeDefined()
    const match = checkin!.match
    expect(match.status).toBe('checkin')
    const startsIn = Date.parse(match.scheduledAt ?? '') - NOW
    expect(startsIn).toBeGreaterThan(0)
    expect(startsIn).toBeLessThan(2 * HOUR)
    const side = sideOf(match, team?.id)
    expect(side).not.toBeNull()
    expect(match.checkIn[side!]).toBeNull()
    // mesma leitura do helper de UI usado pelo botão "Partida"
    expect(needsMyAction(match, team?.id, NOW)).toBe(true)
    expect(Q.getMyNextMatches(seed, userId).some((m) => m.id === match.id)).toBe(true)
  })

  it('tem disputa aberta, campeonatos arquivados e ranking', () => {
    const active = Q.getDisputes(seed, 'active')
    expect(active.length).toBeGreaterThan(0)
    expect(active.some((d) => d.status === 'open')).toBe(true)
    for (const d of active) expect(seed.matches[d.matchId]?.status).toBe('disputed')

    const archived = Q.getArchivedTournaments(seed)
    expect(archived.length).toBeGreaterThanOrEqual(2)
    for (const t of archived) expect(t.deletedReason).toBeTruthy()
    // arquivados não aparecem na lista normal
    const listed = Q.getTournaments(seed, { phase: 'all' }, NOW).map((t) => t.id)
    for (const t of archived) expect(listed).not.toContain(t.id)

    const ranking = Q.getRanking(seed)
    expect(ranking.length).toBeGreaterThan(0)
    expect(ranking[0]?.position).toBe(1)
    for (const row of ranking) {
      expect(seed.teams[row.teamId], row.teamId).toBeDefined()
      expect(Number.isFinite(row.points) && Number.isFinite(row.elo)).toBe(true)
    }
    expect(Q.getHallOfFame(seed).champions.length).toBeGreaterThan(0)
  })

  it('as telas de admin têm dados (visão geral e agenda)', () => {
    const overview = Q.getAdminOverview(seed, NOW)
    expect(overview.kpis.liveTournaments).toBeGreaterThan(0)
    const items = Q.getCalendarItems(seed, { from: NOW - 7 * DAY, to: NOW + 30 * DAY })
    expect(items.length).toBeGreaterThan(0)
  })
})

describe('smoke: chaves (F3) sobre os estágios do seed (F2)', () => {
  const db = buildSeed(new Date(NOW))
  const matches = Object.values(db.matches)
  const stages = Object.values(db.stages)

  it('todo estágio de eliminação vira um modelo de chave com layout válido', () => {
    const elim = stages.filter((s) => (s.format === 'single_elim' || s.format === 'double_elim') && s.status !== 'pending')
    expect(elim.length).toBeGreaterThan(0)
    for (const stage of elim) {
      const model = buildBracketModel(stage, matches)
      expect(model.nodes.size, stage.id).toBe(matches.filter((m) => m.stageId === stage.id).length)
      for (const g of [GEOMETRY_REGULAR, GEOMETRY_WIDE, GEOMETRY_COMPACT]) {
        const layout = layoutTree(model, g)
        expect(layout.placed.size, stage.id).toBe(model.nodes.size)
        for (const p of layout.placed.values()) expect(Number.isFinite(p.x) && Number.isFinite(p.y), stage.id).toBe(true)
        for (const c of layout.connectors) expect(c.d, stage.id).not.toMatch(/NaN|undefined/)
      }
    }
  })

  it('suíço, grupos e GSL calculam classificação sem erro', () => {
    for (const stage of stages.filter((s) => s.status !== 'pending')) {
      if (stage.format === 'swiss') {
        const data = buildSwissData(stage, matches)
        expect(data.rounds.length, stage.id).toBeGreaterThan(0)
        const rows = computeStandings(stage, matches.filter((m) => m.stageId === stage.id))
        expect(rows.length, stage.id).toBe(stage.participantIds.length)
      }
      if (stage.format === 'round_robin' || stage.format === 'gsl') {
        for (const group of stage.groups) {
          const rows = Q.getStandings(db, stage.id, group.id)
          expect(rows.map((r) => r.teamId).sort(), `${stage.id}/${group.id}`).toEqual([...group.teamIds].sort())
        }
      }
    }
  })

  it('resumo do estágio e etapas do campeonato não têm buracos', () => {
    for (const stage of stages) expect(stageSummaryText(stage), stage.id).not.toMatch(/undefined|NaN|null/)
    for (const t of Object.values(db.tournaments)) {
      const steps = buildStageSteps(Q.getStagesOf(db, t.id), t, matches, db.teams)
      expect(steps.length, t.id).toBe(t.stageIds.length + 2)
      for (const step of steps) expect(step.title, t.id).toBeTruthy()
    }
  })
})

describe('smoke: prazos ao longo do tempo', () => {
  it('processDeadlines é idempotente no instante do seed', () => {
    const app = makeStore()
    const before = app.db()
    expect(() => app.store.getState().processDeadlines()).not.toThrow()
    expect(app.db()).toBe(before)
  })

  it('aplica W.O. no check-in vencido do capitão demo e segue íntegro por uma semana', () => {
    const app = makeStore()
    const captainMatch = Q.getPendingActions(app.db(), DEMO_USER_IDS.captain, NOW).find((p) => p.kind === 'checkin')!.match
    const captainTeam = Q.getUserTeam(app.db(), DEMO_USER_IDS.captain)!.id

    for (const offset of [10 * MINUTE, HOUR, 3 * HOUR, DAY, 3 * DAY, 7 * DAY]) {
      app.setNow(NOW + offset)
      expect(() => app.store.getState().processDeadlines(), `+${offset / MINUTE} min`).not.toThrow()
      // segunda passada no mesmo instante não muda nada
      const settled = app.db()
      app.store.getState().processDeadlines()
      expect(app.db(), `+${offset / MINUTE} min (idempotente)`).toBe(settled)

      if (offset === HOUR) {
        const m = app.db().matches[captainMatch.id]!
        expect(m.status).toBe('walkover')
        expect(m.result?.winnerId).not.toBe(captainTeam)
        expect(m.result?.source).toBe('walkover')
      }
    }

    const db = app.db()
    expectIntegrity(db)
    const later = NOW + 7 * DAY
    // nada fica preso em check-in vencido nem em confirmação vencida
    for (const m of Object.values(db.matches)) {
      const t = db.tournaments[m.tournamentId]!
      if (t.status !== 'ongoing' || t.deletedAt || !ACTIVE_MATCH.includes(m.status) || !m.scheduledAt) continue
      const closesAt = Date.parse(m.scheduledAt) - t.checkInClosesMinutes * MINUTE
      if (m.status === 'checkin') expect(closesAt, m.id).toBeGreaterThan(later)
      if (m.status === 'awaiting_confirmation') {
        const at = Math.min(...[m.reports.A?.at, m.reports.B?.at].filter((x): x is string => !!x).map(Date.parse))
        expect(at + t.reportConfirmMinutes * MINUTE, m.id).toBeGreaterThan(later)
      }
    }
  })

  it('só regrava o storage quando o banco ou a sessão mudam (toasts não reserializam o banco)', () => {
    const memory = createMemoryStorage()
    let writes = 0
    const counting = { ...memory, setItem: (name: string, value: string) => (writes++, memory.setItem(name, value)) }
    const app = makeStore(counting)
    const s = () => app.store.getState()
    s().login(DEMO_USER_IDS.captain)
    expect(writes).toBe(1)
    s().toast({ kind: 'info', title: 'Olá' })
    s().dismissToast(s().toasts[0]!.id)
    s().processDeadlines() // nada vencido no instante do seed
    expect(writes).toBe(1)
    s().markAllNotificationsRead()
    expect(writes).toBe(2)
    s().logout()
    expect(writes).toBe(3)
  })

  it('reidrata o banco salvo e exporta/importa sem perdas', () => {
    const storage = createMemoryStorage()
    const first = makeStore(storage)
    first.store.getState().login(DEMO_USER_IDS.captain)
    first.setNow(NOW + HOUR)
    first.store.getState().processDeadlines()
    const saved = JSON.stringify(first.db())

    const second = makeStore(storage, NOW + 2 * HOUR)
    expect(JSON.stringify(second.db())).toBe(saved)
    expect(second.store.getState().session.userId).toBe(DEMO_USER_IDS.captain)

    const exported = second.store.getState().exportDb()
    const third = makeStore(createMemoryStorage())
    expect(third.store.getState().importDb(exported).ok).toBe(true)
    expect(JSON.stringify(third.db())).toBe(saved)
    expect(third.store.getState().importDb('{"nada": true}').ok).toBe(false)
  })
})
