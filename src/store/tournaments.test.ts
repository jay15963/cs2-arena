import { describe, expect, it } from 'vitest'
import { isSettled } from '@/domain/bracket/progression'
import { stageMatches } from '@/domain/db'
import { createTournamentDraft, type TournamentDraft } from '@/domain/draft'
import { addTournament, fixtureDb, T0 } from '@/domain/testing/fixtures'
import { DAY } from '@/domain/time'
import type { ID, Match } from '@/domain/types'
import { playableRoundMatches } from './actions'
import {
  getArchivedTournaments,
  getNotifications,
  getRanking,
  getTeamLock,
  getTeamRegistration,
  getTournaments,
  tournamentPhase,
} from './queries'
import { addFreeAgent, createTestStore } from './testing/storeFixture'

const ADMIN = 'u_admin'

function draftAt(now: number, overrides: Partial<TournamentDraft> = {}): TournamentDraft {
  return {
    ...createTournamentDraft({ now: new Date(now), seasonId: 's_1' }),
    name: 'Copa de Teste',
    description: 'Campeonato criado pelos testes do store.',
    ...overrides,
  }
}

describe('criar, arquivar e reativar campeonatos', () => {
  it('cria rascunho, abre inscrições, arquiva e reativa com auditoria', () => {
    const { db } = fixtureDb(4)
    const t = createTestStore(db)

    expect(t.as('u_01_1').adminSaveTournament(draftAt(t.now()))).toMatchObject({
      ok: false,
      error: 'Apenas administradores podem fazer isso.',
    })
    expect(t.as(ADMIN).adminSaveTournament(draftAt(t.now(), { name: 'x' })).ok).toBe(false)

    const created = t.as(ADMIN).adminSaveTournament(draftAt(t.now()))
    expect(created.ok).toBe(true)
    const id = (created.ok ? created.value : '') as ID
    const tournament = t.db().tournaments[id]
    expect(tournament).toMatchObject({ name: 'Copa de Teste', slug: 'copa-de-teste', status: 'draft', createdBy: ADMIN })
    expect(tournament?.stageIds).toHaveLength(2)
    expect(t.db().stages[tournament?.stageIds[0] as ID]).toMatchObject({ format: 'swiss', status: 'pending' })
    expect(t.db().audit.at(-1)).toMatchObject({ action: 'tournament.create', targetId: id, actorId: ADMIN })

    // rascunho fica fora da lista pública
    expect(getTournaments(t.db(), {}, t.now()).map((x) => x.id)).not.toContain(id)
    expect(getTournaments(t.db(), { includeDrafts: true }, t.now()).map((x) => x.id)).toContain(id)

    // nome repetido ganha slug único
    const copy = t.as(ADMIN).adminSaveTournament(draftAt(t.now()))
    expect(copy.ok && t.db().tournaments[copy.value]?.slug).toBe('copa-de-teste-2')

    // publicar: avisa os capitães
    expect(t.as(ADMIN).adminSetTournamentStatus(id, 'registration')).toMatchObject({ ok: true })
    expect(tournamentPhase(t.db().tournaments[id]!, t.now())).toBe('upcoming')
    expect(tournamentPhase(t.db().tournaments[id]!, t.now() + 2 * DAY)).toBe('open')
    expect(getNotifications(t.db(), 'u_02_1').some((n) => n.title === 'Inscrições abertas: Copa de Teste')).toBe(true)
    expect(t.as(ADMIN).adminSetTournamentStatus(id, 'finished').ok).toBe(false)

    // arquivar exige motivo
    expect(t.as(ADMIN).adminDeleteTournament(id, 'oi').ok).toBe(false)
    expect(t.as(ADMIN).adminDeleteTournament(id, 'Criado por engano nos testes')).toMatchObject({ ok: true })
    const archived = t.db().tournaments[id]!
    expect(archived).toMatchObject({ deletedBy: ADMIN, deletedReason: 'Criado por engano nos testes', status: 'registration' })
    expect(archived.deletedAt).toBe(new Date(t.now()).toISOString())
    expect(tournamentPhase(archived, t.now())).toBe('archived')
    expect(getTournaments(t.db(), { phase: 'all', includeDrafts: true }, t.now()).map((x) => x.id)).not.toContain(id)
    expect(getArchivedTournaments(t.db()).map((x) => x.id)).toEqual([id])
    expect(t.as(ADMIN).adminDeleteTournament(id, 'Arquivando de novo')).toMatchObject({ ok: false, error: 'Este campeonato já está arquivado.' })
    expect(t.as(ADMIN).adminSetTournamentStatus(id, 'registration_closed').ok).toBe(false)

    // reativar devolve o campeonato no mesmo status
    expect(t.as(ADMIN).adminRestoreTournament(id)).toMatchObject({ ok: true })
    expect(t.db().tournaments[id]).toMatchObject({ deletedAt: null, status: 'registration' })
    expect(getArchivedTournaments(t.db())).toEqual([])
    expect(t.as(ADMIN).adminRestoreTournament(id).ok).toBe(false)
    expect(t.db().audit.map((a) => a.action)).toEqual(
      expect.arrayContaining(['tournament.create', 'tournament.status', 'tournament.delete', 'tournament.restore']),
    )

    // duplicar cria um novo rascunho
    const dup = t.as(ADMIN).adminDuplicateTournament(id)
    expect(dup.ok && t.db().tournaments[dup.value]).toMatchObject({ status: 'draft', name: 'Copa de Teste (cópia)' })
  })

  it('cancelar um campeonato em andamento cancela as partidas abertas', () => {
    const { db, teamIds } = fixtureDb(4)
    const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
    const t = createTestStore(db)
    expect(t.as(ADMIN).adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
    expect(t.as(ADMIN).adminSetTournamentStatus(tournament.id, 'cancelled')).toMatchObject({ ok: true })
    expect(stageMatches(t.db(), stages[0]!.id).every((m) => m.status === 'cancelled')).toBe(true)
    expect(getNotifications(t.db(), 'u_03_2').some((n) => n.title === 'Campeonato cancelado')).toBe(true)
  })
})

describe('inscrições', () => {
  function setup() {
    const { db, teamIds } = fixtureDb(4)
    addFreeAgent(db, 'u_fa')
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_open', status: 'registration', startsAt: T0 + 5 * DAY })
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_closed', status: 'registration_closed' })
    addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_future', status: 'registration', startsAt: T0 + 30 * DAY })
    const gc = addTournament(db, [], [{ format: 'single_elim' }], { id: 'tn_gc', status: 'registration', startsAt: T0 + 5 * DAY })
    db.tournaments[gc.tournament.id] = { ...gc.tournament, minGcLevel: 15 }
    const t = createTestStore(db)
    const roster = (teamId: ID, n = 5) => (t.db().teams[teamId]?.members ?? []).slice(0, n).map((m) => m.userId)
    return { t, teamIds, roster }
  }

  it('valida time, capitão, elenco mínimo, prazos e nível GC', () => {
    const { t, roster } = setup()
    expect(t.as('u_fa').registerTeam('tn_open', [])).toMatchObject({ ok: false, error: expect.stringContaining('precisa ter um time') })
    expect(t.as('u_01_2').registerTeam('tn_open', roster('t_01'))).toMatchObject({ ok: false, error: 'Apenas o capitão pode inscrever o time.' })

    const cap = t.as('u_01_1')
    expect(cap.registerTeam('tn_open', roster('t_01', 4))).toMatchObject({
      ok: false,
      error: 'O elenco precisa de pelo menos 5 jogadores (sem contar o coach). Falta 1.',
    })
    expect(cap.registerTeam('tn_open', [...roster('t_01', 4), 'u_02_1'])).toMatchObject({
      ok: false,
      error: 'Só jogadores do seu time podem entrar no elenco inscrito.',
    })
    expect(cap.registerTeam('tn_closed', roster('t_01'))).toMatchObject({ ok: false, error: 'As inscrições deste campeonato não estão abertas.' })
    expect(cap.registerTeam('tn_future', roster('t_01'))).toMatchObject({ ok: false, error: expect.stringContaining('As inscrições abrem em') })
    expect(cap.registerTeam('tn_gc', roster('t_01'))).toMatchObject({ ok: false, error: expect.stringContaining('nível GC mínimo') })
    expect(cap.registerTeam('nao_existe', roster('t_01'))).toMatchObject({ ok: false, error: 'Campeonato não encontrado.' })

    expect(cap.registerTeam('tn_open', roster('t_01'))).toMatchObject({ ok: true })
    const reg = getTeamRegistration(t.db(), 'tn_open', 't_01')
    expect(reg).toMatchObject({ status: 'pending', rosterUserIds: roster('t_01') })
    expect(getNotifications(t.db(), ADMIN).some((n) => n.title === 'Nova inscrição')).toBe(true)
    expect(t.as('u_01_1').registerTeam('tn_open', roster('t_01'))).toMatchObject({
      ok: false,
      error: 'Seu time já está inscrito neste campeonato.',
    })

    // prazo encerrado
    t.setNow(T0 + 4 * DAY + 1)
    expect(t.as('u_02_1').registerTeam('tn_open', roster('t_02'))).toMatchObject({
      ok: false,
      error: 'O prazo de inscrição deste campeonato terminou.',
    })
  })

  it('aprovação, cancelamento e nova inscrição', () => {
    const { t, roster } = setup()
    expect(t.as('u_01_1').registerTeam('tn_open', roster('t_01'))).toMatchObject({ ok: true })
    const reg = getTeamRegistration(t.db(), 'tn_open', 't_01')!
    expect(t.as('u_01_1').adminSetRegistrationStatus(reg.id, 'approved').ok).toBe(false)
    expect(t.as(ADMIN).adminSetRegistrationStatus(reg.id, 'approved')).toMatchObject({ ok: true })
    expect(t.db().registrations[reg.id]?.status).toBe('approved')
    expect(getNotifications(t.db(), 'u_01_3').some((n) => n.title === 'Inscrição aprovada')).toBe(true)

    expect(t.as('u_02_1').withdrawRegistration(reg.id).ok).toBe(false)
    expect(t.as('u_01_1').withdrawRegistration(reg.id)).toMatchObject({ ok: true })
    expect(t.db().registrations[reg.id]?.status).toBe('withdrawn')
    expect(t.as('u_01_1').registerTeam('tn_open', roster('t_01'))).toMatchObject({ ok: true })
  })

  it('trava o elenco durante um campeonato em andamento', () => {
    const { db, teamIds } = fixtureDb(4)
    addFreeAgent(db, 'u_fa')
    addFreeAgent(db, 'u_fb')
    const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
    const t = createTestStore(db)
    expect(t.as('u_fb').requestToJoin('t_01', 'Jogo de AWP.')).toMatchObject({ ok: true })
    expect(t.as(ADMIN).adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
    expect(getTeamLock(t.db(), 't_01')?.id).toBe(tournament.id)

    const locked = expect.stringContaining('Elenco travado')
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: false, error: locked })
    expect(t.as('u_01_1').removeMember('t_01', 'u_01_2')).toMatchObject({ ok: false, error: locked })
    expect(t.as('u_01_1').setMemberSlot('t_01', 'u_01_2', 'reserve')).toMatchObject({ ok: false, error: locked })
    expect(t.as('u_01_2').leaveTeam()).toMatchObject({ ok: false, error: locked })
    const jr = Object.values(t.db().joinRequests)[0]!
    expect(t.as('u_01_1').respondJoinRequest(jr.id, true)).toMatchObject({ ok: false, error: locked })
    expect(t.as(ADMIN).adminDisbandTeam('t_01')).toMatchObject({ ok: false, error: locked })

    // arquivar o campeonato libera o elenco
    expect(t.as(ADMIN).adminDeleteTournament(tournament.id, 'Campeonato de teste encerrado')).toMatchObject({ ok: true })
    expect(getTeamLock(t.db(), 't_01')).toBeUndefined()
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
  })
})

describe('estágios: gerar, avançar suíço → eliminação e finalizar', () => {
  it('leva 16 times do suíço ao campeão com colocações, pontos e ranking', () => {
    const { db, teamIds } = fixtureDb(16)
    const { tournament, stages } = addTournament(db, teamIds, [
      { format: 'swiss', name: 'Suíço', config: { bestOf: 1, advancePerGroup: 8 } },
      { format: 'single_elim', name: 'Playoffs', config: { bestOf: 1, finalBestOf: 1, thirdPlaceMatch: true } },
    ], { minTeams: 16, maxTeams: 16 })
    const [swiss, playoffs] = [stages[0]!.id, stages[1]!.id]
    const t = createTestStore(db)
    const admin = () => t.as(ADMIN)

    // primeiro estágio só com inscrições fechadas
    expect(admin().adminSetTournamentStatus(tournament.id, 'registration')).toMatchObject({ ok: true })
    expect(admin().adminGenerateStage(swiss)).toMatchObject({ ok: false, error: 'Feche as inscrições antes de gerar o primeiro estágio.' })
    expect(admin().adminSetTournamentStatus(tournament.id, 'registration_closed')).toMatchObject({ ok: true })
    expect(t.as('u_01_1').adminGenerateStage(swiss).ok).toBe(false)

    expect(admin().adminGenerateStage(swiss)).toMatchObject({ ok: true })
    expect(t.db().tournaments[tournament.id]?.status).toBe('ongoing')
    expect(t.db().stages[swiss]?.status).toBe('ongoing')
    expect(stageMatches(t.db(), swiss).filter((m) => m.round === 1)).toHaveLength(8)
    expect(admin().adminGenerateStage(swiss).ok).toBe(false)
    expect(admin().adminFinishTournament(tournament.id).ok).toBe(false)
    expect(admin().adminAdvanceStage(tournament.id).ok).toBe(false)

    // simula rodada a rodada (o suíço gera a próxima rodada sozinho)
    for (let guard = 0; t.db().stages[swiss]?.status !== 'finished'; guard++) {
      expect(guard).toBeLessThan(10)
      expect(admin().adminSimulateRound(swiss)).toMatchObject({ ok: true })
    }
    const swissMatches = stageMatches(t.db(), swiss)
    const pairs = swissMatches.map((m) => [m.teamAId, m.teamBId].sort().join('|'))
    expect(new Set(pairs).size).toBe(pairs.length)
    const advanced = t.db().stages[swiss]!.advancedIds
    expect(advanced).toHaveLength(8)
    for (const teamId of advanced) {
      expect(swissMatches.filter((m) => m.result?.winnerId === teamId)).toHaveLength(3)
    }

    // avança para os playoffs com os classificados
    expect(admin().adminAdvanceStage(tournament.id)).toMatchObject({ ok: true })
    expect(t.db().stages[playoffs]?.status).toBe('ongoing')
    expect([...t.db().stages[playoffs]!.participantIds].sort()).toEqual([...advanced].sort())
    expect(t.db().audit.at(-1)).toMatchObject({ action: 'stage.advance', targetId: playoffs })

    for (let guard = 0; playableRoundMatches(t.db(), playoffs).length > 0; guard++) {
      expect(guard).toBeLessThan(10)
      expect(admin().adminSimulateRound(playoffs)).toMatchObject({ ok: true })
    }
    expect(stageMatches(t.db(), playoffs).every((m) => isSettled(m))).toBe(true)

    expect(admin().adminFinishTournament(tournament.id)).toMatchObject({ ok: true })
    const finished = t.db().tournaments[tournament.id]!
    expect(finished.status).toBe('finished')
    const final = stageMatches(t.db(), playoffs).find((m) => !m.nextMatchId && m.side !== 'third_place') as Match
    expect(finished.championTeamId).toBe(final.result?.winnerId)

    const placements = finished.placements ?? []
    expect(placements).toHaveLength(16)
    const pointsOf = (placement: number) => placements.filter((p) => p.placement === placement).map((p) => p.points)
    expect(pointsOf(1)).toEqual([1000])
    expect(pointsOf(2)).toEqual([700])
    expect(pointsOf(3)).toEqual([450])
    expect(pointsOf(4)).toEqual([450])
    expect(placements.filter((p) => p.placement >= 5 && p.placement <= 8).every((p) => p.points === 250)).toBe(true)
    expect(placements.filter((p) => p.placement >= 9).every((p) => p.points === 100)).toBe(true)
    // eliminados no suíço ficam do 9º em diante
    for (const p of placements) expect(p.placement <= 8).toBe(advanced.includes(p.teamId))

    const ranking = getRanking(t.db(), 's_1')
    expect(ranking[0]).toMatchObject({ teamId: finished.championTeamId, points: 1000, titles: 1, position: 1 })
    expect(t.db().rankingSnapshots.length).toBeGreaterThan(0)
    expect(t.db().audit.at(-1)).toMatchObject({ action: 'tournament.finish', targetId: tournament.id })
    expect(admin().adminFinishTournament(tournament.id).ok).toBe(false)
    expect(admin().adminSaveTournament({ ...draftAt(t.now()), id: tournament.id, seasonId: 's_1' })).toMatchObject({
      ok: false,
      error: 'Campeonatos finalizados não podem ser editados.',
    })
  })
})
