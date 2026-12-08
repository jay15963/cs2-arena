import { describe, expect, it } from 'vitest'
import { stageMatches } from '../db'
import { addTournament, ctxAt, fixtureDb, higherElo, mustGenerate, playStage } from '../testing/fixtures'
import { finalizeMatch } from '../engine/matches'
import { resolveAdvancement } from './advancement'
import { gslGroupPositions } from './gsl'
import { circleRounds, roundRobinRoundCount } from './roundRobin'
import { computeStandings } from './standings'

const pairKey = (a: string | null, b: string | null) => [a, b].sort().join('|')

describe('round robin (grupos)', () => {
  it('método do círculo: todos se enfrentam uma vez por rodada', () => {
    const rounds = circleRounds(['a', 'b', 'c', 'd'])
    expect(rounds).toHaveLength(3)
    const seen = new Set(rounds.flat().map(([x, y]) => pairKey(x, y)))
    expect(seen.size).toBe(6)
    expect(roundRobinRoundCount(4)).toBe(3)
    expect(roundRobinRoundCount(5)).toBe(5)
    expect(roundRobinRoundCount(4, true)).toBe(6)
  })

  it.each([
    [4, 1],
    [5, 1],
    [6, 2],
    [8, 2],
    [12, 4],
    [16, 4],
  ])('%i times em %i grupo(s): turno único completo, sem repetir confronto', (n, groups) => {
    const { db, teamIds } = fixtureDb(n)
    const { stages } = addTournament(db, teamIds, [{ format: 'round_robin', config: { groups, advancePerGroup: 2 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const stage = db.stages[stages[0]!.id]!
    expect(stage.groups).toHaveLength(groups)
    expect(stage.groups.flatMap((g) => g.teamIds).sort()).toEqual([...teamIds].sort())
    const matches = stageMatches(db, stage.id)
    const expected = stage.groups.reduce((sum, g) => sum + (g.teamIds.length * (g.teamIds.length - 1)) / 2, 0)
    expect(matches.filter((m) => m.teamAId && m.teamBId)).toHaveLength(expected)
    const keys = matches.map((m) => `${m.groupId}:${pairKey(m.teamAId, m.teamBId)}`)
    expect(new Set(keys).size).toBe(keys.length)
    // ninguém joga duas vezes na mesma rodada
    for (const g of stage.groups) {
      const byRound = new Map<number, string[]>()
      for (const m of matches.filter((x) => x.groupId === g.id)) {
        const list = byRound.get(m.round) ?? []
        list.push(m.teamAId as string, m.teamBId as string)
        byRound.set(m.round, list)
      }
      for (const list of byRound.values()) expect(new Set(list).size).toBe(list.length)
    }
    playStage(db, stage.id, ctx, higherElo)
    expect(db.stages[stage.id]?.status).toBe('finished')
    const advanced = db.stages[stage.id]!.advancedIds
    expect(advanced).toHaveLength(groups * 2)
    // seeds 1..groups (líderes) passam como 1º colocado e abrem a lista de classificados
    expect(advanced.slice(0, groups).sort()).toEqual(teamIds.slice(0, groups).sort())
  })

  it('ida e volta: cada confronto acontece duas vezes', () => {
    const { db, teamIds } = fixtureDb(4)
    const { stages } = addTournament(db, teamIds, [{ format: 'round_robin', config: { groups: 1, doubleRoundRobin: true } }])
    mustGenerate(db, stages[0]!.id, ctxAt())
    const matches = stageMatches(db, stages[0]!.id)
    expect(matches).toHaveLength(12)
    const counts = new Map<string, number>()
    for (const m of matches) counts.set(pairKey(m.teamAId, m.teamBId), (counts.get(pairKey(m.teamAId, m.teamBId)) ?? 0) + 1)
    expect([...counts.values()].every((c) => c === 2)).toBe(true)
  })
})

describe('classificação com empates', () => {
  it('3 pontos por vitória; empate de pontos desfeito pelo confronto direto e depois saldo', () => {
    const { db, teamIds } = fixtureDb(4)
    const { stages } = addTournament(db, teamIds, [{ format: 'round_robin', config: { groups: 1, bestOf: 1, advancePerGroup: 2 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const stage = db.stages[stages[0]!.id]!
    const results: Record<string, [string, number, number]> = {
      // vencedor, rounds do vencedor, rounds do perdedor
      [pairKey('t_01', 't_02')]: ['t_02', 13, 11],
      [pairKey('t_01', 't_03')]: ['t_01', 13, 2],
      [pairKey('t_01', 't_04')]: ['t_01', 13, 3],
      [pairKey('t_02', 't_03')]: ['t_03', 13, 10],
      [pairKey('t_02', 't_04')]: ['t_02', 13, 9],
      [pairKey('t_03', 't_04')]: ['t_04', 16, 14],
    }
    for (const m of stageMatches(db, stage.id)) {
      const [winner, w, l] = results[pairKey(m.teamAId, m.teamBId)]!
      const aWins = m.teamAId === winner
      const r = finalizeMatch(db, m.id, { scoreA: aWins ? w : l, scoreB: aWins ? l : w, source: 'agreement' }, ctx)
      expect(r.ok).toBe(true)
    }
    const rows = computeStandings(db.stages[stage.id]!, stageMatches(db, stage.id))
    // t_01 e t_02 com 2 vitórias: t_02 venceu o confronto direto
    expect(rows.map((r) => r.teamId)).toEqual(['t_02', 't_01', 't_04', 't_03'])
    expect(rows[0]).toMatchObject({ wins: 2, losses: 1, points: 6, position: 1, played: 3 })
    expect(rows[1]).toMatchObject({ wins: 2, points: 6, position: 2, scoreFor: 37, scoreAgainst: 18, diff: 19 })
    // t_03 e t_04 com 1 vitória: t_04 venceu o confronto direto
    expect(rows[2]).toMatchObject({ teamId: 't_04', wins: 1, points: 3 })
    expect(rows[3]).toMatchObject({ teamId: 't_03', wins: 1, points: 3 })
    expect(rows.slice(0, 2).every((r) => r.status === 'advanced')).toBe(true)
    expect(rows.slice(2).every((r) => r.status === 'eliminated')).toBe(true)
  })
})

describe('suíço', () => {
  const randomPicker = (seed: number) => {
    let s = seed
    return () => {
      s = (s * 1103515245 + 12345) % 2147483648
      return (s % 2 === 0 ? 'A' : 'B') as 'A' | 'B'
    }
  }

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('16 times → 8 classificados sem revanche (sorteio %i)', (seed) => {
    const { db, teamIds } = fixtureDb(16)
    const { stages } = addTournament(db, teamIds, [{ format: 'swiss', config: { advancePerGroup: 8, swissWins: 3, swissLosses: 3 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const r1 = stageMatches(db, stages[0]!.id)
    // rodada 1: metade de cima x metade de baixo
    expect(r1.map((m) => [m.teamAId, m.teamBId])[0]).toEqual(['t_01', 't_09'])
    const pick = randomPicker(seed)
    playStage(db, stages[0]!.id, ctx, () => pick())
    const stage = db.stages[stages[0]!.id]!
    expect(stage.status).toBe('finished')
    const matches = stageMatches(db, stage.id)
    const pairs = matches.filter((m) => m.teamAId && m.teamBId).map((m) => pairKey(m.teamAId, m.teamBId))
    expect(new Set(pairs).size).toBe(pairs.length)
    expect(Math.max(...matches.map((m) => m.round))).toBeLessThanOrEqual(5)
    const rows = computeStandings(stage, matches)
    expect(rows.filter((r) => r.status === 'advanced')).toHaveLength(8)
    expect(rows.filter((r) => r.status === 'eliminated')).toHaveLength(8)
    expect(stage.advancedIds).toHaveLength(8)
    expect(resolveAdvancement(stage, matches)).toEqual(stage.advancedIds)
    // classificados em ordem: 3-0 antes de 3-1 e 3-2
    const records = stage.advancedIds.map((id) => rows.find((r) => r.teamId === id)!.losses)
    expect([...records].sort((a, b) => a - b)).toEqual(records)
    // as rodadas só pareiam times com o mesmo recorde quando possível (rodada 2: 1-0 x 1-0)
    const r2 = matches.filter((m) => m.round === 2)
    expect(r2.every((m) => m.swissRecord === '1-0' || m.swissRecord === '0-1')).toBe(true)
  })
})

describe('GSL', () => {
  it.each([4, 8, 16])('%i times: abertura, vencedores, eliminação e decisiva', (n) => {
    const { db, teamIds } = fixtureDb(n)
    const { stages } = addTournament(db, teamIds, [{ format: 'gsl', config: { groups: n / 4, advancePerGroup: 2 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const stage = db.stages[stages[0]!.id]!
    expect(stage.groups).toHaveLength(n / 4)
    const first = stageMatches(db, stage.id).filter((m) => m.groupId === stage.groups[0]!.id && m.round === 1)
    const g = stage.groups[0]!.teamIds
    // abertura: 1º x 4º e 2º x 3º do grupo
    expect(first.map((m) => [m.teamAId, m.teamBId])).toEqual([
      [g[0], g[3]],
      [g[1], g[2]],
    ])
    playStage(db, stage.id, ctx, higherElo)
    const done = db.stages[stage.id]!
    expect(done.status).toBe('finished')
    expect(stageMatches(db, stage.id)).toHaveLength(5 * (n / 4))
    for (const group of done.groups) {
      const positions = gslGroupPositions(stageMatches(db, stage.id).filter((m) => m.groupId === group.id))
      expect([...positions.values()].sort()).toEqual([1, 2, 3, 4])
      expect(positions.get(group.teamIds[0]!)).toBe(1)
      const rows = computeStandings(done, stageMatches(db, stage.id), group.id)
      expect(rows.map((r) => r.position)).toEqual([1, 2, 3, 4])
      expect(rows[0]?.teamId).toBe(group.teamIds[0])
    }
    expect(done.advancedIds).toHaveLength((n / 4) * 2)
  })
})
