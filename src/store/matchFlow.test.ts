import { describe, expect, it } from 'vitest'
import { needsAdminDecision } from '@/domain/bracket/progression'
import { addTournament, fixtureDb } from '@/domain/testing/fixtures'
import type { ID, Match } from '@/domain/types'
import { getDisputes, getNotifications, getPendingActions } from './queries'
import {
  captainOf,
  createTestStore,
  firstPlayable,
  GC_URL,
  minutes,
  playerOf,
  scheduledMs,
} from './testing/storeFixture'

/** Store com eliminação simples MD1 de 4 times gerada pelo admin; devolve a 1ª partida. */
function setup() {
  const { db, teamIds } = fixtureDb(4)
  const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
  const t = createTestStore(db)
  expect(t.as('u_admin').adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
  const m = firstPlayable(t.db(), stages[0]!.id)
  const capA = captainOf(t.db(), m.teamAId)
  const capB = captainOf(t.db(), m.teamBId)
  const start = scheduledMs(m)
  const match = (): Match => t.db().matches[m.id] as Match
  return { t, tournament, stageId: stages[0]!.id, m, capA, capB, start, match, teamIds }
}

/** Os dois times fazem check-in (a sala fica pronta). */
function bothCheckIn(s: ReturnType<typeof setup>) {
  s.t.setNow(s.start - minutes(20))
  expect(s.t.as(playerOf(s.t.db(), s.m.teamAId)).checkIn(s.m.id)).toMatchObject({ ok: true })
  expect(s.t.as(playerOf(s.t.db(), s.m.teamBId)).checkIn(s.m.id)).toMatchObject({ ok: true })
  s.t.setNow(s.start + minutes(40))
}

describe('fluxo da partida: check-in → sala pronta → placar → confirmação', () => {
  it('percorre o caminho feliz e atualiza Elo, chave e notificações', () => {
    const s = setup()
    const { t, m, capA, capB, start, match } = s
    expect(t.db().tournaments[s.tournament.id]?.status).toBe('ongoing')

    // antes da janela
    t.setNow(start - minutes(40))
    const early = t.as(capA).checkIn(m.id)
    expect(early.ok).toBe(false)
    expect(!early.ok && early.error).toMatch(/O check-in abre às/)

    // janela aberta: um jogador (não capitão) do time A faz check-in
    t.setNow(start - minutes(25))
    const playerA = playerOf(t.db(), m.teamAId)
    expect(t.as(playerA).checkIn(m.id)).toMatchObject({ ok: true })
    expect(match().status).toBe('checkin')
    expect(match().checkIn.A).toBe(new Date(start - minutes(25)).toISOString())
    expect(t.as(capA).checkIn(m.id)).toMatchObject({ ok: false, error: 'Seu time já fez check-in.' })

    // quem não está nos elencos não faz check-in
    const outsider = captainOf(t.db(), s.teamIds.find((id) => id !== m.teamAId && id !== m.teamBId))
    expect(t.as(outsider).checkIn(m.id)).toMatchObject({ ok: false })

    // pendência do time B: check-in
    expect(getPendingActions(t.db(), capB, t.now()).map((p) => p.kind)).toEqual(['checkin'])

    // time B faz check-in: sala pronta, com código e anfitrião
    expect(t.as(playerOf(t.db(), m.teamBId)).checkIn(m.id)).toMatchObject({ ok: true })
    expect(match().status).toBe('ready')
    expect(match().lobby.code).toBeTruthy()
    expect(getNotifications(t.db(), capA).some((n) => n.title === 'Sala pronta')).toBe(true)

    // anfitrião cola o link da sala; o outro time não pode
    const host = match().lobby.hostTeamId as ID
    const guest = host === m.teamAId ? m.teamBId : m.teamAId
    expect(t.as(captainOf(t.db(), guest)).setLobbyRoomUrl(m.id, GC_URL)).toMatchObject({ ok: false })
    expect(t.as(captainOf(t.db(), host)).setLobbyRoomUrl(m.id, GC_URL)).toMatchObject({ ok: true })
    expect(match().lobby.gcRoomUrl).toBe(GC_URL)

    // só capitães informam; placar e link são validados
    t.setNow(start + minutes(45))
    expect(t.as(playerA).reportScore(m.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })).toMatchObject({ ok: false })
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 13, matchUrl: GC_URL }).ok).toBe(false)
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 7, matchUrl: 'gamersclub' }).ok).toBe(false)
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })).toMatchObject({ ok: true })
    expect(match().status).toBe('awaiting_confirmation')
    expect(match().reports.A).toMatchObject({ scoreA: 13, scoreB: 7, reportedBy: capA })

    // quem informou não confirma o próprio placar
    expect(t.as(capA).confirmScore(m.id).ok).toBe(false)
    expect(getPendingActions(t.db(), capB, t.now()).map((p) => p.kind)).toEqual(['confirm'])
    expect(getNotifications(t.db(), capB).some((n) => n.title === 'Confirme o placar')).toBe(true)

    const eloA = t.db().teams[m.teamAId as ID]?.elo as number
    const eloB = t.db().teams[m.teamBId as ID]?.elo as number
    expect(t.as(capB).confirmScore(m.id)).toMatchObject({ ok: true })
    const done = match()
    expect(done.status).toBe('finished')
    expect(done.result).toMatchObject({ scoreA: 13, scoreB: 7, winnerId: m.teamAId, source: 'agreement', matchUrl: GC_URL })
    expect(done.result?.eloDelta?.A).toBeGreaterThan(0)
    expect(done.result?.eloDelta?.B).toBe(-(done.result?.eloDelta?.A ?? 0))
    expect(t.db().teams[m.teamAId as ID]?.elo).toBe(eloA + (done.result?.eloDelta?.A ?? 0))
    expect(t.db().teams[m.teamBId as ID]?.elo).toBe(eloB + (done.result?.eloDelta?.B ?? 0))

    // o vencedor foi para a próxima partida
    const next = t.db().matches[done.nextMatchId as ID] as Match
    expect([next.teamAId, next.teamBId]).toContain(m.teamAId)
    expect(getPendingActions(t.db(), capB, t.now())).toEqual([])
  })

  it('placares iguais dos dois capitães finalizam sem confirmação', () => {
    const s = setup()
    bothCheckIn(s)
    expect(s.t.as(s.capA).reportScore(s.m.id, { scoreA: 9, scoreB: 13, matchUrl: GC_URL })).toMatchObject({ ok: true })
    expect(s.t.as(s.capB).reportScore(s.m.id, { scoreA: 9, scoreB: 13, matchUrl: GC_URL })).toMatchObject({ ok: true })
    expect(s.match().status).toBe('finished')
    expect(s.match().result).toMatchObject({ winnerId: s.m.teamBId, source: 'agreement' })
  })

  it('não informa placar antes do check-in dos dois times', () => {
    const s = setup()
    s.t.setNow(s.start - minutes(20))
    const r = s.t.as(s.capA).reportScore(s.m.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })
    expect(r).toMatchObject({ ok: false, error: 'O placar só pode ser informado depois que os dois times fizerem check-in.' })
  })
})

describe('contestação → disputa → resolução do admin', () => {
  it('abre disputa com a contestação e o admin decide', () => {
    const s = setup()
    const { t, m, capA, capB, match } = s
    bothCheckIn(s)
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })).toMatchObject({ ok: true })

    const contest = (reason: string, scoreA = 7, scoreB = 13) =>
      t.as(capB).contestScore(m.id, { scoreA, scoreB, matchUrl: 'https://gamersclub.com.br/lobby/partida/111', reason })
    expect(contest('curto').ok).toBe(false)
    expect(contest('O placar está invertido, nós vencemos.', 13, 7)).toMatchObject({ ok: false })
    expect(t.as(capA).contestScore(m.id, { scoreA: 7, scoreB: 13, matchUrl: GC_URL, reason: 'Motivo qualquer longo' }).ok).toBe(false)
    expect(contest('O placar está invertido, nós vencemos.')).toMatchObject({ ok: true })

    expect(match().status).toBe('disputed')
    const disputeId = match().disputeId as ID
    const dispute = t.db().disputes[disputeId]
    expect(dispute).toMatchObject({ status: 'open', openedBy: capB, matchId: m.id })
    expect(dispute?.messages).toHaveLength(1)
    expect(getDisputes(t.db(), 'active').map((d) => d.id)).toEqual([disputeId])
    expect(getNotifications(t.db(), 'u_admin').some((n) => n.title === 'Nova disputa')).toBe(true)

    // partida travada enquanto em disputa
    expect(t.as(capA).confirmScore(m.id).ok).toBe(false)
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 2, matchUrl: GC_URL })).toMatchObject({
      ok: false,
      error: 'Esta partida está em disputa. Aguarde a decisão da organização.',
    })

    // conversa na disputa
    expect(t.as(capA).disputeMessage(disputeId, 'Segue a demo, vencemos por 13 a 7.')).toMatchObject({ ok: true })
    expect(t.as('u_admin').adminDisputeMessage(disputeId, 'Analisando as demos.', true)).toMatchObject({ ok: true })
    expect(t.db().disputes[disputeId]?.messages).toHaveLength(3)

    // só admin resolve, com vencedor coerente e justificativa
    expect(t.as(capA).adminResolveDispute(disputeId, { scoreA: 13, scoreB: 7, winnerId: m.teamAId, note: 'Decisão do capitão' })).toMatchObject({
      ok: false,
      error: 'Apenas administradores podem fazer isso.',
    })
    const admin = t.as('u_admin')
    expect(admin.adminResolveDispute(disputeId, { scoreA: 13, scoreB: 7, winnerId: m.teamBId, note: 'Conferido nas demos.' }).ok).toBe(false)
    expect(admin.adminResolveDispute(disputeId, { scoreA: 13, scoreB: 7, winnerId: m.teamAId, note: 'ok' }).ok).toBe(false)
    expect(admin.adminResolveDispute(disputeId, { scoreA: 13, scoreB: 7, winnerId: m.teamAId, note: 'Conferido nas demos da GC.' })).toMatchObject({ ok: true })

    expect(match().status).toBe('finished')
    expect(match().result).toMatchObject({ scoreA: 13, scoreB: 7, winnerId: m.teamAId, source: 'admin', decidedBy: 'u_admin', matchUrl: GC_URL })
    expect(t.db().disputes[disputeId]).toMatchObject({
      status: 'resolved',
      resolution: { scoreA: 13, scoreB: 7, winnerId: m.teamAId, resolvedBy: 'u_admin', note: 'Conferido nas demos da GC.' },
    })
    expect(getNotifications(t.db(), capB).some((n) => n.title === 'Disputa resolvida')).toBe(true)
    expect(t.db().audit.at(-1)).toMatchObject({ actorId: 'u_admin', action: 'dispute.resolve', targetId: disputeId })
    expect(admin.adminResolveDispute(disputeId, { scoreA: 13, scoreB: 7, winnerId: m.teamAId, note: 'De novo, por engano.' }).ok).toBe(false)
  })

  it('placares conflitantes abrem disputa automática do sistema', () => {
    const s = setup()
    bothCheckIn(s)
    expect(s.t.as(s.capA).reportScore(s.m.id, { scoreA: 13, scoreB: 7, matchUrl: GC_URL })).toMatchObject({ ok: true })
    expect(s.t.as(s.capB).reportScore(s.m.id, { scoreA: 7, scoreB: 13, matchUrl: GC_URL })).toMatchObject({ ok: true })
    const m = s.match()
    expect(m.status).toBe('disputed')
    const dispute = s.t.db().disputes[m.disputeId as ID]
    expect(dispute).toMatchObject({ openedBy: 'system', status: 'open', messages: [] })
    expect(dispute?.reason).toMatch(/placares diferentes/)
    expect(m.reports.A).toMatchObject({ scoreA: 13, scoreB: 7 })
    expect(m.reports.B).toMatchObject({ scoreA: 7, scoreB: 13 })
    expect(m.result).toBeUndefined()
  })
})

describe('prazos pelo store (processDeadlines)', () => {
  it('W.O. para o time que fez check-in quando o prazo fecha', () => {
    const s = setup()
    const { t, m, start, match } = s
    t.setNow(start - minutes(20))
    expect(t.as(playerOf(t.db(), m.teamAId)).checkIn(m.id)).toMatchObject({ ok: true })
    const eloA = t.db().teams[m.teamAId as ID]?.elo

    t.store.getState().processDeadlines(new Date(start - minutes(6)))
    expect(match().status).toBe('checkin')

    t.store.getState().processDeadlines(new Date(start - minutes(4)))
    const wo = match()
    expect(wo.status).toBe('walkover')
    expect(wo.result).toMatchObject({ winnerId: m.teamAId, source: 'walkover' })
    expect(wo.result?.eloDelta).toBeUndefined()
    expect(t.db().teams[m.teamAId as ID]?.elo).toBe(eloA)
    const next = t.db().matches[wo.nextMatchId as ID] as Match
    expect([next.teamAId, next.teamBId]).toContain(m.teamAId)
    // idempotente
    const before = t.db()
    t.store.getState().processDeadlines(new Date(start - minutes(4)))
    expect(t.db()).toBe(before)
  })

  it('W.O. duplo aguarda o admin, que aplica o W.O. a um dos times', () => {
    const s = setup()
    const { t, m, start, match } = s
    t.store.getState().processDeadlines(new Date(start))
    expect(match().status).toBe('walkover')
    expect(match().result?.winnerId).toBeNull()
    expect(needsAdminDecision(match())).toBe(true)
    expect(t.as(s.capA).adminApplyWalkover(m.id, m.teamBId).ok).toBe(false)
    expect(t.as('u_admin').adminApplyWalkover(m.id, m.teamBId as ID)).toMatchObject({ ok: true })
    expect(match().result).toMatchObject({ winnerId: m.teamBId })
    expect(needsAdminDecision(match())).toBe(false)
  })

  it('auto-confirma o placar sem resposta do adversário', () => {
    const s = setup()
    const { t, m, capA, match } = s
    bothCheckIn(s)
    const reportedAt = t.now()
    expect(t.as(capA).reportScore(m.id, { scoreA: 13, scoreB: 10, matchUrl: GC_URL })).toMatchObject({ ok: true })

    t.store.getState().processDeadlines(new Date(reportedAt + minutes(59)))
    expect(match().status).toBe('awaiting_confirmation')

    t.store.getState().processDeadlines(new Date(reportedAt + minutes(61)))
    expect(match().status).toBe('finished')
    expect(match().result).toMatchObject({ source: 'auto_confirm', winnerId: m.teamAId, scoreA: 13, scoreB: 10 })
  })

  it('o prazo vencido é aplicado antes de uma ação atrasada', () => {
    const s = setup()
    const { t, m, start, match } = s
    t.setNow(start + minutes(5))
    const r = t.as(playerOf(t.db(), m.teamAId)).checkIn(m.id)
    expect(r).toMatchObject({ ok: false, error: 'O check-in já foi encerrado.' })
    // a ação falhou: nada foi gravado (nem o W.O. calculado dentro da transação)
    expect(match().status).toBe('scheduled')
  })
})
