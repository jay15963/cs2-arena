import { describe, expect, it } from 'vitest'
import { ELO_INITIAL, ELO_K, ELO_SWEEP_MULTIPLIER, eloMultiplier, expectedScore, updateElo } from './elo'

describe('Elo', () => {
  it('constantes do contrato', () => {
    expect(ELO_INITIAL).toBe(1000)
    expect(ELO_K).toBe(32)
    expect(ELO_SWEEP_MULTIPLIER).toBe(1.1)
  })

  it('expectativa é simétrica e soma 1', () => {
    expect(expectedScore(1000, 1000)).toBe(0.5)
    expect(expectedScore(1200, 1000) + expectedScore(1000, 1200)).toBeCloseTo(1, 10)
    expect(expectedScore(1400, 1000)).toBeCloseTo(0.909, 3)
  })

  it('times iguais: vencedor ganha 16 e o perdedor perde 16 (soma zero)', () => {
    expect(updateElo(1000, 1000, 'A')).toMatchObject({ a: 1016, b: 984, deltaA: 16, deltaB: -16, multiplier: 1 })
    expect(updateElo(1000, 1000, 'B')).toMatchObject({ a: 984, b: 1016 })
  })

  it('zebra rende mais pontos que vitória do favorito', () => {
    const favorite = updateElo(1200, 1000, 'A')
    const upset = updateElo(1200, 1000, 'B')
    expect(favorite.deltaA).toBeGreaterThan(0)
    expect(upset.deltaB).toBeGreaterThan(favorite.deltaA)
    expect(favorite.deltaA + favorite.deltaB).toBe(0)
    expect(upset.a + upset.b).toBe(2200)
  })

  it('MD3 2–0 multiplica por 1.1; 2–1 e MD1 não', () => {
    expect(eloMultiplier({ winner: 'A', bestOf: 3, scoreA: 2, scoreB: 0 })).toBe(1.1)
    expect(eloMultiplier({ winner: 'B', bestOf: 3, scoreA: 0, scoreB: 2 })).toBe(1.1)
    expect(eloMultiplier({ winner: 'A', bestOf: 3, scoreA: 2, scoreB: 1 })).toBe(1)
    expect(eloMultiplier({ winner: 'A', bestOf: 1, scoreA: 13, scoreB: 0 })).toBe(1)
    expect(eloMultiplier({ winner: 'A', bestOf: 5, scoreA: 3, scoreB: 0 })).toBe(1.1)
    expect(updateElo(1000, 1000, { winner: 'A', bestOf: 3, scoreA: 2, scoreB: 0 }).deltaA).toBe(18)
    expect(updateElo(1000, 1000, { winner: 'A', bestOf: 3, scoreA: 2, scoreB: 1 }).deltaA).toBe(16)
  })
})
