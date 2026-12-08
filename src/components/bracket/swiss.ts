import type { ID, Match, Stage } from '@/domain/types'
import { byRoundPosition, isByeMatch, isDoneMatch } from './utils'

export interface SwissRecordPair {
  wins: number
  losses: number
}

export interface SwissPool extends SwissRecordPair {
  /** "1-0" */
  key: string
  matches: Match[]
  /** Partidas ainda não geradas previstas neste pool (rodadas futuras). */
  placeholders: number
  /** Times previstos no pool (real quando a rodada anterior acabou; estimado antes disso). */
  size: number
}

export interface SwissRoundView {
  round: number
  pools: SwissPool[]
  generated: boolean
  done: boolean
}

export interface SwissFinish extends SwissRecordPair {
  teamId: ID
  /** Rodada em que o time atingiu o alvo. */
  round: number
}

export interface SwissData {
  targets: SwissRecordPair
  totalRounds: number
  rounds: SwissRoundView[]
  /** Recorde atual de cada participante. */
  records: Map<ID, SwissRecordPair>
  /** Recorde de cada time antes de cada partida (pool da partida). */
  before: Map<ID, SwissRecordPair>
  qualified: SwissFinish[]
  eliminated: SwissFinish[]
}

const keyOf = (w: number, l: number) => `${w}-${l}`

function parseRecord(text: string | undefined): SwissRecordPair | null {
  const m = text?.match(/(\d+)\s*-\s*(\d+)/)
  return m ? { wins: Number(m[1]), losses: Number(m[2]) } : null
}

/** Alvos do suíço (vitórias para classificar, derrotas para cair). */
export function swissGoal(stage: Pick<Stage, 'config'>): SwissRecordPair {
  return { wins: stage.config.swissWins ?? 3, losses: stage.config.swissLosses ?? 3 }
}

/**
 * Reconstrói o suíço rodada a rodada a partir dos resultados: pools por recorde, partidas previstas das rodadas
 * futuras, classificados e eliminados (com a rodada em que bateram o alvo).
 */
export function buildSwissData(stage: Stage, allMatches: Match[]): SwissData {
  const targets = swissGoal(stage)
  const totalRounds = Math.max(1, targets.wins + targets.losses - 1)
  const matches = allMatches.filter((m) => m.stageId === stage.id).sort(byRoundPosition)
  const participants = stage.participantIds.length ? stage.participantIds : stage.groups.flatMap((g) => g.teamIds)

  const records = new Map<ID, SwissRecordPair>()
  for (const id of participants) records.set(id, { wins: 0, losses: 0 })
  const rec = (id: ID) => {
    let r = records.get(id)
    if (!r) {
      r = { wins: 0, losses: 0 }
      records.set(id, r)
    }
    return r
  }
  const finished = (r: SwissRecordPair) => r.wins >= targets.wins || r.losses >= targets.losses

  const before = new Map<ID, SwissRecordPair>()
  const qualified: SwissFinish[] = []
  const eliminated: SwissFinish[] = []
  const rounds: SwissRoundView[] = []
  const maxRound = Math.max(totalRounds, ...matches.map((m) => m.round))

  // tamanhos de pool previstos: real quando a rodada anterior acabou; senão, metade sobe e metade desce
  let sizes = new Map<string, number>([[keyOf(0, 0), participants.length]])

  for (let round = 1; round <= maxRound; round++) {
    const inRound = matches.filter((m) => m.round === round)
    const byPool = new Map<string, Match[]>()
    for (const m of inRound) {
      const known = m.teamAId ? rec(m.teamAId) : m.teamBId ? rec(m.teamBId) : parseRecord(m.swissRecord)
      const pair = known ? { wins: known.wins, losses: known.losses } : { wins: 0, losses: round - 1 }
      before.set(m.id, pair)
      const k = keyOf(pair.wins, pair.losses)
      byPool.set(k, [...(byPool.get(k) ?? []), m])
    }

    const poolKeys: SwissRecordPair[] = []
    for (let w = Math.min(round - 1, targets.wins - 1); w >= 0; w--) {
      const l = round - 1 - w
      if (l < targets.losses) poolKeys.push({ wins: w, losses: l })
    }
    for (const k of byPool.keys()) {
      const p = parseRecord(k)
      if (p && !poolKeys.some((x) => x.wins === p.wins && x.losses === p.losses)) poolKeys.push(p)
    }
    poolKeys.sort((x, y) => y.wins - x.wins || x.losses - y.losses)

    const generated = inRound.length > 0
    const pools: SwissPool[] = poolKeys.map(({ wins, losses }) => {
      const key = keyOf(wins, losses)
      const list = byPool.get(key) ?? []
      const size = sizes.get(key) ?? list.length * 2
      return { key, wins, losses, matches: list, size, placeholders: generated ? 0 : Math.ceil(size / 2) }
    })
    const done = generated && inRound.every((m) => isDoneMatch(m) || m.status === 'cancelled')
    if (round <= totalRounds || generated) rounds.push({ round, pools, generated, done })

    // aplica os resultados da rodada
    for (const m of inRound) {
      if (!isDoneMatch(m)) continue
      const w = m.result?.winnerId ?? null
      for (const id of [m.teamAId, m.teamBId]) {
        if (!id) continue
        const r = rec(id)
        if (finished(r)) continue
        if (w === id) r.wins++
        else if (!isByeMatch(m)) r.losses++
        if (r.wins >= targets.wins) qualified.push({ teamId: id, round, wins: r.wins, losses: r.losses })
        else if (r.losses >= targets.losses) eliminated.push({ teamId: id, round, wins: r.wins, losses: r.losses })
      }
    }

    // tamanhos da próxima rodada
    const next = new Map<string, number>()
    if (done) {
      for (const r of records.values()) {
        if (finished(r) || r.wins + r.losses !== round) continue
        const k = keyOf(r.wins, r.losses)
        next.set(k, (next.get(k) ?? 0) + 1)
      }
    } else {
      for (const p of pools) {
        const up = Math.ceil(p.size / 2)
        const down = Math.floor(p.size / 2)
        if (p.wins + 1 < targets.wins) next.set(keyOf(p.wins + 1, p.losses), (next.get(keyOf(p.wins + 1, p.losses)) ?? 0) + up)
        if (p.losses + 1 < targets.losses)
          next.set(keyOf(p.wins, p.losses + 1), (next.get(keyOf(p.wins, p.losses + 1)) ?? 0) + down)
      }
    }
    sizes = next
  }

  const order = (a: SwissFinish, b: SwissFinish) => a.round - b.round || participants.indexOf(a.teamId) - participants.indexOf(b.teamId)
  qualified.sort(order)
  eliminated.sort((a, b) => b.round - a.round || b.wins - a.wins || participants.indexOf(a.teamId) - participants.indexOf(b.teamId))

  return { targets, totalRounds, rounds, records, before, qualified, eliminated }
}
