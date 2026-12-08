import { beforeAll, describe, expect, it } from 'vitest'
import { beginTx, teamLockingTournament } from '@/domain/db'
import { createEngineContext } from '@/domain/engine/context'
import { processDeadlines } from '@/domain/engine/deadlines'
import { createSequentialIdFactory } from '@/domain/ids'
import { formatMatchDate } from '@/domain/notify'
import { DAY, MINUTE } from '@/domain/time'
import type { Database, ID, Match, Tournament } from '@/domain/types'
import * as Q from '@/store/queries'
import { isDatabaseShape } from '@/store/useApp'
import { buildSeed, DEMO_ACCOUNTS, DEMO_USER_IDS } from './seed'

const NOW = new Date('2026-12-08T18:42:00.000Z')
const LOBO = 't_lobo'
const CAPI = 't_capi'

let db: Database

beforeAll(() => {
  db = buildSeed(NOW)
})

const byName = (name: string): Tournament => {
  const t = Object.values(db.tournaments).find((x) => x.name === name)
  if (!t) throw new Error(`Campeonato "${name}" não encontrado no seed.`)
  return t
}
const hasTeam = (m: Match, teamId: ID) => m.teamAId === teamId || m.teamBId === teamId

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) deepFreeze(child)
  }
  return value
}

describe('seed de demonstração', () => {
  it('é determinístico para o mesmo instante e tem o formato do banco', () => {
    expect(isDatabaseShape(db)).toBe(true)
    expect(JSON.stringify(buildSeed(NOW))).toBe(JSON.stringify(db))
  })

  it('não deixa prazos vencidos para trás (em vários instantes)', () => {
    const nows = ['2026-12-08T18:42:00.000Z', '2026-01-03T02:10:00.000Z', '2026-07-15T12:00:00.000Z', '2027-03-01T23:59:00.000Z']
    for (const iso of nows) {
      const now = new Date(iso)
      const seeded = iso === NOW.toISOString() ? db : buildSeed(now)
      const ctx = createEngineContext({ now: new Date(now.getTime() + MINUTE), ids: createSequentialIdFactory('x'), notify: true })
      expect(processDeadlines(beginTx(seeded), ctx), iso).toBe(0)
    }
  })

  it('não tem nada no futuro do histórico', () => {
    const now = NOW.getTime()
    for (const n of Object.values(db.notifications)) expect(Date.parse(n.createdAt)).toBeLessThanOrEqual(now)
    for (const a of db.audit) expect(Date.parse(a.at)).toBeLessThanOrEqual(now)
    for (const m of Object.values(db.matches)) {
      for (const e of m.events) expect(Date.parse(e.at)).toBeLessThanOrEqual(now)
      if (m.result) expect(Date.parse(m.result.decidedAt)).toBeLessThanOrEqual(now)
    }
    for (const s of db.rankingSnapshots) expect(Date.parse(s.takenAt)).toBeLessThanOrEqual(now)
  })

  it('mantém as referências entre entidades consistentes', () => {
    for (const team of Object.values(db.teams)) {
      expect(db.users[team.captainId], team.id).toBeDefined()
      if (!team.disbandedAt) expect(team.members.some((m) => m.userId === team.captainId), team.id).toBe(true)
      for (const member of team.members) expect(db.users[member.userId]?.teamId, member.userId).toBe(team.id)
    }
    for (const user of Object.values(db.users)) {
      if (user.teamId) expect(db.teams[user.teamId]?.members.some((m) => m.userId === user.id), user.id).toBe(true)
    }
    for (const m of Object.values(db.matches)) {
      expect(db.tournaments[m.tournamentId], m.id).toBeDefined()
      expect(db.stages[m.stageId], m.id).toBeDefined()
      for (const teamId of [m.teamAId, m.teamBId]) if (teamId) expect(db.teams[teamId], m.id).toBeDefined()
      if (m.disputeId) expect(db.disputes[m.disputeId]?.matchId).toBe(m.id)
    }
    for (const r of Object.values(db.registrations)) {
      expect(db.tournaments[r.tournamentId]).toBeDefined()
      expect(db.teams[r.teamId]).toBeDefined()
    }
    for (const t of Object.values(db.tournaments)) {
      expect(db.seasons[t.seasonId], t.name).toBeDefined()
      for (const stageId of t.stageIds) expect(db.stages[stageId]?.tournamentId).toBe(t.id)
    }
    for (const n of Object.values(db.notifications)) expect(db.users[n.userId]).toBeDefined()
  })

  it('tem as contas de demonstração prontas para testar', () => {
    expect(DEMO_ACCOUNTS.map((a) => a.kind)).toEqual(['captain', 'free_agent', 'player', 'admin'])
    for (const account of DEMO_ACCOUNTS) expect(db.users[account.id], account.id).toBeDefined()
    expect(db.teams[LOBO]?.captainId).toBe(DEMO_USER_IDS.captain)
    expect(db.users[DEMO_USER_IDS.freeAgent]?.teamId).toBeNull()
    expect(db.users[DEMO_USER_IDS.player]?.teamId).toBe(CAPI)
    expect(db.teams[CAPI]?.captainId).not.toBe(DEMO_USER_IDS.player)
    expect(db.users[DEMO_USER_IDS.admin]?.role).toBe('admin')
    expect(Q.getUnreadCount(db, DEMO_USER_IDS.captain)).toBeGreaterThan(0)
  })

  it('tem campeonatos em todas as fases, com arquivados', () => {
    const counts = Q.countTournamentsByPhase(db, NOW.getTime())
    expect(counts).toMatchObject({ live: 2, open: 1, upcoming: 1, draft: 1, archived: 2 })
    expect(counts.finished).toBeGreaterThanOrEqual(4)
    expect(byName('Copa Arena Brasil').featured).toBe(true)
    expect(Q.tournamentPhase(byName('Copa dos Estados'), NOW.getTime())).toBe('upcoming')
    const archived = Q.getArchivedTournaments(db)
    expect(archived.map((t) => t.status).sort()).toEqual(['finished', 'registration'])
    for (const t of archived) expect(t.deletedReason).toBeTruthy()
  })

  it('tem campeões diferentes, placements e snapshots de ranking', () => {
    const finished = Object.values(db.tournaments).filter((t) => t.status === 'finished')
    const champions = new Set(finished.map((t) => t.championTeamId))
    expect(champions.size).toBeGreaterThanOrEqual(4)
    for (const t of finished) {
      expect(t.placements?.find((p) => p.placement === 1)?.teamId, t.name).toBe(t.championTeamId)
    }
    expect(db.rankingSnapshots.length).toBeGreaterThanOrEqual(6)
    const active = Q.getActiveSeason(db)
    expect(active).toBeDefined()
    const ranking = Q.getRanking(db, active?.id)
    expect(ranking.length).toBeGreaterThan(16)
    expect(ranking[0]?.points).toBeGreaterThan(0)
    expect(Q.getHallOfFame(db).champions.length).toBe(finished.filter((t) => !t.deletedAt).length)
  })

  it('Copa Arena Brasil: rodada 3 do suíço com partidas em todos os estados', () => {
    const b = byName('Copa Arena Brasil')
    expect(b.status).toBe('ongoing')
    const round3 = Object.values(db.matches).filter((m) => m.tournamentId === b.id && m.round === 3 && m.teamAId && m.teamBId)
    const statuses = round3.map((m) => m.status)
    expect(statuses).toEqual(expect.arrayContaining(['checkin', 'ready', 'awaiting_confirmation', 'disputed', 'scheduled']))
    expect(statuses.filter((s) => s === 'finished' || s === 'walkover').length).toBeGreaterThanOrEqual(3)

    const lobo = round3.find((m) => hasTeam(m, LOBO))!
    const loboSide = lobo.teamAId === LOBO ? 'A' : 'B'
    expect(lobo.status).toBe('checkin')
    expect(lobo.checkIn[loboSide]).toBeNull()
    expect(lobo.checkIn[loboSide === 'A' ? 'B' : 'A']).toBeTruthy()

    const capi = round3.find((m) => hasTeam(m, CAPI))!
    expect(capi.status).toBe('ready')
    expect(capi.lobby.gcRoomUrl).toMatch(/^https:\/\/gamersclub\.com\.br\//)
    expect(capi.events.some((e) => e.type === 'checked_in' && e.actorId === DEMO_USER_IDS.player)).toBe(true)

    const pending = Q.getPendingActions(db, DEMO_USER_IDS.captain, NOW.getTime())
    expect(pending.find((p) => p.matchId === lobo.id)?.kind).toBe('checkin')
  })

  it('Liga Arena Série A: placar do Lobo aguardando confirmação e disputa automática', () => {
    const c = byName('Liga Arena Série A')
    const lower2 = Object.values(db.matches).filter((m) => m.tournamentId === c.id && m.side === 'lower' && m.round === 2)
    const lobo = lower2.find((m) => hasTeam(m, LOBO))!
    const loboSide = lobo.teamAId === LOBO ? 'A' : 'B'
    expect(lobo.status).toBe('awaiting_confirmation')
    expect(lobo.reports[loboSide]?.reportedBy).toBe(DEMO_USER_IDS.captain)
    expect(lobo.reports[loboSide === 'A' ? 'B' : 'A']).toBeUndefined()

    const conflict = lower2.find((m) => m !== lobo)!
    expect(conflict.status).toBe('disputed')
    expect(db.disputes[conflict.disputeId as ID]?.openedBy).toBe('system')

    const active = Q.getDisputes(db, 'active')
    expect(active).toHaveLength(2)
    expect(active.map((d) => d.status).sort()).toEqual(['in_review', 'open'])
  })

  it('tem convites, pedidos, mural e suporte para as contas de demonstração', () => {
    expect(Q.getUserInvites(db, DEMO_USER_IDS.freeAgent).map((i) => i.teamId)).toContain('t_qq')
    expect(Q.getUserJoinRequests(db, DEMO_USER_IDS.freeAgent).map((r) => r.teamId)).toContain('t_boto')
    expect(Q.getTeamJoinRequests(db, 't_qq').length).toBeGreaterThanOrEqual(1)
    expect(Q.getFreeAgentPosts(db, { kind: 'lft' }).length).toBeGreaterThanOrEqual(8)
    expect(Q.getFreeAgentPosts(db, { kind: 'lfp' }).length).toBeGreaterThanOrEqual(3)
    expect(Q.getTickets(db, 'mine', DEMO_USER_IDS.captain).length).toBeGreaterThanOrEqual(1)
    expect(Q.getTickets(db, 'all', DEMO_USER_IDS.admin).length).toBe(5)
    expect(Object.values(db.users).some((u) => !!u.bannedAt)).toBe(true)
  })

  it('não deixa convites nem pedidos pendentes para times com elenco travado', () => {
    const pending = [
      ...Object.values(db.invites).filter((i) => i.status === 'pending'),
      ...Object.values(db.joinRequests).filter((r) => r.status === 'pending'),
    ]
    expect(pending.length).toBeGreaterThan(0)
    for (const p of pending) expect(teamLockingTournament(db, p.teamId), p.id).toBeUndefined()
  })

  it('remarcações do seed geram evento e aviso de reagendamento', () => {
    const lobo = Object.values(db.matches).find(
      (m) => m.tournamentId === byName('Liga Arena Série A').id && m.side === 'lower' && m.round === 2 && hasTeam(m, LOBO),
    )!
    const last = [...lobo.events].reverse().find((e) => e.type === 'rescheduled')
    expect(last).toBeDefined()
    const notes = Object.values(db.notifications).filter(
      (n) => n.userId === DEMO_USER_IDS.captain && n.type === 'match_scheduled' && n.href?.includes(lobo.id),
    )
    expect(notes.at(-1)?.title).toBe('Partida reagendada')
    expect(notes.at(-1)?.body).toContain(formatMatchDate(lobo.scheduledAt as string))
    expect(last?.message).toContain(formatMatchDate(lobo.scheduledAt as string))
  })

  it('as consultas não alteram o banco (funções puras)', () => {
    const frozen = deepFreeze(structuredClone(db))
    const now = NOW.getTime()
    const b = byName('Copa Arena Brasil').id
    const firstStage = frozen.tournaments[b]!.stageIds[0]!
    const users = Object.values(DEMO_USER_IDS)
    expect(() => {
      Q.getTournaments(frozen, { phase: 'all', includeDrafts: true, includeArchived: true }, now)
      Q.getFinishedTournaments(frozen)
      Q.getStagesOf(frozen, b)
      Q.getCurrentStage(frozen, b)
      Q.getRegistrations(frozen, b)
      Q.getTournamentSlots(frozen, b)
      Q.getMatchesOf(frozen, { tournamentId: b })
      Q.getStandings(frozen, firstStage)
      Q.getRanking(frozen)
      Q.getSeasons(frozen)
      Q.getTeams(frozen)
      Q.getAuditLog(frozen, { limit: 50 })
      Q.getAdminOverview(frozen, now)
      Q.getCalendarItems(frozen, { from: now - 7 * DAY, to: now + 30 * DAY })
      Q.getHallOfFame(frozen)
      Q.getDisputes(frozen)
      for (const userId of users) {
        Q.getPendingActions(frozen, userId, now)
        Q.getMyNextMatches(frozen, userId)
        Q.getNotifications(frozen, userId)
        Q.getUserMemberships(frozen, userId)
      }
      for (const teamId of [LOBO, CAPI]) {
        Q.getTeamMembers(frozen, teamId)
        Q.getFormerMembers(frozen, teamId)
        Q.getTeamHistory(frozen, teamId, { order: 'asc' })
        Q.getTeamTitles(frozen, teamId)
        Q.getTeamTournaments(frozen, teamId)
        Q.getTeamStats(frozen, teamId)
        Q.getTeamRankingTrend(frozen, teamId)
        Q.getInvitableUsers(frozen, teamId)
      }
    }).not.toThrow()
  })
})
