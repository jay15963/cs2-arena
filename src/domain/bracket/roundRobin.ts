import type { ID, Match, Stage, StageGroup } from '../types'
import { createMatch, slotTime, type GenerateOptions } from './factory'
import { roundRobinLabel } from './labels'

/**
 * Método do círculo: com `n` times (par; ímpar ganha uma folga por rodada), `n − 1` rodadas em que todos
 * se enfrentam uma vez. Devolve os pares de cada rodada.
 */
export function circleRounds<T>(items: readonly T[]): [T, T][][] {
  const arr: (T | null)[] = [...items]
  if (arr.length < 2) return []
  if (arr.length % 2 === 1) arr.push(null)
  const n = arr.length
  const rounds: [T, T][][] = []
  for (let r = 0; r < n - 1; r++) {
    const pairs: [T, T][] = []
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i] as T | null
      const b = arr[n - 1 - i] as T | null
      if (a === null || b === null) continue
      // alterna mando do "pivô" para equilibrar anfitriões
      pairs.push(i === 0 && r % 2 === 1 ? [b, a] : [a, b])
    }
    rounds.push(pairs)
    const last = arr.pop() as T | null
    arr.splice(1, 0, last)
  }
  return rounds
}

export interface RoundRobinOptions extends GenerateOptions {
  /** Ida e volta (padrão: `stage.config.doubleRoundRobin`). */
  double?: boolean
}

/** Todos contra todos dentro de cada grupo (ida, ou ida e volta com mando invertido). */
export function generateRoundRobin(stage: Stage, groups: readonly StageGroup[], opts: RoundRobinOptions = {}): Match[] {
  const cfg = stage.config
  const bestOf = opts.bestOf ?? cfg.bestOf
  const startsAt = opts.startsAt !== undefined ? opts.startsAt : (stage.startsAt ?? null)
  const interval = opts.intervalMinutes ?? cfg.roundIntervalMinutes
  const double = opts.double ?? cfg.doubleRoundRobin ?? false
  const matches: Match[] = []

  groups.forEach((group, gi) => {
    const first = circleRounds<ID>(group.teamIds)
    const legs = double ? [...first, ...first.map((pairs) => pairs.map(([a, b]) => [b, a] as [ID, ID]))] : first
    legs.forEach((pairs, ri) => {
      const round = ri + 1
      pairs.forEach(([a, b], position) => {
        matches.push(
          createMatch(stage, {
            key: `g${gi}_r${round}_${position}`,
            round,
            position,
            label: roundRobinLabel(groups.length > 1 || group.name ? group.name : undefined, round),
            groupId: group.id,
            teamAId: a,
            teamBId: b,
            bestOf,
            scheduledAt: slotTime(startsAt, ri, interval),
          }),
        )
      })
    })
  })
  return matches
}

/** Quantidade de rodadas do round robin para `n` times. */
export function roundRobinRoundCount(n: number, double = false): number {
  if (n < 2) return 0
  const base = n % 2 === 0 ? n - 1 : n
  return double ? base * 2 : base
}
