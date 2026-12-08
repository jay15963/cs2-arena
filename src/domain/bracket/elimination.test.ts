import { describe, expect, it } from 'vitest'
import { stageMatches } from '../db'
import { addTournament, ctxAt, fixtureDb, higherElo, lowerId, mustGenerate, playStage } from '../testing/fixtures'
import type { Match } from '../types'
import { computePlacements } from './placements'
import { isSettled } from './progression'
import { generateSingleElim } from './singleElim'
import { generateDoubleElim } from './doubleElim'

const SIZES = [4, 5, 6, 8, 12, 16]

function champion(matches: Match[]): string | null {
  const final =
    matches.find((m) => m.side === 'grand_final' && m.round === 2 && m.status === 'finished') ??
    matches.find((m) => m.side === 'grand_final' && m.round === 1) ??
    matches.filter((m) => m.side === 'upper' && !m.nextMatchId)[0]
  return final?.result?.winnerId ?? null
}

describe('eliminação simples', () => {
  it.each(SIZES)('%i times: byes para os melhores seeds e campeão no fim', (n) => {
    const { db, teamIds } = fixtureDb(n)
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 3, finalBestOf: 5 } }])
    const stage = stages[0]!
    const ctx = ctxAt()
    mustGenerate(db, stage.id, ctx)

    const size = 2 ** Math.ceil(Math.log2(n))
    const all = stageMatches(db, stage.id)
    expect(all).toHaveLength(size - 1)
    const byes = all.filter((m) => m.result?.source === 'bye')
    expect(byes).toHaveLength(size - n)
    // byes vão para os melhores seeds (maior Elo = t_01, t_02...)
    expect(byes.map((m) => m.result?.winnerId).sort()).toEqual(teamIds.slice(0, size - n).sort())

    const played = playStage(db, stage.id, ctx, higherElo)
    expect(played).toBe(n - 1)
    const done = stageMatches(db, stage.id)
    expect(done.every(isSettled)).toBe(true)
    expect(db.stages[stage.id]?.status).toBe('finished')
    // o favorito (seed 1) vence tudo
    expect(champion(done)).toBe('t_01')
    const final = done.find((m) => !m.nextMatchId)!
    expect(final.bestOf).toBe(5)
    expect(final.label).toBe('Final')
  })

  it('disputa de 3º lugar recebe os perdedores das semifinais', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages, tournament } = addTournament(db, teamIds, [{ format: 'single_elim', config: { thirdPlaceMatch: true } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    playStage(db, stages[0]!.id, ctx, higherElo)
    const all = stageMatches(db, stages[0]!.id)
    const third = all.find((m) => m.side === 'third_place')!
    expect([third.teamAId, third.teamBId].sort()).toEqual(['t_03', 't_04'])
    const placements = computePlacements(tournament, [db.stages[stages[0]!.id]!], all)
    const byTeam = Object.fromEntries(placements.map((p) => [p.teamId, p.placement]))
    expect(byTeam).toMatchObject({ t_01: 1, t_02: 2, t_03: 3, t_04: 4, t_05: 5, t_08: 5 })
    expect(placements.find((p) => p.teamId === 't_01')?.points).toBe(1000)
    expect(placements.find((p) => p.teamId === 't_06')).toMatchObject({ placement: 5, placementTo: 8, points: 250 })
  })

  it('chave pura (sem banco): ligações e rótulos', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim' }])
    const matches = generateSingleElim(stages[0]!, teamIds, { startsAt: '2026-03-02T22:00:00.000Z' })
    const r1 = matches.filter((m) => m.round === 1)
    expect(r1.map((m) => [m.teamAId, m.teamBId])).toEqual([
      ['t_01', 't_08'],
      ['t_04', 't_05'],
      ['t_02', 't_07'],
      ['t_03', 't_06'],
    ])
    expect(r1.every((m) => m.nextMatchId && m.status === 'scheduled')).toBe(true)
    expect(matches.filter((m) => m.round === 2).every((m) => m.status === 'pending')).toBe(true)
    expect(r1[0]!.label).toBe('Quartas de final')
    expect(r1[0]!.lobby.code).toMatch(/^ARENA-[A-Z0-9]{4}$/)
  })
})

describe('dupla eliminação', () => {
  it.each(SIZES)('%i times: chave superior, inferior e grande final até o campeão', (n) => {
    const { db, teamIds } = fixtureDb(n)
    const { stages, tournament } = addTournament(db, teamIds, [
      { format: 'double_elim', config: { bestOf: 3, finalBestOf: 5, grandFinalReset: true } },
    ])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    playStage(db, stages[0]!.id, ctx, higherElo)
    const all = stageMatches(db, stages[0]!.id)
    expect(all.every(isSettled)).toBe(true)
    expect(db.stages[stages[0]!.id]?.status).toBe('finished')
    const gf = all.find((m) => m.side === 'grand_final' && m.round === 1)!
    expect(gf.result?.winnerId).toBe('t_01')
    // o time da chave superior venceu: o reset é cancelado
    const reset = all.find((m) => m.side === 'grand_final' && m.round === 2)!
    expect(reset.status).toBe('cancelled')
    // cada time perde no máximo duas vezes; todos menos o campeão perdem ao menos uma
    const losses = new Map<string, number>()
    for (const m of all) {
      if (!m.result || m.result.source === 'bye' || !m.teamAId || !m.teamBId) continue
      const loser = m.result.winnerId === m.teamAId ? m.teamBId : m.teamAId
      losses.set(loser, (losses.get(loser) ?? 0) + 1)
    }
    for (const id of teamIds) {
      if (id === 't_01') expect(losses.get(id) ?? 0).toBe(0)
      else expect(losses.get(id) ?? 0).toBeGreaterThanOrEqual(1)
      expect(losses.get(id) ?? 0).toBeLessThanOrEqual(2)
    }
    const placements = computePlacements(tournament, [db.stages[stages[0]!.id]!], all)
    expect(placements).toHaveLength(n)
    expect(placements.find((p) => p.placement === 1)?.teamId).toBe('t_01')
    expect(placements.filter((p) => p.placement === 2)).toHaveLength(1)
  })

  it('grande final com reset quando o time da chave inferior vence', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages } = addTournament(db, teamIds, [{ format: 'double_elim', config: { grandFinalReset: true } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    // t_02 perde cedo na chave superior para t_01 e volta pela inferior; na GF, vence t_01 duas vezes
    playStage(db, stages[0]!.id, ctx, (m) => {
      const ids = [m.teamAId, m.teamBId]
      if (m.side === 'grand_final') return m.teamAId === 't_02' ? 'A' : 'B'
      if (ids.includes('t_01')) return m.teamAId === 't_01' ? 'A' : 'B'
      return lowerId(m, db)
    })
    const all = stageMatches(db, stages[0]!.id)
    const gf = all.find((m) => m.side === 'grand_final' && m.round === 1)!
    const reset = all.find((m) => m.side === 'grand_final' && m.round === 2)!
    expect(gf.teamAId).toBe('t_01')
    expect(gf.teamBId).toBe('t_02')
    expect(gf.result?.winnerId).toBe('t_02')
    expect(reset.status).toBe('finished')
    expect(reset.result?.winnerId).toBe('t_02')
    expect(db.stages[stages[0]!.id]?.status).toBe('finished')
  })

  it('gerador puro: perdedores da chave superior caem na inferior', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages } = addTournament(db, teamIds, [{ format: 'double_elim' }])
    const matches = generateDoubleElim(stages[0]!, teamIds)
    const upper1 = matches.filter((m) => m.side === 'upper' && m.round === 1)
    expect(upper1).toHaveLength(4)
    expect(upper1.every((m) => m.loserNextMatchId)).toBe(true)
    expect(matches.filter((m) => m.side === 'lower')).toHaveLength(6)
    expect(matches.filter((m) => m.side === 'grand_final')).toHaveLength(2)
  })
})
