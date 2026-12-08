import { describe, expect, it } from 'vitest'
import { createEmptyDb, DB_VERSION } from '@/domain/db'
import { createTournamentDraft } from '@/domain/draft'
import type { Result } from '@/domain/result'
import { addTournament, fixtureDb } from '@/domain/testing/fixtures'
import { MINUTE } from '@/domain/time'
import type { Database } from '@/domain/types'
import { getUnreadCount } from './queries'
import { addFreeAgent, captainOf, createTestStore, firstPlayable, playerOf, scheduledMs } from './testing/storeFixture'
import { createMemoryStorage, isDatabaseShape, PERSIST_VERSION, STORAGE_KEY, type AppState } from './useApp'

type AdminActionName = Extract<keyof AppState, `admin${string}`>

/** Banco com um campeonato gerado (partidas existentes) para exercitar todas as ações de admin. */
function adminScenario() {
  const { db, teamIds } = fixtureDb(4)
  const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
  const t = createTestStore(db)
  expect(t.as('u_admin').adminGenerateStage(stages[0]!.id)).toMatchObject({ ok: true })
  const match = firstPlayable(t.db(), stages[0]!.id)
  const regId = Object.values(t.db().registrations)[0]!.id
  return { t, tournament, stageId: stages[0]!.id, match, regId, teamIds }
}

describe('permissões', () => {
  it('nenhuma ação admin* roda para quem não é administrador', () => {
    const { t, tournament, stageId, match, regId, teamIds } = adminScenario()
    const draft = { ...createTournamentDraft({ now: new Date(t.now()), seasonId: 's_1' }), name: 'Copa Proibida' }
    const result = { scoreA: 13, scoreB: 5, winnerId: match.teamAId, note: 'Resultado manual' }
    // Record exaustivo: se uma nova ação admin* surgir no store, o TypeScript exige incluí-la aqui.
    const calls: Record<AdminActionName, (s: AppState) => Result<unknown>> = {
      adminSaveTournament: (s) => s.adminSaveTournament(draft),
      adminSetTournamentStatus: (s) => s.adminSetTournamentStatus(tournament.id, 'cancelled'),
      adminDeleteTournament: (s) => s.adminDeleteTournament(tournament.id, 'Motivo do arquivamento'),
      adminRestoreTournament: (s) => s.adminRestoreTournament(tournament.id),
      adminDuplicateTournament: (s) => s.adminDuplicateTournament(tournament.id),
      adminSetRegistrationStatus: (s) => s.adminSetRegistrationStatus(regId, 'rejected'),
      adminSetSeeds: (s) => s.adminSetSeeds(tournament.id, teamIds),
      adminGenerateStage: (s) => s.adminGenerateStage(stageId),
      adminAdvanceStage: (s) => s.adminAdvanceStage(tournament.id),
      adminFinishTournament: (s) => s.adminFinishTournament(tournament.id),
      adminSimulateMatch: (s) => s.adminSimulateMatch(match.id),
      adminSimulateRound: (s) => s.adminSimulateRound(stageId),
      adminSetMatchResult: (s) => s.adminSetMatchResult(match.id, result),
      adminApplyWalkover: (s) => s.adminApplyWalkover(match.id, match.teamAId),
      adminRescheduleMatch: (s) => s.adminRescheduleMatch(match.id, new Date(t.now() + 3 * 86_400_000).toISOString()),
      adminResolveDispute: (s) => s.adminResolveDispute('d_inexistente', result),
      adminDisputeMessage: (s) => s.adminDisputeMessage('d_inexistente', 'Mensagem', true),
      adminSetUserRole: (s) => s.adminSetUserRole('u_01_1', 'admin'),
      adminBanUser: (s) => s.adminBanUser('u_02_1', true),
      adminBanTeam: (s) => s.adminBanTeam('t_02', true),
      adminUpdateTeam: (s) => s.adminUpdateTeam('t_02', { elo: 2000 }),
      adminDisbandTeam: (s) => s.adminDisbandTeam('t_02'),
    }
    const before = t.db()
    const auditSize = before.audit.length
    for (const [name, call] of Object.entries(calls)) {
      const asPlayer = call(t.as(captainOf(t.db(), 't_01')))
      expect(asPlayer, name).toEqual({ ok: false, error: 'Apenas administradores podem fazer isso.' })
      const loggedOut = call(t.as(null))
      expect(loggedOut, name).toEqual({ ok: false, error: 'Entre na sua conta para continuar.' })
    }
    // nada foi gravado
    expect(t.db()).toBe(before)
    expect(t.db().audit).toHaveLength(auditSize)

    // um admin consegue (exemplo: simular a partida)
    expect(calls.adminSimulateMatch(t.as('u_admin'))).toMatchObject({ ok: true })
    expect(t.db().audit.at(-1)).toMatchObject({ actorId: 'u_admin', action: 'match.simulate', targetId: match.id })
  })

  it('promoção, rebaixamento e suspensão de contas', () => {
    const { t, match } = adminScenario()
    const admin = () => t.as('u_admin')
    expect(admin().adminSetUserRole('u_admin', 'player')).toMatchObject({ ok: false, error: 'É preciso manter pelo menos um administrador.' })
    expect(admin().adminBanUser('u_admin', true)).toMatchObject({ ok: false, error: 'Você não pode suspender a própria conta.' })

    expect(admin().adminSetUserRole('u_01_1', 'admin')).toMatchObject({ ok: true })
    expect(t.as('u_01_1').adminBanTeam('t_04', true)).toMatchObject({ ok: true })
    expect(t.as('u_01_1').adminSetUserRole('u_01_1', 'player')).toMatchObject({ ok: true })
    expect(t.as('u_01_1').adminBanTeam('t_04', false).ok).toBe(false)

    // conta suspensa não age
    const player = playerOf(t.db(), match.teamAId)
    expect(admin().adminBanUser(player, true)).toMatchObject({ ok: true })
    t.setNow(scheduledMs(match) - 20 * MINUTE)
    expect(t.as(player).checkIn(match.id)).toEqual({ ok: false, error: 'Sua conta está suspensa. Fale com o suporte.' })
    expect(admin().adminBanUser(player, false)).toMatchObject({ ok: true })
    expect(t.as(player).checkIn(match.id)).toMatchObject({ ok: true })
  })

  it('login ignora usuários inexistentes', () => {
    const { t } = adminScenario()
    t.as('u_01_1')
    t.store.getState().login('u_nao_existe')
    expect(t.store.getState().session.userId).toBe('u_01_1')
    t.store.getState().logout()
    expect(t.store.getState().session.userId).toBeNull()
  })
})

describe('transações', () => {
  it('ações só trocam as coleções que mudaram', () => {
    const { t, match } = adminScenario()
    t.setNow(scheduledMs(match) - 20 * MINUTE)
    const before = t.db()
    expect(t.as(playerOf(t.db(), match.teamAId)).checkIn(match.id)).toMatchObject({ ok: true })
    const after = t.db()
    expect(after).not.toBe(before)
    expect(after.matches).not.toBe(before.matches)
    expect(after.teams).toBe(before.teams)
    expect(after.users).toBe(before.users)
    expect(after.tournaments).toBe(before.tournaments)
    // entidades não alteradas mantêm a referência
    const other = Object.values(before.matches).find((m) => m.id !== match.id)!
    expect(after.matches[other.id]).toBe(other)
  })

  it('processDeadlines sem mudanças mantém o mesmo banco', () => {
    const { t, match } = adminScenario()
    const before = t.db()
    t.store.getState().processDeadlines(new Date(scheduledMs(match) - 60 * MINUTE))
    expect(t.db()).toBe(before)
  })

  it('notificações: marcar como lidas', () => {
    const { db } = fixtureDb(2)
    addFreeAgent(db, 'u_fa')
    const t = createTestStore(db)
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
    expect(t.as('u_02_1').inviteToTeam('t_02', 'u_fa')).toMatchObject({ ok: true })
    expect(getUnreadCount(t.db(), 'u_fa')).toBe(2)
    const first = Object.values(t.db().notifications).find((n) => n.userId === 'u_fa')!
    t.as('u_fa').markNotificationRead(first.id)
    expect(getUnreadCount(t.db(), 'u_fa')).toBe(1)
    t.as('u_fa').markAllNotificationsRead()
    expect(getUnreadCount(t.db(), 'u_fa')).toBe(0)
  })

  it('toasts: no máximo 5 e dispensáveis', () => {
    const { t } = adminScenario()
    for (let i = 1; i <= 7; i++) t.store.getState().toast({ kind: 'info', title: `Aviso ${i}` })
    const toasts = t.store.getState().toasts
    expect(toasts.map((x) => x.title)).toEqual(['Aviso 3', 'Aviso 4', 'Aviso 5', 'Aviso 6', 'Aviso 7'])
    t.store.getState().dismissToast(toasts[0]!.id)
    expect(t.store.getState().toasts).toHaveLength(4)
  })
})

describe('persistência', () => {
  const marker = (db: Database) => Object.keys(db.users).length

  it('grava banco e sessão (sem toasts) e reidrata em outro store', () => {
    const { db } = fixtureDb(2)
    addFreeAgent(db, 'u_fa')
    const storage = createMemoryStorage()
    const first = createTestStore(db, { storage })
    expect(first.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
    first.store.getState().toast({ kind: 'success', title: 'Convite enviado' })

    const raw = JSON.parse(storage.dump()['cs2arena-test'] as string) as { state: Record<string, unknown>; version: number }
    expect(raw.version).toBe(PERSIST_VERSION)
    expect(Object.keys(raw.state).sort()).toEqual(['db', 'session'])
    expect(raw.state.session).toEqual({ userId: 'u_01_1' })

    // outro store com o mesmo storage ignora o banco inicial e usa o salvo
    const second = createTestStore(fixtureDb(6).db, { storage })
    expect(marker(second.db())).toBe(marker(first.db()))
    expect(Object.keys(second.db().invites)).toHaveLength(1)
    expect(second.store.getState().session.userId).toBe('u_01_1')
    expect(second.store.getState().toasts).toEqual([])
  })

  it('versão diferente recria os dados a partir do banco inicial', () => {
    const storage = createMemoryStorage({
      'cs2arena-test': JSON.stringify({ state: { db: fixtureDb(6).db, session: { userId: 'u_06_1' } }, version: PERSIST_VERSION + 1 }),
    })
    const t = createTestStore(fixtureDb(2).db, { storage })
    expect(marker(t.db())).toBe(marker(fixtureDb(2).db))
    expect(t.store.getState().session.userId).toBeNull()
    expect((JSON.parse(storage.dump()['cs2arena-test'] as string) as { version: number }).version).toBe(PERSIST_VERSION)
  })

  it('dados corrompidos caem para o banco inicial', () => {
    const storage = createMemoryStorage({ 'cs2arena-test': '{isto não é json' })
    const t = createTestStore(fixtureDb(2).db, { storage })
    expect(marker(t.db())).toBe(marker(fixtureDb(2).db))
  })

  it('a chave padrão é cs2arena-db-v1', () => {
    expect(STORAGE_KEY).toBe('cs2arena-db-v1')
    expect(PERSIST_VERSION).toBe(DB_VERSION)
  })

  it('exportDb/importDb com validação e resetDemo', () => {
    const { db } = fixtureDb(2)
    addFreeAgent(db, 'u_fa')
    const t = createTestStore(db)
    const state = () => t.as('u_01_1')
    expect(state().importDb('{nada')).toEqual({ ok: false, error: 'Arquivo inválido: o conteúdo não é um JSON.' })
    expect(state().importDb('{"users": {}}')).toEqual({ ok: false, error: 'Arquivo inválido: não parece um backup do CS2 Arena.' })
    expect(state().importDb(JSON.stringify({ ...createEmptyDb(), version: 99 }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('outra versão'),
    })

    const exported = state().exportDb()
    expect(isDatabaseShape(JSON.parse(exported))).toBe(true)
    expect(state().inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
    expect(Object.keys(t.db().invites)).toHaveLength(1)
    expect(state().importDb(exported)).toMatchObject({ ok: true })
    expect(Object.keys(t.db().invites)).toHaveLength(0)
    expect(t.store.getState().session.userId).toBe('u_01_1')

    // importar um banco sem o usuário logado encerra a sessão
    expect(state().importDb(JSON.stringify(createEmptyDb()))).toMatchObject({ ok: true })
    expect(t.store.getState().session.userId).toBeNull()

    // resetDemo volta ao banco inicial e mantém a sessão se o usuário existir
    t.store.getState().resetDemo()
    expect(marker(t.db())).toBe(marker(db))
    t.as('u_01_1')
    expect(state().inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: true })
    t.store.getState().resetDemo()
    expect(Object.keys(t.db().invites)).toHaveLength(0)
    expect(t.store.getState().session.userId).toBe('u_01_1')
  })
})
