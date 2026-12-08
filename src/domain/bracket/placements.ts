/**
 * Colocações finais do campeonato. Cada estágio produz "faixas" (times empatados na mesma colocação),
 * do último estágio para o primeiro: quem caiu antes fica abaixo de quem chegou mais longe.
 * Ex.: eliminação de 8 com disputa de 3º → 1, 2, 3, 4, 5-8; sem disputa → 1, 2, 3-4, 5-8.
 */
import type { ID, Match, PlacementPoints, Stage, Tournament } from '../types'
import { gslGroupPositions } from './gsl'
import { isSettled, loserOf, winnerOf } from './progression'
import { computeStandings } from './standings'

export interface Placement {
  teamId: ID
  /** Colocação (início da faixa: 5 para "5º–8º"). */
  placement: number
  /** Fim da faixa (igual a `placement` quando não há empate). */
  placementTo: number
  points: number
}

export function pointsForPlacement(placement: number, table: readonly PlacementPoints[]): number {
  return table.find((r) => placement >= r.from && placement <= r.to)?.points ?? 0
}

/** Times eliminados numa partida decidida (o perdedor; os dois num W.O. duplo decidido pelo admin). */
function eliminatedIn(m: Match): ID[] {
  if (!isSettled(m) || !m.result || m.result.source === 'bye') return []
  const loser = loserOf(m)
  if (loser) return [loser]
  if (m.result.winnerId === null && m.teamAId && m.teamBId) return [m.teamAId, m.teamBId]
  return []
}

/**
 * Faixa de colocação de um estágio. `anchor` (opcional) é a colocação mínima da faixa contada entre os
 * times que **não avançaram** do estágio (1 = melhor posição): ancora a eliminação pela rodada, para
 * que uma faixa vazia (ex.: final decidida por W.O. duplo) não faça as seguintes "subirem".
 */
export interface PlacementTier {
  ids: ID[]
  anchor?: number
}

function groupBy<T>(items: readonly T[], key: (item: T) => number): T[][] {
  const map = new Map<number, T[]>()
  for (const item of items) {
    const k = key(item)
    const list = map.get(k) ?? []
    list.push(item)
    map.set(k, list)
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([, list]) => list)
}

function singleElimTiers(matches: readonly Match[], crowns: boolean): PlacementTier[] {
  const tiers: PlacementTier[] = []
  const main = matches.filter((m) => m.side !== 'third_place')
  const third = matches.find((m) => m.side === 'third_place')
  const maxRound = Math.max(0, ...main.map((m) => m.round))
  // tamanho da chave (com byes) e sobreviventes de um estágio intermediário
  const size = Math.max(2, 2 * main.filter((m) => m.round === 1).length)
  const survivors = crowns ? 0 : size / 2 ** maxRound
  const anchorFor = (round: number) => size / 2 ** round + 1 - survivors

  const final = crowns ? main.find((m) => m.round === maxRound) : undefined
  if (final && isSettled(final)) {
    const w = winnerOf(final)
    if (w) tiers.push({ ids: [w], anchor: 1 })
    tiers.push({ ids: eliminatedIn(final), anchor: 2 })
  }
  const thirdSettled = !!third && isSettled(third)
  const thirdTeams = new Set<ID>()
  let thirdWinner: ID | null = null
  if (third && thirdSettled) {
    thirdWinner = winnerOf(third)
    for (const id of [third.teamAId, third.teamBId]) if (id) thirdTeams.add(id)
    if (thirdWinner) tiers.push({ ids: [thirdWinner], anchor: 3 })
    tiers.push({ ids: eliminatedIn(third), anchor: thirdWinner ? 4 : 3 })
  }
  const eliminations: { id: ID; round: number }[] = []
  for (const m of main) {
    if (m === final) continue
    for (const id of eliminatedIn(m)) {
      // semifinalistas que jogaram a disputa de 3º já foram colocados por ela
      if (thirdSettled && m.round === maxRound - 1 && thirdTeams.has(id)) continue
      eliminations.push({ id, round: m.round })
    }
  }
  for (const list of groupBy(eliminations, (e) => e.round)) {
    const round = (list[0] as { round: number }).round
    // semifinalistas fora da disputa de 3º (W.O. duplo) ficam logo abaixo dela
    const anchor = crowns && thirdSettled && round === maxRound - 1 ? (thirdWinner ? 4 : 3) : anchorFor(round)
    tiers.push({ ids: list.map((e) => e.id), anchor })
  }
  return tiers.filter((t) => t.ids.length)
}

function doubleElimTiers(matches: readonly Match[]): PlacementTier[] {
  const tiers: PlacementTier[] = []
  const gf = matches.find((m) => m.side === 'grand_final' && m.round === 1)
  const reset = matches.find((m) => m.side === 'grand_final' && m.round === 2)
  const decider = reset && isSettled(reset) && reset.result?.source !== 'bye' ? reset : gf
  if (decider && isSettled(decider)) {
    const w = winnerOf(decider)
    if (w) tiers.push({ ids: [w] })
    const runnerUp = gf ? [gf.teamAId, gf.teamBId].filter((id): id is ID => !!id && id !== w) : []
    if (runnerUp.length) tiers.push({ ids: runnerUp })
  }
  const eliminations: { id: ID; depth: number }[] = []
  for (const m of matches) {
    if (m.side === 'lower') for (const id of eliminatedIn(m)) eliminations.push({ id, depth: m.round })
    // W.O. duplo decidido pelo admin na chave superior elimina os dois
    if (m.side === 'upper' && m.result?.winnerId === null && isSettled(m) && m.result.source !== 'bye') {
      for (const id of eliminatedIn(m)) eliminations.push({ id, depth: Math.max(0, 2 * m.round - 3) })
    }
  }
  tiers.push(...groupBy(eliminations, (e) => e.depth).map((list) => ({ ids: list.map((e) => e.id) })))
  return tiers.filter((t) => t.ids.length)
}

function roundRobinTiers(stage: Stage, matches: readonly Match[], crowns: boolean): PlacementTier[] {
  const perGroup = crowns ? 0 : stage.config.advancePerGroup
  if (stage.groups.length <= 1) {
    const rows = computeStandings(stage, matches, stage.groups[0]?.id)
    return rows.filter((r) => r.position > perGroup).map((r) => ({ ids: [r.teamId] }))
  }
  const byPosition = new Map<number, ID[]>()
  for (const g of stage.groups) {
    for (const r of computeStandings(stage, matches, g.id)) {
      if (r.position <= perGroup) continue
      const list = byPosition.get(r.position) ?? []
      list.push(r.teamId)
      byPosition.set(r.position, list)
    }
  }
  return [...byPosition.entries()].sort((a, b) => a[0] - b[0]).map(([, ids]) => ({ ids }))
}

function gslTiers(stage: Stage, matches: readonly Match[], crowns: boolean): PlacementTier[] {
  const perGroup = crowns ? 0 : stage.config.advancePerGroup
  const byPosition = new Map<number, ID[]>()
  for (const g of stage.groups) {
    // inclui os eliminados por W.O. duplo (posição 3 ou 4 do grupo, conforme a fase)
    for (const [id, pos] of gslGroupPositions(matches.filter((m) => m.groupId === g.id))) {
      if (pos <= perGroup) continue
      const list = byPosition.get(pos) ?? []
      list.push(id)
      byPosition.set(pos, list)
    }
  }
  return [...byPosition.entries()].sort((a, b) => a[0] - b[0]).map(([, ids]) => ({ ids }))
}

function swissTiers(stage: Stage, matches: readonly Match[], crowns: boolean): PlacementTier[] {
  const rows = computeStandings(stage, matches).filter((r) => crowns || r.status !== 'advanced')
  const map = new Map<string, ID[]>()
  const order: string[] = []
  for (const r of rows) {
    const key = `${r.wins}-${r.losses}`
    if (!map.has(key)) {
      map.set(key, [])
      order.push(key)
    }
    ;(map.get(key) as ID[]).push(r.teamId)
  }
  return order.map((k) => ({ ids: map.get(k) as ID[] }))
}

/** Faixas de colocação de um estágio (dos melhores para os piores), só para quem não avançou. */
export function stageTiers(stage: Stage, matches: readonly Match[], crowns: boolean): PlacementTier[] {
  const own = matches.filter((m) => m.stageId === stage.id)
  switch (stage.format) {
    case 'single_elim':
      return singleElimTiers(own, crowns)
    case 'double_elim':
      return doubleElimTiers(own)
    case 'round_robin':
      return roundRobinTiers(stage, own, crowns)
    case 'gsl':
      return gslTiers(stage, own, crowns)
    case 'swiss':
      return swissTiers(stage, own, crowns)
  }
}

/**
 * `computePlacements(tournament, stages, matches)` → colocações finais com pontos da temporada
 * (`tournament.placementPoints`). Times empatados numa faixa recebem a mesma colocação; a colocação
 * de cada faixa é 1 + times à frente (ou a âncora da rodada, se maior). Participantes que nenhuma
 * faixa alcançou (caso extremo) ficam numa faixa final, abaixo de todos.
 */
export function computePlacements(
  tournament: Pick<Tournament, 'id' | 'placementPoints'>,
  stages: readonly Stage[],
  matches: readonly Match[],
): Placement[] {
  const ordered = stages.filter((s) => s.tournamentId === tournament.id).sort((a, b) => a.order - b.order)
  const placed = new Set<ID>()
  const out: Placement[] = []
  const push = (ids: readonly ID[], placement: number) => {
    const points = pointsForPlacement(placement, tournament.placementPoints)
    for (const teamId of ids) out.push({ teamId, placement, placementTo: placement + ids.length - 1, points })
    ids.forEach((id) => placed.add(id))
  }
  for (let i = ordered.length - 1; i >= 0; i--) {
    const stage = ordered[i] as Stage
    if (stage.status === 'pending') continue
    const crowns = i === ordered.length - 1
    const base = placed.size
    for (const tier of stageTiers(stage, matches, crowns)) {
      const fresh = tier.ids.filter((id) => !placed.has(id))
      if (!fresh.length) continue
      const sequential = placed.size + 1
      push(fresh, tier.anchor != null ? Math.max(base + tier.anchor, sequential) : sequential)
    }
  }
  const leftovers: ID[] = []
  for (const stage of ordered) {
    if (stage.status === 'pending') continue
    for (const id of stage.participantIds) if (!placed.has(id) && !leftovers.includes(id)) leftovers.push(id)
  }
  if (leftovers.length) push(leftovers, placed.size + 1)
  return out
}
