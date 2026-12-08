/**
 * Modelo derivado de uma chave de eliminação (simples ou dupla) a partir de `Match[]`.
 * Organiza as partidas em zonas (superior, inferior, finais, 3º lugar), rodadas e códigos (A, B, C…),
 * resolve de onde vem cada vaga "a definir" e calcula o caminho de um time.
 */
import type { BestOf, ID, ISODate, Match, Stage } from '@/domain/types'
import {
  GRAND_FINAL_NAME,
  GRAND_FINAL_RESET_NAME,
  THIRD_PLACE_NAME,
  roundNameByMatches,
  type RoundName,
} from './labels'
import { codeFromIndex, isByeMatch, isDoneMatch, teamInMatch, timeOf, type Slot } from './utils'

export type BracketZone = 'upper' | 'lower' | 'grand_final' | 'third_place'

const ZONE_ORDER: Record<BracketZone, number> = { upper: 0, lower: 1, grand_final: 2, third_place: 3 }

export interface BracketNode {
  id: ID
  match: Match
  /** Letra da partida no estágio (A, B, … Z, AA…), na ordem zona → rodada → posição. */
  code: string
  zone: BracketZone
  roundKey: string
  /** Índice (0-based) da partida dentro da rodada, de cima para baixo. */
  index: number
  /** Nome da partida: "Semifinal 1", "Inf. R2 · 1", "Grande final". */
  name: string
  bye: boolean
  reset: boolean
}

export interface BracketRound {
  key: string
  zone: BracketZone
  /** Coluna (0-based) dentro da zona. */
  column: number
  /** Número da rodada no dado (`Match.round`). */
  round: number
  name: RoundName
  nodes: BracketNode[]
  bestOf: BestOf
  startsAt: ISODate | null
}

export interface SlotFeed {
  node: BracketNode
  kind: 'winner' | 'loser'
}

export interface BracketModel {
  stage: Stage
  double: boolean
  upper: BracketRound[]
  lower: BracketRound[]
  /** Grande final e, se houver, o reset (uma "rodada" para cada). */
  finals: BracketRound[]
  third: BracketRound | null
  /** Todas as rodadas na ordem de exibição. */
  rounds: BracketRound[]
  nodes: Map<ID, BracketNode>
  roundOf: Map<ID, BracketRound>
  winnerTarget: Map<ID, BracketNode>
  loserTarget: Map<ID, BracketNode>
  feeders: Map<ID, Partial<Record<Slot, SlotFeed>>>
  /** Times presentes na chave (participantes do estágio + times das partidas). */
  teamIds: ID[]
}

export function zoneOfMatch(m: Match): BracketZone {
  if (m.side === 'lower') return 'lower'
  if (m.side === 'grand_final') return 'grand_final'
  if (m.side === 'third_place') return 'third_place'
  if (!m.side) {
    if (/3º|3o lugar|terceir/i.test(m.label)) return 'third_place'
    if (/grande final/i.test(m.label)) return 'grand_final'
  }
  return 'upper'
}

function mostCommonBestOf(matches: Match[], fallback: BestOf): BestOf {
  const counts = new Map<BestOf, number>()
  for (const m of matches) counts.set(m.bestOf, (counts.get(m.bestOf) ?? 0) + 1)
  let best = fallback
  let bestCount = 0
  for (const [bo, c] of counts) {
    if (c > bestCount) {
      best = bo
      bestCount = c
    }
  }
  return best
}

function earliest(matches: Match[]): ISODate | null {
  let min: number | null = null
  let iso: ISODate | null = null
  for (const m of matches) {
    const t = timeOf(m.scheduledAt)
    if (t != null && (min == null || t < min)) {
      min = t
      iso = m.scheduledAt
    }
  }
  return iso
}

function inferSlot(target: Match, fromId: ID): Slot | null {
  if (target.sourceA?.matchId === fromId) return 'A'
  if (target.sourceB?.matchId === fromId) return 'B'
  return null
}

/** Monta o modelo da chave. Aceita partidas de outros estágios (filtra por `stage.id`). */
export function buildBracketModel(stage: Stage, allMatches: Match[]): BracketModel {
  const matches = allMatches.filter((m) => m.stageId === stage.id)
  const double = stage.format === 'double_elim' || matches.some((m) => m.side === 'lower' || m.side === 'grand_final')

  // 1) agrupa por zona e rodada
  const byZoneRound = new Map<string, { zone: BracketZone; round: number; matches: Match[] }>()
  for (const m of matches) {
    const zone = zoneOfMatch(m)
    const key = `${zone}:${m.round}`
    const entry = byZoneRound.get(key) ?? { zone, round: m.round, matches: [] }
    entry.matches.push(m)
    byZoneRound.set(key, entry)
  }

  const zoneEntries = (zone: BracketZone) =>
    [...byZoneRound.values()].filter((e) => e.zone === zone).sort((a, b) => a.round - b.round)

  const nodes = new Map<ID, BracketNode>()
  const roundOf = new Map<ID, BracketRound>()
  const fallbackBo = stage.config.bestOf

  const makeRound = (
    zone: BracketZone,
    column: number,
    round: number,
    name: RoundName,
    roundMatches: Match[],
    nodeName: (index: number, count: number) => string,
    reset = false,
  ): BracketRound => {
    const sorted = [...roundMatches].sort((a, b) => a.position - b.position)
    const key = `${zone}:${round}${reset ? ':reset' : ''}`
    const r: BracketRound = {
      key,
      zone,
      column,
      round,
      name,
      nodes: [],
      bestOf: mostCommonBestOf(sorted, fallbackBo),
      startsAt: earliest(sorted),
    }
    r.nodes = sorted.map((m, index) => ({
      id: m.id,
      match: m,
      code: '',
      zone,
      roundKey: key,
      index,
      name: nodeName(index, sorted.length),
      bye: isByeMatch(m),
      reset,
    }))
    return r
  }

  // 2) chave superior (ou única)
  const upperEntries = zoneEntries('upper')
  const R = upperEntries.length
  const upper = upperEntries.map((e, column) => {
    const expected = 2 ** (R - 1 - column)
    const base = roundNameByMatches(e.matches.length <= expected ? expected : -1, column + 1)
    const name: RoundName = double
      ? base.long === 'Final'
        ? { long: 'Superior · Final', short: 'Final sup.' }
        : { long: `Superior · ${base.long}`, short: `Sup. ${base.short}` }
      : base
    return makeRound('upper', column, e.round, name, e.matches, (i, n) => {
      const label = double ? name.short : name.long
      return n > 1 ? `${label} ${i + 1}` : label
    })
  })

  // 3) chave inferior
  const lowerEntries = zoneEntries('lower')
  const lower = lowerEntries.map((e, column) => {
    const last = column === lowerEntries.length - 1
    const name: RoundName = last
      ? { long: 'Inferior · Final', short: 'Final inf.' }
      : { long: `Inferior · Rodada ${column + 1}`, short: `Inf. R${column + 1}` }
    return makeRound('lower', column, e.round, name, e.matches, (i, n) =>
      n > 1 ? `${name.short} · ${i + 1}` : name.short,
    )
  })

  // 4) grande final (+ reset): uma coluna por partida, na ordem rodada → posição
  const gfMatches = matches
    .filter((m) => zoneOfMatch(m) === 'grand_final')
    .sort((a, b) => a.round - b.round || a.position - b.position)
  const finals = gfMatches.map((m, i) => {
    const reset = i > 0 || /reset/i.test(m.label)
    const name = reset ? GRAND_FINAL_RESET_NAME : GRAND_FINAL_NAME
    return makeRound('grand_final', i, m.round, name, [m], () => name.long, reset)
  })

  // 5) disputa de 3º lugar
  const thirdMatches = matches.filter((m) => zoneOfMatch(m) === 'third_place')
  const third =
    thirdMatches.length > 0
      ? makeRound('third_place', 0, thirdMatches[0].round, THIRD_PLACE_NAME, thirdMatches, (i, n) =>
          n > 1 ? `${THIRD_PLACE_NAME.long} ${i + 1}` : THIRD_PLACE_NAME.long,
        )
      : null

  const rounds = [...upper, ...lower, ...finals, ...(third ? [third] : [])].sort(
    (a, b) => ZONE_ORDER[a.zone] - ZONE_ORDER[b.zone] || a.column - b.column,
  )

  // 6) códigos e índices
  let codeIndex = 0
  for (const r of rounds) {
    for (const n of r.nodes) {
      n.code = codeFromIndex(codeIndex++)
      nodes.set(n.id, n)
      roundOf.set(n.id, r)
    }
  }

  // 7) destinos (vencedor e perdedor) e alimentadores de cada vaga
  const winnerTarget = new Map<ID, BracketNode>()
  const loserTarget = new Map<ID, BracketNode>()
  const feeders = new Map<ID, Partial<Record<Slot, SlotFeed>>>()

  const addFeeder = (target: BracketNode, from: BracketNode, kind: SlotFeed['kind'], slotHint?: Slot) => {
    const slot = slotHint ?? inferSlot(target.match, from.id) ?? (from.index % 2 === 0 ? 'A' : 'B')
    const entry = feeders.get(target.id) ?? {}
    if (!entry[slot]) entry[slot] = { node: from, kind }
    else {
      const other: Slot = slot === 'A' ? 'B' : 'A'
      if (!entry[other]) entry[other] = { node: from, kind }
    }
    feeders.set(target.id, entry)
  }

  const zoneRounds: Record<BracketZone, BracketRound[]> = {
    upper,
    lower,
    grand_final: finals,
    third_place: third ? [third] : [],
  }

  for (const n of nodes.values()) {
    const m = n.match
    let target: BracketNode | undefined
    if (m.nextMatchId) target = nodes.get(m.nextMatchId)
    else if (m.nextMatchId === undefined) {
      // fallback estrutural quando o gerador não preencheu o destino
      const round = roundOf.get(n.id)
      if (round && n.zone === 'upper') {
        const next = zoneRounds.upper[round.column + 1]
        if (next) target = next.nodes[Math.floor(n.index / 2)]
        else if (double && finals[0]) target = finals[0].nodes[0]
      } else if (round && n.zone === 'lower' && round.column === lower.length - 1 && finals[0]) {
        target = finals[0].nodes[0]
      }
    }
    if (target && target.id !== n.id) {
      winnerTarget.set(n.id, target)
      addFeeder(target, n, 'winner', m.nextMatchSlot)
    }
    if (m.loserNextMatchId) {
      const lt = nodes.get(m.loserNextMatchId)
      if (lt && lt.id !== n.id) {
        loserTarget.set(n.id, lt)
        addFeeder(lt, n, 'loser', m.loserNextMatchSlot)
      }
    }
  }

  // a grande final alimenta o reset (exibição)
  if (finals.length > 1) {
    const gf = finals[0].nodes[0]
    const reset = finals[1].nodes[0]
    if (gf && reset && !winnerTarget.has(gf.id)) winnerTarget.set(gf.id, reset)
  }

  const teamSet = new Set<ID>(stage.participantIds)
  for (const m of matches) {
    if (m.teamAId) teamSet.add(m.teamAId)
    if (m.teamBId) teamSet.add(m.teamBId)
  }

  return {
    stage,
    double,
    upper,
    lower,
    finals,
    third,
    rounds,
    nodes,
    roundOf,
    winnerTarget,
    loserTarget,
    feeders,
    teamIds: [...teamSet],
  }
}

/* ───────────────────────── Vagas ───────────────────────── */

export type SlotInfo =
  | { kind: 'team'; teamId: ID }
  | { kind: 'bye' }
  | {
      kind: 'tbd'
      /** Curto, com a letra da partida: "Vencedor de C". */
      text: string
      /** Longo, com o nome da partida: "Vencedor de Semifinal 1". */
      long: string
      /** Os dois candidatos conhecidos (logos esmaecidos, decorativos). */
      candidates: ID[]
    }

function fromNodeInfo(kind: 'winner' | 'loser', from: BracketNode): SlotInfo {
  const verb = kind === 'winner' ? 'Vencedor' : 'Perdedor'
  const fm = from.match
  const candidates = !isDoneMatch(fm) && fm.teamAId && fm.teamBId ? [fm.teamAId, fm.teamBId] : []
  return { kind: 'tbd', text: `${verb} de ${from.code}`, long: `${verb} de ${from.name}`, candidates }
}

/** O que mostrar numa vaga: time, "Sem adversário" (bye) ou a origem ("Vencedor de C"). */
export function slotInfo(model: BracketModel, node: BracketNode, slot: Slot): SlotInfo {
  const m = node.match
  const teamId = slot === 'A' ? m.teamAId : m.teamBId
  if (teamId) return { kind: 'team', teamId }
  if (node.bye) return { kind: 'bye' }

  const source = slot === 'A' ? m.sourceA : m.sourceB
  const feed = model.feeders.get(node.id)?.[slot]

  if (source && (source.type === 'winner' || source.type === 'loser')) {
    const from = source.matchId ? model.nodes.get(source.matchId) : feed?.node
    if (from) return fromNodeInfo(source.type, from)
  }
  if (source?.type === 'seed' && source.seed != null) {
    return { kind: 'tbd', text: `Seed ${source.seed}`, long: `Seed ${source.seed}`, candidates: [] }
  }
  if (source?.type === 'group') {
    const group = model.stage.groups.find((g) => g.id === source.groupId)
    const groupName = group?.name ?? 'grupo'
    const text = source.groupPosition ? `${source.groupPosition}º do ${groupName}` : groupName
    return { kind: 'tbd', text, long: text, candidates: [] }
  }
  if (feed) return fromNodeInfo(feed.kind, feed.node)
  return { kind: 'tbd', text: 'A definir', long: 'A definir', candidates: [] }
}

/* ───────────────────────── Caminho de um time ───────────────────────── */

export interface TeamPath {
  nodes: Set<ID>
  /** Arestas "origem>destino" percorridas (ou a percorrer) pelo time. */
  edges: Set<string>
}

export const edgeKey = (from: ID, to: ID): string => `${from}>${to}`

export function teamPath(model: BracketModel, teamId: ID | null | undefined): TeamPath {
  const path: TeamPath = { nodes: new Set(), edges: new Set() }
  if (!teamId) return path
  for (const n of model.nodes.values()) {
    if (!teamInMatch(n.match, teamId)) continue
    path.nodes.add(n.id)
    const target = model.winnerTarget.get(n.id)
    if (!target) continue
    if (teamInMatch(target.match, teamId) || n.match.result?.winnerId === teamId) {
      path.edges.add(edgeKey(n.id, target.id))
    }
  }
  return path
}

/** Partida "atual" de um time: a próxima não decidida ou, se todas acabaram, a última. */
export function currentNodeFor(model: BracketModel, teamId: ID | null | undefined): BracketNode | null {
  if (!teamId) return null
  const mine = [...model.nodes.values()].filter((n) => teamInMatch(n.match, teamId))
  if (mine.length === 0) return null
  const columnOf = (n: BracketNode) => model.roundOf.get(n.id)?.column ?? 0
  const scheduled = (n: BracketNode) => timeOf(n.match.scheduledAt) ?? Number.POSITIVE_INFINITY
  const decided = (n: BracketNode) => timeOf(n.match.result?.decidedAt) ?? timeOf(n.match.scheduledAt) ?? 0
  const open = mine
    .filter((n) => !isDoneMatch(n.match))
    .sort((a, b) => scheduled(a) - scheduled(b) || columnOf(a) - columnOf(b))
  if (open.length > 0) return open[0]
  return [...mine].sort((a, b) => decided(b) - decided(a) || columnOf(b) - columnOf(a))[0] ?? null
}

/** Partidas com resultado: o conector até a próxima já foi percorrido. */
export function isTraveled(model: BracketModel, fromId: ID): boolean {
  const n = model.nodes.get(fromId)
  return !!n && !!n.match.result?.winnerId
}
