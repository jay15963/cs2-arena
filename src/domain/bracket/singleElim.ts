import type { ID, Match, Stage } from '../types'
import { createMatch, defaultAt, linkLoser, linkWinner, slotTime, toIndex, type GenerateOptions } from './factory'
import { eliminationRoundLabel, THIRD_PLACE_LABEL } from './labels'
import { resolveByes } from './progression'
import { nextPowerOfTwo, seedOrder } from './seeding'

export interface SingleElimOptions extends GenerateOptions {
  /** Disputa de 3º lugar (padrão: `stage.config.thirdPlaceMatch`). */
  thirdPlaceMatch?: boolean
  /**
   * Estágio intermediário: gera só as rodadas até restarem `survivors` times (potência de 2).
   * Padrão: `stage.config.advancePerGroup` (0 = chave completa até o campeão).
   */
  survivors?: number
}

/** Quantas rodadas a chave terá para `n` times (respeitando `survivors`). */
export function singleElimRounds(n: number, survivors = 0): number {
  const size = nextPowerOfTwo(Math.max(2, n))
  const total = Math.log2(size)
  if (!(survivors > 0 && survivors < n)) return total
  return Math.max(1, Math.min(total, Math.round(Math.log2(size / nextPowerOfTwo(survivors)))))
}

/**
 * Eliminação simples com seeds padrão (1×16, 8×9...), byes para os melhores seeds quando `n` não é
 * potência de 2, disputa de 3º lugar opcional e ligações `nextMatchId`/`loserNextMatchId`.
 * Byes já saem resolvidos (`result.source = 'bye'`) e propagados.
 */
export function generateSingleElim(stage: Stage, teamIds: readonly ID[], opts: SingleElimOptions = {}): Match[] {
  const cfg = stage.config
  const n = teamIds.length
  if (n < 2) return []
  const bestOf = opts.bestOf ?? cfg.bestOf
  const finalBestOf = opts.finalBestOf ?? cfg.finalBestOf ?? bestOf
  const startsAt = opts.startsAt !== undefined ? opts.startsAt : (stage.startsAt ?? null)
  const interval = opts.intervalMinutes ?? cfg.roundIntervalMinutes
  const size = nextPowerOfTwo(n)
  const totalRounds = Math.log2(size)
  const survivors = opts.survivors ?? cfg.advancePerGroup
  const crownsChampion = !(survivors > 0 && survivors < n)
  const roundsToPlay = singleElimRounds(n, crownsChampion ? 0 : survivors)
  const withThird = crownsChampion && (opts.thirdPlaceMatch ?? cfg.thirdPlaceMatch ?? false) && totalRounds >= 2

  const order = seedOrder(n)
  const rounds: Match[][] = []

  for (let r = 1; r <= roundsToPlay; r++) {
    const count = size / 2 ** r
    const isFinal = crownsChampion && r === totalRounds
    const label = eliminationRoundLabel(count, r)
    const round: Match[] = []
    for (let i = 0; i < count; i++) {
      if (r === 1) {
        const seedA = order[2 * i] as number
        const seedB = order[2 * i + 1] as number
        round.push(
          createMatch(stage, {
            key: `r1_${i}`,
            round: 1,
            position: i,
            label,
            side: 'upper',
            teamAId: teamIds[seedA - 1] ?? null,
            teamBId: teamIds[seedB - 1] ?? null,
            sourceA: { type: 'seed', seed: seedA },
            sourceB: { type: 'seed', seed: seedB },
            bestOf: isFinal ? finalBestOf : bestOf,
            scheduledAt: slotTime(startsAt, 0, interval),
          }),
        )
      } else {
        const m = createMatch(stage, {
          key: `r${r}_${i}`,
          round: r,
          position: i,
          label,
          side: 'upper',
          bestOf: isFinal ? finalBestOf : bestOf,
          scheduledAt: slotTime(startsAt, r - 1, interval),
        })
        const prev = rounds[r - 2] as Match[]
        linkWinner(prev[2 * i] as Match, m, 'A')
        linkWinner(prev[2 * i + 1] as Match, m, 'B')
        round.push(m)
      }
    }
    rounds.push(round)
  }

  const all = rounds.flat()
  if (withThird) {
    const semis = rounds[totalRounds - 2] as Match[]
    const third = createMatch(stage, {
      key: '3p',
      round: totalRounds,
      position: 1,
      label: THIRD_PLACE_LABEL,
      side: 'third_place',
      bestOf,
      scheduledAt: slotTime(startsAt, totalRounds - 1, interval),
    })
    linkLoser(semis[0] as Match, third, 'A')
    linkLoser(semis[1] as Match, third, 'B')
    all.push(third)
  }

  const index = toIndex(all)
  resolveByes(
    index,
    all.map((m) => m.id),
    defaultAt(opts, stage),
  )
  return all.map((m) => index[m.id] as Match)
}
