import { describe, expect, it } from 'vitest'
import { needsAdminDecision } from '../bracket/progression'
import { stageMatches } from '../db'
import { addTournament, ctxAt, fixtureDb, mustGenerate, T0 } from '../testing/fixtures'
import { MINUTE } from '../time'
import type { Match } from '../types'
import { createEngineContext } from './context'
import { processDeadlines } from './deadlines'
import { applyMatchResult, finalizeMatch } from './matches'

function setup(format: 'single_elim' | 'round_robin' = 'single_elim', n = 4) {
  const { db, teamIds } = fixtureDb(n)
  const { tournament, stages } = addTournament(db, teamIds, [{ format, config: { bestOf: 1, finalBestOf: 1, groups: 1 } }])
  const ctx = ctxAt()
  mustGenerate(db, stages[0]!.id, ctx)
  const first = stageMatches(db, stages[0]!.id).find((m) => m.teamAId && m.teamBId) as Match
  const start = Date.parse(first.scheduledAt as string)
  return { db, teamIds, tournament, stage: stages[0]!, first, start }
}

describe('prazos (processDeadlines)', () => {
  it('abre o check-in 30 min antes e é idempotente', () => {
    const { db, first, start } = setup()
    expect(processDeadlines(db, ctxAt(start - 31 * MINUTE))).toBe(0)
    const ctx = ctxAt(start - 29 * MINUTE)
    expect(processDeadlines(db, ctx)).toBeGreaterThan(0)
    expect(db.matches[first.id]?.status).toBe('checkin')
    expect(db.matches[first.id]?.events.at(-1)?.type).toBe('checkin_opened')
    expect(processDeadlines(db, ctx)).toBe(0)
  })

  it('W.O. para quem fez check-in quando o prazo fecha', () => {
    const { db, first, start } = setup()
    processDeadlines(db, ctxAt(start - 20 * MINUTE))
    db.matches[first.id] = { ...db.matches[first.id]!, checkIn: { A: new Date(start - 15 * MINUTE).toISOString(), B: null } }
    processDeadlines(db, ctxAt(start - 4 * MINUTE))
    const m = db.matches[first.id]!
    expect(m.status).toBe('walkover')
    expect(m.result).toMatchObject({ winnerId: first.teamAId, source: 'walkover', scoreA: 1, scoreB: 0 })
    // W.O. não mexe no Elo
    expect(m.result?.eloDelta).toBeUndefined()
    expect(db.teams[first.teamAId!]?.elo).toBe(1400)
    // o vencedor já foi para a próxima partida
    expect(db.matches[m.nextMatchId!]?.teamAId ?? db.matches[m.nextMatchId!]?.teamBId).toBe(first.teamAId)
  })

  it('W.O. duplo em chave aguarda decisão do admin', () => {
    const { db, first, start } = setup()
    processDeadlines(db, ctxAt(start + MINUTE))
    const m = db.matches[first.id]!
    expect(m.status).toBe('walkover')
    expect(m.result?.winnerId).toBeNull()
    expect(needsAdminDecision(m)).toBe(true)
    // admin decide o vencedor
    const r = finalizeMatch(db, first.id, { scoreA: 1, scoreB: 0, winnerId: first.teamAId, source: 'admin', decidedBy: 'u_admin' }, ctxAt(start + 10 * MINUTE))
    expect(r.ok).toBe(true)
    expect(needsAdminDecision(db.matches[first.id]!)).toBe(false)
  })

  it('auto-confirma o placar sem resposta em 60 minutos', () => {
    const { db, first, start } = setup()
    const at = new Date(start + 50 * MINUTE).toISOString()
    db.matches[first.id] = {
      ...db.matches[first.id]!,
      status: 'awaiting_confirmation',
      checkIn: { A: at, B: at },
      reports: { A: { teamId: first.teamAId!, reportedBy: 'u_01_1', scoreA: 13, scoreB: 8, matchUrl: 'https://gamersclub.com.br/lobby/match/1', at } },
    }
    processDeadlines(db, ctxAt(start + 109 * MINUTE))
    expect(db.matches[first.id]?.status).toBe('awaiting_confirmation')
    expect(processDeadlines(db, ctxAt(start + 111 * MINUTE))).toBeGreaterThan(0)
    const m = db.matches[first.id]!
    expect(m.status).toBe('finished')
    expect(m.result).toMatchObject({ source: 'auto_confirm', scoreA: 13, scoreB: 8, winnerId: first.teamAId })
    expect(m.result?.decidedAt).toBe(new Date(start + 110 * MINUTE).toISOString())
  })
})

describe('resultados', () => {
  it('applyMatchResult é puro e atualiza Elo, vencedor e próxima partida', () => {
    const { db, first } = setup()
    const before = JSON.stringify(db)
    const next = applyMatchResult(db, first.id, { scoreA: 9, scoreB: 13, source: 'admin' }, { now: new Date(T0 + 2 * 86400000) })
    expect(JSON.stringify(db)).toBe(before)
    const m = next.matches[first.id]!
    expect(m.status).toBe('finished')
    expect(m.result?.winnerId).toBe(first.teamBId)
    expect(m.result?.eloDelta?.A).toBeLessThan(0)
    expect(next.teams[first.teamBId!]!.elo).toBe(db.teams[first.teamBId!]!.elo + m.result!.eloDelta!.B)
    const following = next.matches[m.nextMatchId!]!
    expect([following.teamAId, following.teamBId]).toContain(first.teamBId)
    expect(() => applyMatchResult(db, first.id, { scoreA: 1, scoreB: 1, source: 'admin' })).toThrow()
  })

  it('corrigir um resultado desfaz o Elo anterior e troca o time na próxima partida', () => {
    const { db, first } = setup()
    const ctx = createEngineContext({ now: new Date(T0 + 2 * 86400000), notify: false })
    const eloA = db.teams[first.teamAId!]!.elo
    const eloB = db.teams[first.teamBId!]!.elo
    expect(finalizeMatch(db, first.id, { scoreA: 13, scoreB: 4, source: 'agreement' }, ctx).ok).toBe(true)
    expect(finalizeMatch(db, first.id, { scoreA: 4, scoreB: 13, source: 'admin', decidedBy: 'u_admin' }, ctx).ok).toBe(true)
    const m = db.matches[first.id]!
    expect(m.result?.winnerId).toBe(first.teamBId)
    expect(db.teams[first.teamAId!]!.elo).toBe(eloA + m.result!.eloDelta!.A)
    expect(db.teams[first.teamBId!]!.elo).toBe(eloB + m.result!.eloDelta!.B)
    const following = db.matches[m.nextMatchId!]!
    expect([following.teamAId, following.teamBId]).toContain(first.teamBId)
    expect([following.teamAId, following.teamBId]).not.toContain(first.teamAId)
  })

  it('não aceita vencedor fora da partida nem placar incoerente', () => {
    const { db, first } = setup()
    const ctx = ctxAt()
    expect(finalizeMatch(db, first.id, { scoreA: 13, scoreB: 4, winnerId: 't_99', source: 'admin' }, ctx).ok).toBe(false)
    expect(finalizeMatch(db, first.id, { scoreA: 13, scoreB: 4, winnerId: first.teamBId, source: 'admin' }, ctx).ok).toBe(false)
  })
})
