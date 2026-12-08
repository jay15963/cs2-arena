/**
 * Regressões dos achados da revisão do store: cada teste reproduz um bug corrigido (o cenário que
 * falhava) e fixa o comportamento esperado.
 */
import { describe, expect, it } from 'vitest'
import { isSettled } from '@/domain/bracket/progression'
import { matchRosterIds, stageMatches } from '@/domain/db'
import { tournamentToDraft } from '@/domain/draft'
import { checkInWindow } from '@/domain/engine/deadlines'
import { createSequentialIdFactory } from '@/domain/ids'
import { approvedTeamIds } from '@/domain/engine/stages'
import { formatMatchDate } from '@/domain/notify'
import { addTournament, fixtureDb, T0 } from '@/domain/testing/fixtures'
import { DAY } from '@/domain/time'
import type { Database, ID, Match } from '@/domain/types'
import { formatMatchDateTime } from '@/lib/format'
import { getNotifications, getPendingActions, getRanking, getTeamRegistration } from './queries'
import { addFreeAgent, captainOf, createTestStore, firstPlayable, GC_URL, minutes, playerOf, scheduledMs } from './testing/storeFixture'
import { bindCrossTabSync, createAppStore, createMemoryStorage } from './useApp'

const ADMIN = 'u_admin'

/** Eliminação simples MD1 de 4 times já gerada (campeonato em andamento). */
function ongoing(teamCount = 4) {
  const { db, teamIds } = fixtureDb(teamCount)
  const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
  const t = createTestStore(db)
  expect(t.as(ADMIN).adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
  const m = firstPlayable(t.db(), stages[0]!.id)
  const match = (): Match => t.db().matches[m.id] as Match
  return { t, tournament, stageId: stages[0]!.id, m, match, teamIds, start: scheduledMs(m) }
}

/** Os dois times da partida fazem check-in 20 min antes do horário. */
function checkInBoth(t: ReturnType<typeof createTestStore>, m: Match) {
  t.setNow(scheduledMs(m) - minutes(20))
  expect(t.as(playerOf(t.db(), m.teamAId)).checkIn(m.id)).toMatchObject({ ok: true })
  expect(t.as(playerOf(t.db(), m.teamBId)).checkIn(m.id)).toMatchObject({ ok: true })
}

describe('inscrições e chave', () => {
  it('não aprova uma segunda inscrição ativa do mesmo time (time duplicado na chave)', () => {
    const { db } = fixtureDb(4)
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_open', status: 'registration', startsAt: T0 + 5 * DAY })
    const t = createTestStore(db)
    const roster = (t.db().teams.t_01?.members ?? []).map((m) => m.userId)
    expect(t.as('u_01_1').registerTeam('tn_open', roster)).toMatchObject({ ok: true })
    const first = getTeamRegistration(t.db(), 'tn_open', 't_01')!
    expect(t.as(ADMIN).adminSetRegistrationStatus(first.id, 'rejected')).toMatchObject({ ok: true })
    expect(t.as('u_01_1').registerTeam('tn_open', roster)).toMatchObject({ ok: true })
    const second = Object.values(t.db().registrations).find((r) => r.teamId === 't_01' && r.id !== first.id)!
    expect(t.as(ADMIN).adminSetRegistrationStatus(second.id, 'approved')).toMatchObject({ ok: true })
    for (const status of ['approved', 'pending', 'waitlist'] as const) {
      expect(t.as(ADMIN).adminSetRegistrationStatus(first.id, status)).toEqual({
        ok: false,
        error: 'Time 01 já tem outra inscrição ativa neste campeonato.',
      })
    }
    expect(approvedTeamIds(t.db(), 'tn_open')).toEqual(['t_01'])
  })

  it('approvedTeamIds ignora duplicatas e times dissolvidos ou suspensos', () => {
    const { db, teamIds } = fixtureDb(4)
    addTournament(db, teamIds, [{ format: 'single_elim' }], { id: 'tn_x' })
    db.registrations.reg_dup = { ...db.registrations.reg_tn_x_1!, id: 'reg_dup' }
    db.teams.t_02 = { ...db.teams.t_02!, disbandedAt: new Date(T0).toISOString() }
    db.teams.t_03 = { ...db.teams.t_03!, bannedAt: new Date(T0).toISOString() }
    expect(approvedTeamIds(db, 'tn_x')).toEqual(['t_01', 't_04'])
  })

  it('jogador que sai do time deixa o elenco inscrito e o estágio exige elenco completo', () => {
    const { db, teamIds } = fixtureDb(4)
    addFreeAgent(db, 'u_fa')
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim' }])
    const t = createTestStore(db)
    expect(t.as('u_01_5').leaveTeam()).toMatchObject({ ok: true })
    const reg = getTeamRegistration(t.db(), stages[0]!.tournamentId, 't_01')!
    expect(reg.rosterUserIds).not.toContain('u_01_5')
    expect(t.as(ADMIN).adminGenerateStage(stages[0]!.id)).toEqual({
      ok: false,
      error: 'Elenco inscrito incompleto: Time 01 (4 de 5). Retire a inscrição ou peça ao capitão para inscrever o time de novo com o elenco atual.',
    })
  })

  it('ex-jogador não age pelo time antigo (elenco da partida segue o time atual)', () => {
    const s = ongoing()
    const db: Database = structuredClone(s.t.db())
    const side = 'A'
    const teamId = s.m.teamAId as ID
    const ex = playerOf(db, teamId)
    // saiu do time depois da inscrição (o elenco inscrito ainda tem o id dele)
    db.users[ex] = { ...db.users[ex]!, teamId: 't_99' }
    db.teams[teamId] = { ...db.teams[teamId]!, members: db.teams[teamId]!.members.filter((x) => x.userId !== ex) }
    expect(Object.values(db.registrations).some((r) => r.teamId === teamId && r.rosterUserIds.includes(ex))).toBe(true)
    expect(matchRosterIds(db, s.m, side)).not.toContain(ex)
    expect(matchRosterIds(db, s.m, side)).toContain(captainOf(db, teamId))
  })

  it('dissolver ou suspender o time retira as inscrições e fecha convites, pedidos e anúncios', () => {
    const { db, teamIds } = fixtureDb(4)
    addFreeAgent(db, 'u_fa')
    addFreeAgent(db, 'u_fb')
    const { tournament } = addTournament(db, teamIds, [{ format: 'single_elim' }])
    const t = createTestStore(db)
    expect(t.as('u_02_1').inviteToTeam('t_02', 'u_fa')).toMatchObject({ ok: true })
    expect(t.as('u_fb').requestToJoin('t_02')).toMatchObject({ ok: true })
    expect(
      t.as('u_02_1').upsertFreeAgentPost({
        kind: 'lfp',
        teamId: 't_02',
        positions: ['awp'],
        availability: 'Noites de semana',
        message: 'Procuramos um AWP para a temporada.',
      }),
    ).toMatchObject({ ok: true })

    expect(t.as(ADMIN).adminDisbandTeam('t_02')).toMatchObject({ ok: true })
    expect(t.as(ADMIN).adminBanTeam('t_03', true)).toMatchObject({ ok: true })

    const status = (teamId: ID) => Object.values(t.db().registrations).find((r) => r.tournamentId === tournament.id && r.teamId === teamId)?.status
    expect(status('t_02')).toBe('withdrawn')
    expect(status('t_03')).toBe('rejected')
    expect(Object.values(t.db().invites).filter((i) => i.teamId === 't_02').map((i) => i.status)).toEqual(['cancelled'])
    expect(Object.values(t.db().joinRequests).filter((r) => r.teamId === 't_02').map((r) => r.status)).toEqual(['cancelled'])
    expect(Object.values(t.db().freeAgentPosts).filter((p) => p.teamId === 't_02').every((p) => !p.active)).toBe(true)
    // suspenso não volta para a chave pela aprovação manual
    const banned = Object.values(t.db().registrations).find((r) => r.teamId === 't_03')!
    expect(t.as(ADMIN).adminSetRegistrationStatus(banned.id, 'approved')).toEqual({ ok: false, error: 'Este time está suspenso.' })
    expect(approvedTeamIds(t.db(), tournament.id)).toEqual(['t_01', 't_04'])
  })

  it('o capitão que sai por último dissolve o time e libera a inscrição', () => {
    const { db, teamIds } = fixtureDb(2, { playersPerTeam: 1 })
    const { tournament } = addTournament(db, teamIds, [{ format: 'single_elim' }])
    const t = createTestStore(db)
    expect(t.as('u_01_1').leaveTeam()).toMatchObject({ ok: true })
    expect(t.db().teams.t_01?.disbandedAt).toBeTruthy()
    expect(getTeamRegistration(t.db(), tournament.id, 't_01')?.status ?? 'withdrawn').toBe('withdrawn')
    expect(approvedTeamIds(t.db(), tournament.id)).toEqual(['t_02'])
  })

  it('rascunho: o save não volta para rascunho com inscrições e abrir inscrições notifica os capitães', () => {
    const { db } = fixtureDb(4)
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_open', status: 'registration', startsAt: T0 + 5 * DAY, maxTeams: 4, minTeams: 2 })
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_draft', status: 'draft', startsAt: T0 + 5 * DAY, maxTeams: 4, minTeams: 2 })
    const t = createTestStore(db)
    expect(t.as('u_01_1').registerTeam('tn_open', (t.db().teams.t_01?.members ?? []).map((m) => m.userId))).toMatchObject({ ok: true })

    const back = { ...tournamentToDraft(t.db(), 'tn_open')!, status: 'draft' as const }
    expect(t.as(ADMIN).adminSaveTournament(back)).toEqual({
      ok: false,
      error: 'Já há times inscritos: feche as inscrições em vez de voltar para rascunho.',
    })

    const open = { ...tournamentToDraft(t.db(), 'tn_draft')!, status: 'registration' as const }
    expect(t.as(ADMIN).adminSaveTournament(open)).toMatchObject({ ok: true })
    const titles = getNotifications(t.db(), 'u_02_1').map((n) => n.title)
    expect(titles).toContain('Inscrições abertas: Campeonato tn_draft')
  })
})

describe('elenco', () => {
  it('o coach não ocupa vaga de jogador no limite de convites e pedidos', () => {
    const { db } = fixtureDb(1, { playersPerTeam: 7 })
    for (const id of ['u_fa', 'u_fb', 'u_fc']) addFreeAgent(db, id)
    const team = db.teams.t_01!
    db.teams.t_01 = {
      ...team,
      members: team.members.map((m, i) => ({ ...m, slot: i < 5 ? 'starter' : i === 5 ? 'reserve' : 'coach' })),
    }
    const t = createTestStore(db)
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
    const inv = Object.values(t.db().invites)[0]!
    expect(t.as('u_fa').respondInvite(inv.id, true)).toMatchObject({ ok: true })
    expect(t.db().teams.t_01?.members.find((m) => m.userId === 'u_fa')?.slot).toBe('reserve')
    // agora são 5 titulares + 2 reservas (+ coach): completo
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fb')).toMatchObject({ ok: false })
    expect(t.as('u_fc').requestToJoin('t_01')).toEqual({ ok: false, error: 'O elenco deste time está completo.' })
  })

  it('não aceita pedido de entrada para time com elenco travado', () => {
    const { db, teamIds } = fixtureDb(4)
    addFreeAgent(db, 'u_fa')
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim' }])
    const t = createTestStore(db)
    expect(t.as(ADMIN).adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
    expect(t.as('u_fa').requestToJoin('t_01')).toEqual({
      ok: false,
      error: expect.stringContaining('Elenco travado: Time 01 está disputando'),
    })
  })

  it('ações de capitão feitas pelo admin vão para a auditoria e avisam que foi a organização', () => {
    const { db } = fixtureDb(2)
    const t = createTestStore(db)
    const audit = () => t.db().audit.length
    const before = audit()
    expect(t.as(ADMIN).removeMember('t_01', 'u_01_5')).toMatchObject({ ok: true })
    expect(t.as(ADMIN).setMemberSlot('t_01', 'u_01_4', 'reserve')).toMatchObject({ ok: true })
    expect(t.as(ADMIN).transferCaptain('t_01', 'u_01_2')).toMatchObject({ ok: true })
    expect(t.as(ADMIN).updateTeam('t_01', { bio: 'Bio ajustada pela organização.' })).toMatchObject({ ok: true })
    expect(audit() - before).toBe(4)
    const removed = getNotifications(t.db(), 'u_01_5')[0]
    expect(removed?.body).toBe('A organização removeu você do Time 01.')
    // o próprio capitão não gera auditoria
    const mid = audit()
    expect(t.as('u_01_2').setMemberSlot('t_01', 'u_01_4', 'starter')).toMatchObject({ ok: true })
    expect(audit()).toBe(mid)
  })
})

describe('partidas', () => {
  it('campeonato cancelado ou arquivado não aceita resultado do admin', () => {
    const s = ongoing()
    const { t, m, tournament } = s
    const elo = () => [t.db().teams[m.teamAId as ID]?.elo, t.db().teams[m.teamBId as ID]?.elo]
    const before = elo()
    expect(t.as(ADMIN).adminSetTournamentStatus(tournament.id, 'cancelled')).toMatchObject({ ok: true })
    const result = { scoreA: 13, scoreB: 4, winnerId: m.teamAId as ID }
    expect(t.as(ADMIN).adminSetMatchResult(m.id, result)).toMatchObject({ ok: false })
    expect(t.as(ADMIN).adminApplyWalkover(m.id, m.teamAId)).toMatchObject({ ok: false })
    expect(elo()).toEqual(before)
    expect(s.match().status).toBe('cancelled')

    const other = ongoing()
    expect(other.t.as(ADMIN).adminDeleteTournament(other.tournament.id, 'Campeonato anulado')).toMatchObject({ ok: true })
    expect(other.t.as(ADMIN).adminSetMatchResult(other.m.id, { scoreA: 13, scoreB: 4, winnerId: other.m.teamAId as ID })).toEqual({
      ok: false,
      error: 'Este campeonato está arquivado. Reative-o antes de registrar resultados.',
    })
    expect(other.t.as(ADMIN).adminRescheduleMatch(other.m.id, new Date(other.start + DAY).toISOString())).toMatchObject({ ok: false })
  })

  it('placar só depois do horário da partida e prazo de confirmação contado a partir dele', () => {
    const s = ongoing()
    const { t, m, match, start } = s
    checkInBoth(t, m)
    const capA = captainOf(t.db(), m.teamAId)
    t.setNow(start - minutes(10))
    const early = t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 3, matchUrl: GC_URL })
    expect(early).toMatchObject({ ok: false, error: expect.stringContaining('Informe o placar depois de jogar') })
    expect(match().status).toBe('ready')

    t.setNow(start + minutes(35))
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 3, matchUrl: GC_URL })).toMatchObject({ ok: true })
    t.store.getState().processDeadlines(new Date(start + minutes(35 + 59)))
    expect(match().status).toBe('awaiting_confirmation')
    t.store.getState().processDeadlines(new Date(start + minutes(35 + 61)))
    expect(match().result?.source).toBe('auto_confirm')
  })

  it('capitão anfitrião sem link da sala recebe "Informar placar" depois do horário', () => {
    const s = ongoing()
    const { t, m, start } = s
    checkInBoth(t, m)
    const host = [captainOf(t.db(), m.teamAId), captainOf(t.db(), m.teamBId)].find((id) =>
      getPendingActions(t.db(), id, start - minutes(10)).some((a) => a.kind === 'host_room'),
    )
    expect(host).toBeDefined()
    for (const after of [0, 30, 90, 240]) {
      const kinds = getPendingActions(t.db(), host, start + minutes(after)).filter((a) => a.matchId === m.id).map((a) => a.kind)
      expect(kinds, `T+${after}`).toEqual(['report'])
    }
  })

  it('reativar um campeonato em andamento reabre os prazos em vez de aplicar W.O. em massa', () => {
    const s = ongoing()
    const { t, tournament, stageId, start } = s
    // uma partida com placar aguardando confirmação e as outras sem check-in
    const [first] = stageMatches(t.db(), stageId).filter((x) => x.teamAId && x.teamBId && !isSettled(x))
    checkInBoth(t, first!)
    t.setNow(start + minutes(40))
    expect(t.as(captainOf(t.db(), first!.teamAId)).reportScore(first!.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })).toMatchObject({ ok: true })
    expect(t.as(ADMIN).adminDeleteTournament(tournament.id, 'Revisão de regulamento')).toMatchObject({ ok: true })

    const restoreAt = start + 2 * DAY
    t.setNow(restoreAt)
    expect(t.as(ADMIN).adminRestoreTournament(tournament.id)).toMatchObject({ ok: true })
    t.store.getState().processDeadlines(new Date(restoreAt + minutes(1)))
    const matches = stageMatches(t.db(), stageId).filter((x) => x.teamAId && x.teamBId)
    expect(matches.some((x) => x.status === 'walkover')).toBe(false)
    for (const x of matches.filter((y) => y.id !== first!.id)) {
      expect(scheduledMs(x)).toBeGreaterThan(restoreAt)
      expect(checkInWindow(t.db(), x)!.opensAt).toBeGreaterThan(restoreAt)
    }
    const awaiting = t.db().matches[first!.id] as Match
    expect(awaiting.status).toBe('awaiting_confirmation')
    t.store.getState().processDeadlines(new Date(restoreAt + minutes(61)))
    expect((t.db().matches[first!.id] as Match).result?.source).toBe('auto_confirm')
  })
})

describe('Elo e ranking', () => {
  function finished() {
    const s = ongoing()
    const { t, tournament, stageId } = s
    const eloBefore = Object.fromEntries(s.teamIds.map((id) => [id, t.db().teams[id]!.elo]))
    for (let guard = 0; guard < 10 && stageMatches(t.db(), stageId).some((x) => !isSettled(x)); guard++) {
      expect(t.as(ADMIN).adminSimulateRound(stageId)).toMatchObject({ ok: true })
    }
    expect(t.as(ADMIN).adminFinishTournament(tournament.id)).toMatchObject({ ok: true })
    return { ...s, eloBefore }
  }

  it('a variação de Elo do ranking compara com o Elo de antes do campeonato', () => {
    const { t, teamIds, eloBefore } = finished()
    const rows = getRanking(t.db(), 's_1')
    for (const id of teamIds) {
      const row = rows.find((r) => r.teamId === id)!
      expect(row.eloDelta, id).toBe(t.db().teams[id]!.elo - eloBefore[id]!)
    }
    expect(rows.some((r) => r.eloDelta !== 0)).toBe(true)
  })

  it('campeonato anulado desfaz o Elo e reativar aplica de novo, mantendo o destaque', () => {
    const { t, tournament, teamIds, eloBefore } = finished()
    t.store.setState((st) => ({
      db: { ...st.db, tournaments: { ...st.db.tournaments, [tournament.id]: { ...st.db.tournaments[tournament.id]!, featured: true } } },
    }))
    const eloAfter = Object.fromEntries(teamIds.map((id) => [id, t.db().teams[id]!.elo]))
    expect(t.as(ADMIN).adminDeleteTournament(tournament.id, 'Resultados anulados')).toMatchObject({ ok: true })
    for (const id of teamIds) expect(t.db().teams[id]!.elo, id).toBe(eloBefore[id])
    expect(t.as(ADMIN).adminRestoreTournament(tournament.id)).toMatchObject({ ok: true })
    for (const id of teamIds) expect(t.db().teams[id]!.elo, id).toBe(eloAfter[id])
    expect(t.db().tournaments[tournament.id]?.featured).toBe(true)
  })
})

describe('textos e persistência', () => {
  it('notificações usam o mesmo fuso da interface', () => {
    for (const iso of ['2026-12-08T02:30:00.000Z', '2026-03-01T22:00:00.000Z', '2026-07-15T12:05:00.000Z']) {
      expect(formatMatchDate(iso)).toBe(formatMatchDateTime(iso))
    }
  })

  it('cota do storage cheia não derruba a ação: grava na memória e avisa', () => {
    const { db } = fixtureDb(2)
    const storage = createMemoryStorage()
    const failing = {
      getItem: storage.getItem,
      removeItem: storage.removeItem,
      setItem: () => {
        throw new DOMException('cheio', 'QuotaExceededError')
      },
    }
    const store = createAppStore({
      storage: failing,
      name: 'quota',
      now: () => new Date(T0),
      ids: createSequentialIdFactory('q'),
      initialDb: () => structuredClone(db),
    })
    const warn = console.warn
    console.warn = () => {}
    try {
      store.getState().login('u_01_1')
      const r = store.getState().updateProfile({ bio: 'Nova bio' })
      expect(r).toMatchObject({ ok: true })
      expect(store.getState().db.users.u_01_1?.bio).toBe('Nova bio')
      expect(store.getState().toasts.map((x) => x.title)).toContain('Não foi possível salvar neste aparelho')
    } finally {
      console.warn = warn
    }
  })

  it('duas abas: a aba ociosa relê o banco antes de gravar (sem perder a edição da outra)', async () => {
    const { db } = fixtureDb(2)
    const storage = createMemoryStorage()
    const make = () =>
      createAppStore({
        storage,
        name: 'tabs',
        now: () => new Date(T0),
        ids: createSequentialIdFactory(`tab${Math.random()}`),
        initialDb: () => structuredClone(db),
      })
    const tab1 = make()
    tab1.getState().login('u_01_1')
    const tab2 = make()
    const target = new EventTarget()
    const unbind = bindCrossTabSync(tab2, target, 'tabs')
    expect(tab1.getState().updateProfile({ bio: 'Editada na aba 1' })).toMatchObject({ ok: true })
    target.dispatchEvent(Object.assign(new Event('storage'), { key: 'tabs', newValue: storage.getItem('tabs') }))
    await Promise.resolve()
    expect(tab2.getState().db.users.u_01_1?.bio).toBe('Editada na aba 1')
    // a aba 2 grava depois (ex.: prazos): a edição da aba 1 continua lá
    tab2.getState().login('u_02_1')
    expect(tab2.getState().updateProfile({ bio: 'Editada na aba 2' })).toMatchObject({ ok: true })
    const reloaded = make()
    expect(reloaded.getState().db.users.u_01_1?.bio).toBe('Editada na aba 1')
    expect(reloaded.getState().db.users.u_02_1?.bio).toBe('Editada na aba 2')
    unbind()
  })
})
