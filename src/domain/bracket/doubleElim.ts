import type { ID, Match, Stage } from '../types'
import { createMatch, defaultAt, linkLoser, linkWinner, slotTime, toIndex, type GenerateOptions } from './factory'
import { GRAND_FINAL_LABEL, GRAND_FINAL_RESET_LABEL, lowerBracketLabel, upperBracketLabel } from './labels'
import { resolveByes } from './progression'
import { generateSingleElim } from './singleElim'
import { nextPowerOfTwo, seedOrder } from './seeding'

export interface DoubleElimOptions extends GenerateOptions {
  /** Reset da grande final se o time da chave inferior vencer (padrão: `stage.config.grandFinalReset`). */
  grandFinalReset?: boolean
}

/**
 * Slot de agenda de cada rodada (0 = início). Superior: R1 → 0, Rr → 2r−3; inferior: Rl → l;
 * grande final → 2k−1; reset → 2k (k = rodadas da chave superior).
 */
export function doubleElimSlots(k: number) {
  return {
    upper: (r: number) => (r === 1 ? 0 : 2 * r - 3),
    lower: (l: number) => l,
    grandFinal: 2 * k - 1,
    reset: 2 * k,
  }
}

/**
 * Dupla eliminação: chave superior, chave inferior (quem perde na superior cai para a inferior,
 * com cruzamento alternado para evitar revanches cedo), grande final e reset opcional.
 * Com menos de 3 times, cai para eliminação simples.
 */
export function generateDoubleElim(stage: Stage, teamIds: readonly ID[], opts: DoubleElimOptions = {}): Match[] {
  const n = teamIds.length
  if (n < 3) return generateSingleElim(stage, teamIds, { ...opts, survivors: 0 })
  const cfg = stage.config
  const bestOf = opts.bestOf ?? cfg.bestOf
  const finalBestOf = opts.finalBestOf ?? cfg.finalBestOf ?? bestOf
  const startsAt = opts.startsAt !== undefined ? opts.startsAt : (stage.startsAt ?? null)
  const interval = opts.intervalMinutes ?? cfg.roundIntervalMinutes
  const withReset = opts.grandFinalReset ?? cfg.grandFinalReset ?? false

  const size = nextPowerOfTwo(n)
  const k = Math.log2(size)
  const lowerRounds = 2 * (k - 1)
  const slots = doubleElimSlots(k)
  const order = seedOrder(n)

  // Chave superior
  const upper: Match[][] = []
  for (let r = 1; r <= k; r++) {
    const count = size / 2 ** r
    const round: Match[] = []
    for (let i = 0; i < count; i++) {
      if (r === 1) {
        const seedA = order[2 * i] as number
        const seedB = order[2 * i + 1] as number
        round.push(
          createMatch(stage, {
            key: `u1_${i}`,
            round: 1,
            position: i,
            label: upperBracketLabel(1, k),
            side: 'upper',
            teamAId: teamIds[seedA - 1] ?? null,
            teamBId: teamIds[seedB - 1] ?? null,
            sourceA: { type: 'seed', seed: seedA },
            sourceB: { type: 'seed', seed: seedB },
            bestOf,
            scheduledAt: slotTime(startsAt, slots.upper(1), interval),
          }),
        )
      } else {
        const m = createMatch(stage, {
          key: `u${r}_${i}`,
          round: r,
          position: i,
          label: upperBracketLabel(r, k),
          side: 'upper',
          bestOf,
          scheduledAt: slotTime(startsAt, slots.upper(r), interval),
        })
        const prev = upper[r - 2] as Match[]
        linkWinner(prev[2 * i] as Match, m, 'A')
        linkWinner(prev[2 * i + 1] as Match, m, 'B')
        round.push(m)
      }
    }
    upper.push(round)
  }

  // Chave inferior
  const lower: Match[][] = []
  for (let l = 1; l <= lowerRounds; l++) {
    const j = Math.ceil(l / 2)
    const count = size / 2 ** (j + 1)
    const round: Match[] = []
    for (let i = 0; i < count; i++) {
      const m = createMatch(stage, {
        key: `l${l}_${i}`,
        round: l,
        position: i,
        label: lowerBracketLabel(l, lowerRounds),
        side: 'lower',
        bestOf,
        scheduledAt: slotTime(startsAt, slots.lower(l), interval),
      })
      if (l === 1) {
        const ur1 = upper[0] as Match[]
        linkLoser(ur1[2 * i] as Match, m, 'A')
        linkLoser(ur1[2 * i + 1] as Match, m, 'B')
      } else if (l % 2 === 1) {
        const prev = lower[l - 2] as Match[]
        linkWinner(prev[2 * i] as Match, m, 'A')
        linkWinner(prev[2 * i + 1] as Match, m, 'B')
      } else {
        const prev = lower[l - 2] as Match[]
        linkWinner(prev[i] as Match, m, 'A')
        const dropRound = upper[j] as Match[] // rodada superior j+1 (índice j)
        const mapped = count === 1 ? 0 : j % 2 === 1 ? count - 1 - i : (i + count / 2) % count
        linkLoser(dropRound[mapped] as Match, m, 'B')
      }
      round.push(m)
    }
    lower.push(round)
  }

  const upperFinal = (upper[k - 1] as Match[])[0] as Match
  const lowerFinal = (lower[lowerRounds - 1] as Match[])[0] as Match
  const grandFinal = createMatch(stage, {
    key: 'gf',
    round: 1,
    position: 0,
    label: GRAND_FINAL_LABEL,
    side: 'grand_final',
    bestOf: finalBestOf,
    scheduledAt: slotTime(startsAt, slots.grandFinal, interval),
  })
  linkWinner(upperFinal, grandFinal, 'A')
  linkWinner(lowerFinal, grandFinal, 'B')

  const all = [...upper.flat(), ...lower.flat(), grandFinal]
  if (withReset) {
    const reset = createMatch(stage, {
      key: 'gf2',
      round: 2,
      position: 0,
      label: GRAND_FINAL_RESET_LABEL,
      side: 'grand_final',
      bestOf: finalBestOf,
      scheduledAt: slotTime(startsAt, slots.reset, interval),
    })
    linkWinner(grandFinal, reset, 'A')
    linkLoser(grandFinal, reset, 'B')
    all.push(reset)
  }

  const index = toIndex(all)
  resolveByes(
    index,
    all.map((m) => m.id),
    defaultAt(opts, stage),
  )
  return all.map((m) => index[m.id] as Match)
}
