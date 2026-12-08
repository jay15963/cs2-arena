import { describe, expect, it } from 'vitest'
import { crossGroupSeeding, groupLetter, groupName, isPowerOfTwo, nextPowerOfTwo, seedOrder, snakeDistribute } from './seeding'

describe('seedOrder', () => {
  it('ordem padrão da chave', () => {
    expect(seedOrder(2)).toEqual([1, 2])
    expect(seedOrder(4)).toEqual([1, 4, 2, 3])
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6])
    expect(seedOrder(16).slice(0, 4)).toEqual([1, 16, 8, 9])
  })

  it('cada confronto da 1ª rodada soma tamanho + 1 e todos os seeds aparecem uma vez', () => {
    for (const n of [4, 5, 6, 8, 12, 16, 32]) {
      const order = seedOrder(n)
      const size = nextPowerOfTwo(n)
      expect(order).toHaveLength(size)
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: size }, (_, i) => i + 1))
      for (let i = 0; i < order.length; i += 2) expect((order[i] as number) + (order[i + 1] as number)).toBe(size + 1)
    }
  })

  it('seeds 1 e 2 só se encontram na final', () => {
    const order = seedOrder(16)
    expect(order.indexOf(1) < 8).toBe(true)
    expect(order.indexOf(2) >= 8).toBe(true)
  })

  it('potências de 2', () => {
    expect(nextPowerOfTwo(5)).toBe(8)
    expect(nextPowerOfTwo(8)).toBe(8)
    expect(nextPowerOfTwo(12)).toBe(16)
    expect(isPowerOfTwo(16)).toBe(true)
    expect(isPowerOfTwo(12)).toBe(false)
  })
})

describe('grupos', () => {
  it('serpentina equilibra os grupos', () => {
    expect(snakeDistribute([1, 2, 3, 4, 5, 6, 7, 8], 2)).toEqual([
      [1, 4, 5, 8],
      [2, 3, 6, 7],
    ])
    expect(snakeDistribute([1, 2, 3, 4, 5, 6, 7, 8], 4)).toEqual([
      [1, 8],
      [2, 7],
      [3, 6],
      [4, 5],
    ])
  })

  it('nomes dos grupos', () => {
    expect(groupLetter(0)).toBe('A')
    expect(groupLetter(25)).toBe('Z')
    expect(groupLetter(26)).toBe('AA')
    expect(groupName(2)).toBe('Grupo C')
  })

  it('cruzamento 1º × 2º de outro grupo na chave padrão', () => {
    const ranked = [
      ['A1', 'A2'],
      ['B1', 'B2'],
      ['C1', 'C2'],
      ['D1', 'D2'],
    ]
    const seeds = crossGroupSeeding(ranked, 2)
    expect(seeds).toEqual(['A1', 'B1', 'C1', 'D1', 'C2', 'D2', 'A2', 'B2'])
    const order = seedOrder(8)
    for (let i = 0; i < order.length; i += 2) {
      const a = seeds[(order[i] as number) - 1] as string
      const b = seeds[(order[i + 1] as number) - 1] as string
      expect(a[1]).toBe('1')
      expect(b[1]).toBe('2')
      expect(a[0]).not.toBe(b[0])
    }
    expect(crossGroupSeeding([['A1', 'A2'], ['B1', 'B2']], 2)).toEqual(['A1', 'B1', 'A2', 'B2'])
  })
})
