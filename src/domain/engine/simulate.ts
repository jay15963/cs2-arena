/**
 * Resultados plausíveis para demonstração (seed e "simular" do admin): MD1 em rounds (13–x ou
 * prorrogação), MD3/MD5 em mapas com rounds por mapa. A chance de vitória segue o Elo.
 */
import { expectedScore } from '../elo'
import type { Rng } from '../rng'
import { ACTIVE_MAP_POOL, mapsToWin, type MapScore } from '../score'
import type { BestOf } from '../types'

export interface SimulatedResult {
  scoreA: number
  scoreB: number
  winner: 'A' | 'B'
  maps?: MapScore[]
  matchUrl: string
}

/** Rounds de um mapa vencido por A (`aWins`) ou B, mais apertado quanto mais equilibrado. */
export function simulateMapRounds(rng: Rng, aWins: boolean, balance = 0.5): { roundsA: number; roundsB: number } {
  const closeness = 1 - Math.abs(balance - 0.5) * 2 // 1 = equilibrado
  let winner = 13
  let loser: number
  if (rng.chance(0.08 + 0.1 * closeness)) {
    const overtimes = rng.chance(0.8) ? 0 : 1
    winner = 16 + 3 * overtimes
    loser = 12 + 3 * overtimes + rng.int(0, 2)
  } else {
    const max = 11
    const min = Math.max(0, Math.round(2 + 6 * closeness) - 2)
    loser = Math.min(max, rng.int(min, max - (closeness < 0.4 ? 3 : 0)))
  }
  return aWins ? { roundsA: winner, roundsB: loser } : { roundsA: loser, roundsB: winner }
}

export function fakeGamersClubUrl(rng: Rng): string {
  return `https://gamersclub.com.br/lobby/match/${rng.int(21_000_000, 24_999_999)}`
}

/**
 * Simula a série entre A e B. `forceWinner` garante o vencedor (roteiros do seed).
 */
export function simulateMatchResult(
  rng: Rng,
  bestOf: BestOf,
  eloA: number,
  eloB: number,
  opts: { forceWinner?: 'A' | 'B' } = {},
): SimulatedResult {
  const pA = expectedScore(eloA, eloB)
  const matchUrl = fakeGamersClubUrl(rng)
  if (bestOf === 1) {
    const aWins = opts.forceWinner ? opts.forceWinner === 'A' : rng.chance(pA)
    const { roundsA, roundsB } = simulateMapRounds(rng, aWins, pA)
    const map = rng.pick(ACTIVE_MAP_POOL)
    return { scoreA: roundsA, scoreB: roundsB, winner: aWins ? 'A' : 'B', maps: [{ map, roundsA, roundsB }], matchUrl }
  }
  const need = mapsToWin(bestOf)
  // probabilidade por mapa um pouco mais próxima de 50% que a da série
  const pMap = 0.5 + (pA - 0.5) * 0.8
  const pool = rng.shuffle(ACTIVE_MAP_POOL)
  const maps: MapScore[] = []
  let a = 0
  let b = 0
  while (a < need && b < need) {
    let aWins = rng.chance(pMap)
    if (opts.forceWinner) {
      // garante o vencedor sem deixar o placar artificial: o forçado vence o mapa decisivo
      const forcedA = opts.forceWinner === 'A'
      if ((forcedA && b === need - 1 && !aWins) || (!forcedA && a === need - 1 && aWins)) aWins = !aWins
    }
    const { roundsA, roundsB } = simulateMapRounds(rng, aWins, pMap)
    maps.push({ map: pool[maps.length % pool.length] as MapScore['map'], roundsA, roundsB })
    if (aWins) a++
    else b++
  }
  return { scoreA: a, scoreB: b, winner: a > b ? 'A' : 'B', maps, matchUrl }
}
