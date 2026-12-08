import type { BestOf } from './types'

/** Elo inicial de todo time. */
export const ELO_INITIAL = 1000
/** Fator K (SPEC: K=32). */
export const ELO_K = 32
/** Bônus para vitória sem perder mapa em série (MD3 2–0; também MD5 3–0). */
export const ELO_SWEEP_MULTIPLIER = 1.1

/** Probabilidade esperada de vitória de `rating` contra `opponent`. */
export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400))
}

export interface EloMatchOutcome {
  winner: 'A' | 'B'
  /** Placar em mapas (MD3/MD5) ou rounds (MD1). */
  scoreA?: number
  scoreB?: number
  bestOf?: BestOf
}

export interface EloUpdate {
  /** Novo Elo do time A. */
  a: number
  /** Novo Elo do time B. */
  b: number
  deltaA: number
  deltaB: number
  multiplier: number
}

/** Multiplicador de margem: MD3 2–0 (ou MD5 3–0) vale 1.1; demais 1. */
export function eloMultiplier(outcome: EloMatchOutcome): number {
  const { bestOf, scoreA, scoreB } = outcome
  if (bestOf == null || bestOf === 1 || scoreA == null || scoreB == null) return 1
  const needed = Math.ceil(bestOf / 2)
  const winnerMaps = outcome.winner === 'A' ? scoreA : scoreB
  const loserMaps = outcome.winner === 'A' ? scoreB : scoreA
  return winnerMaps === needed && loserMaps === 0 ? ELO_SWEEP_MULTIPLIER : 1
}

/**
 * Atualiza o Elo dos dois times após uma partida. Soma zero: o que um ganha o outro perde.
 * `updateElo(1000, 1000, 'A')` → A 1016, B 984.
 */
export function updateElo(a: number, b: number, outcome: EloMatchOutcome | 'A' | 'B'): EloUpdate {
  const o: EloMatchOutcome = typeof outcome === 'string' ? { winner: outcome } : outcome
  const multiplier = eloMultiplier(o)
  const actualA = o.winner === 'A' ? 1 : 0
  const deltaA = Math.round(ELO_K * multiplier * (actualA - expectedScore(a, b)))
  return { a: a + deltaA, b: b - deltaA, deltaA, deltaB: -deltaA, multiplier }
}
