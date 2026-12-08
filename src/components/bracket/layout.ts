/**
 * Geometria da árvore de eliminação (§5.9): cards em posição absoluta e uma camada SVG de conectores.
 * Tudo em coordenadas do "palco" (px), sem React.
 */
import type { ID } from '@/domain/types'
import { isResetConfirmed, resetNote } from './labels'
import { edgeKey, type BracketModel, type BracketNode, type BracketRound } from './model'

export interface TreeGeometry {
  /** largura do card */
  W: number
  /** altura de cada linha de time */
  ROW: number
  /** faixa de meta acima do card */
  META: number
  /** espaço vertical entre blocos */
  GAP_Y: number
  /** espaço entre colunas (onde passam os conectores) */
  GAP_X: number
  PAD_X: number
  PAD_TOP: number
  PAD_BOTTOM: number
  /** linha de rótulos de rodada (sticky) */
  HEADER: number
  /** título de seção (dupla eliminação) */
  TITLE: number
  SECTION_GAP: number
  /** espaço para legenda acima de um card avulso (3º lugar, grande final) */
  CAPTION: number
  /** espaço para a nota abaixo do reset */
  NOTE: number
  /** raio das curvas dos conectores */
  RADIUS: number
  STROKE: number
  compact: boolean
}

/** Desktop e tablet (≥ 768px). */
export const GEOMETRY_REGULAR: TreeGeometry = {
  W: 220,
  ROW: 36,
  META: 20,
  GAP_Y: 20,
  GAP_X: 56,
  PAD_X: 24,
  PAD_TOP: 16,
  PAD_BOTTOM: 24,
  HEADER: 40,
  TITLE: 44,
  SECTION_GAP: 48,
  CAPTION: 24,
  NOTE: 36,
  RADIUS: 6,
  STROKE: 2,
  compact: false,
}

/** 3xl (≥ 1920px): cards de 240px. */
export const GEOMETRY_WIDE: TreeGeometry = { ...GEOMETRY_REGULAR, W: 240 }

/** Visão geral compacta no celular (modo "Chave"): 92px, logo de 16 + tag + placar (3 colunas cabem em 360px). */
export const GEOMETRY_COMPACT: TreeGeometry = {
  W: 92,
  ROW: 26,
  META: 16,
  GAP_Y: 12,
  GAP_X: 16,
  PAD_X: 12,
  PAD_TOP: 8,
  PAD_BOTTOM: 16,
  HEADER: 32,
  TITLE: 36,
  SECTION_GAP: 24,
  CAPTION: 18,
  NOTE: 30,
  RADIUS: 4,
  STROKE: 1.5,
  compact: true,
}

export interface PlacedNode {
  node: BracketNode
  round: BracketRound
  x: number
  y: number
  /** Legenda acima do bloco (3º lugar, grande final, reset). */
  caption?: string
  /** Nota abaixo do bloco (reset). */
  note?: string
  dashed: boolean
}

export interface ColumnLabel {
  key: string
  x: number
  round: BracketRound
}

export interface PlacedSection {
  key: 'main' | 'upper' | 'lower'
  title: string | null
  top: number
  height: number
  collapsed: boolean
  /** largura da linha de rótulos (só as colunas da seção) */
  headerWidth: number
  labels: ColumnLabel[]
  rounds: BracketRound[]
}

export interface PlacedConnector {
  key: string
  from: ID
  to: ID
  d: string
}

export interface TreeLayout {
  geometry: TreeGeometry
  width: number
  height: number
  sections: PlacedSection[]
  /** Rodadas fora das seções (grande final, reset, 3º lugar na dupla), na ordem do DOM. */
  floating: BracketRound[]
  placed: Map<ID, PlacedNode>
  connectors: PlacedConnector[]
  /** largura de uma coluna (card + espaço) */
  columnWidth: number
  /** quantidade de colunas (inclui finais) */
  columns: number
}

export interface CollapsedSections {
  upper?: boolean
  lower?: boolean
}

export function cardHeight(g: TreeGeometry): number {
  return g.ROW * 2
}

export function midY(g: TreeGeometry, p: { y: number }): number {
  return p.y + g.META + g.ROW
}

/** Conector em cotovelo com cantos arredondados (feeder → próxima). */
export function elbowPath(x1: number, y1: number, x2: number, y2: number, xm: number, radius: number): string {
  if (Math.abs(y2 - y1) < 0.5) return `M ${x1} ${y1} H ${x2}`
  const dir = y2 > y1 ? 1 : -1
  const r = Math.max(0, Math.min(radius, Math.abs(y2 - y1) / 2, xm - x1, x2 - xm))
  return [
    `M ${x1} ${y1}`,
    `H ${xm - r}`,
    `Q ${xm} ${y1} ${xm} ${y1 + dir * r}`,
    `V ${y2 - dir * r}`,
    `Q ${xm} ${y2} ${xm + r} ${y2}`,
    `H ${x2}`,
  ].join(' ')
}

/**
 * Posição "virtual" de cada partida dentro da rodada, derivada de quem ela alimenta (de trás para frente).
 * Assim a chave fica alinhada mesmo se o gerador omitir partidas de bye ou compactar `position`.
 */
function virtualPositions(model: BracketModel, rounds: BracketRound[]): Map<ID, number> {
  const vp = new Map<ID, number>()
  for (let c = rounds.length - 1; c >= 0; c--) {
    const round = rounds[c]
    const next = rounds[c + 1]
    const used = new Set<number>()
    const pending: BracketNode[] = []
    for (const node of round.nodes) {
      let v: number | undefined
      const target = model.winnerTarget.get(node.id)
      if (next && target && model.roundOf.get(target.id) === next) {
        const tv = vp.get(target.id)
        if (tv != null) {
          if (next.nodes.length < round.nodes.length) {
            const feed = model.feeders.get(target.id)
            const slotIndex = feed?.B?.node.id === node.id ? 1 : 0
            v = tv * 2 + slotIndex
          } else {
            v = tv
          }
        }
      }
      if (v == null || used.has(v)) {
        pending.push(node)
        continue
      }
      used.add(v)
      vp.set(node.id, v)
    }
    // sem destino conhecido: usa `position` (se livre) ou o próximo índice livre
    for (const node of pending) {
      let v = node.match.position >= 0 && !used.has(node.match.position) ? node.match.position : node.index
      while (used.has(v)) v++
      used.add(v)
      vp.set(node.id, v)
    }
  }
  return vp
}

/** Quantas "vagas verticais" cada coluna ocupa (a última tem 1; dobra quando a rodada seguinte converge). */
function slotsPerColumn(rounds: BracketRound[], vp: Map<ID, number>, expectedFromEnd: boolean): number[] {
  const slots = new Array<number>(rounds.length).fill(1)
  for (let c = rounds.length - 1; c >= 0; c--) {
    const maxVp = Math.max(0, ...rounds[c].nodes.map((n) => vp.get(n.id) ?? 0))
    if (c === rounds.length - 1) {
      slots[c] = Math.max(1, maxVp + 1)
      continue
    }
    const converges = expectedFromEnd || rounds[c].nodes.length > rounds[c + 1].nodes.length
    slots[c] = Math.max(maxVp + 1, converges ? slots[c + 1] * 2 : slots[c + 1])
  }
  return slots
}

/** Calcula a árvore completa (simples ou dupla). */
export function layoutTree(model: BracketModel, g: TreeGeometry, collapsed: CollapsedSections = {}): TreeLayout {
  const CARD = cardHeight(g)
  const SLOT = g.META + CARD + g.GAP_Y
  const columnWidth = g.W + g.GAP_X
  const colX = (c: number) => g.PAD_X + c * columnWidth
  const placed = new Map<ID, PlacedNode>()
  const sections: PlacedSection[] = []
  const floating: BracketRound[] = []

  const place = (node: BracketNode, round: BracketRound, x: number, y: number, extra: Partial<PlacedNode> = {}) => {
    placed.set(node.id, { node, round, x, y, dashed: false, ...extra })
    return y + g.META + CARD
  }

  /** Posiciona as rodadas de uma zona; devolve a borda de baixo. */
  const placeZone = (rounds: BracketRound[], bodyTop: number, expectedFromEnd: boolean): number => {
    if (rounds.length === 0) return bodyTop
    const vp = virtualPositions(model, rounds)
    const slots = slotsPerColumn(rounds, vp, expectedFromEnd)
    const maxSlots = Math.max(...slots)
    let bottom = bodyTop
    rounds.forEach((round, c) => {
      const k = maxSlots / slots[c]
      for (const node of round.nodes) {
        const p = vp.get(node.id) ?? node.index
        const y = bodyTop + k * SLOT * p + ((k - 1) * SLOT) / 2
        bottom = Math.max(bottom, place(node, round, colX(c), y))
      }
    })
    return bottom
  }

  const headerWidthFor = (cols: number) => Math.max(0, g.PAD_X * 2 + cols * columnWidth - g.GAP_X)
  const labelsFor = (rounds: BracketRound[]): ColumnLabel[] =>
    rounds.map((round, c) => ({ key: round.key, x: colX(c), round }))

  let maxRight = 0

  if (!model.double) {
    // ───────── eliminação simples: uma seção ─────────
    const bodyTop = g.HEADER + g.PAD_TOP
    let bottom = placeZone(model.upper, bodyTop, true)
    const rounds = [...model.upper]
    if (model.third) {
      const finalRound = model.upper[model.upper.length - 1]
      const finalNode = finalRound?.nodes[0]
      const finalPlaced = finalNode ? placed.get(finalNode.id) : undefined
      const col = Math.max(0, model.upper.length - 1)
      let y = (finalPlaced ? finalPlaced.y + g.META + CARD : bodyTop) + g.GAP_Y * 2 + g.CAPTION
      for (const node of model.third.nodes) {
        bottom = Math.max(bottom, place(node, model.third, colX(col), y, { caption: model.third.name.long }))
        y += SLOT + g.CAPTION
      }
      rounds.push(model.third)
    }
    const cols = Math.max(1, model.upper.length)
    sections.push({
      key: 'main',
      title: null,
      top: 0,
      height: bottom + g.PAD_BOTTOM,
      collapsed: false,
      headerWidth: headerWidthFor(cols),
      labels: labelsFor(model.upper),
      rounds,
    })
    maxRight = headerWidthFor(cols)
  } else {
    // ───────── dupla eliminação: superior, inferior e finais à direita ─────────
    let top = 0
    const zoneSection = (key: 'upper' | 'lower', title: string, rounds: BracketRound[], expectedFromEnd: boolean) => {
      const isCollapsed = !!collapsed[key]
      const sectionTop = top
      let height = g.TITLE
      if (!isCollapsed && rounds.length > 0) {
        const bodyTop = sectionTop + g.TITLE + g.HEADER + g.PAD_TOP
        const bottom = placeZone(rounds, bodyTop, expectedFromEnd)
        height = bottom + g.PAD_BOTTOM - sectionTop
      }
      sections.push({
        key,
        title,
        top: sectionTop,
        height,
        collapsed: isCollapsed,
        headerWidth: headerWidthFor(Math.max(1, rounds.length)),
        labels: labelsFor(rounds),
        rounds,
      })
      maxRight = Math.max(maxRight, headerWidthFor(Math.max(1, rounds.length)))
      top = sectionTop + height + g.SECTION_GAP
    }
    zoneSection('upper', 'Chave superior', model.upper, true)
    zoneSection('lower', 'Chave inferior', model.lower, false)
    const sectionsBottom = top - g.SECTION_GAP

    const gfCol = Math.max(model.upper.length, model.lower.length)
    const feeds = [model.upper[model.upper.length - 1]?.nodes[0], model.lower[model.lower.length - 1]?.nodes[0]]
      .map((n) => (n ? placed.get(n.id) : undefined))
      .filter((p): p is PlacedNode => !!p)

    let gfX = colX(gfCol)
    let gfY: number
    if (feeds.length > 0) {
      const mid = feeds.reduce((s, p) => s + midY(g, p), 0) / feeds.length
      gfY = mid - g.META - g.ROW
    } else {
      // as duas chaves recolhidas: finais logo abaixo
      gfX = colX(0)
      gfY = sectionsBottom + g.SECTION_GAP + g.CAPTION
    }
    gfY = Math.max(gfY, g.CAPTION)

    let floatBottom = 0
    model.finals.forEach((round, i) => {
      const node = round.nodes[0]
      if (!node) return
      const x = gfX + i * columnWidth
      const isReset = node.reset
      const bottom = place(node, round, x, gfY, {
        caption: round.name.long,
        note: isReset ? resetNote(node.match) : undefined,
        dashed: isReset && !isResetConfirmed(node.match),
      })
      floatBottom = Math.max(floatBottom, bottom + (isReset ? g.NOTE : 0))
      maxRight = Math.max(maxRight, x + g.W + g.PAD_X)
      floating.push(round)
    })
    if (model.third) {
      let y = Math.max(floatBottom, gfY + g.META + CARD) + g.GAP_Y * 2 + g.CAPTION
      for (const node of model.third.nodes) {
        floatBottom = Math.max(floatBottom, place(node, model.third, gfX, y, { caption: model.third.name.long }))
        y += SLOT + g.CAPTION
      }
      maxRight = Math.max(maxRight, gfX + g.W + g.PAD_X)
      floating.push(model.third)
    }
    // garante altura para as finais avulsas
    const last = sections[sections.length - 1]
    const needed = floatBottom + g.PAD_BOTTOM
    const stageBottom = last.top + last.height
    if (needed > stageBottom) last.height += needed - stageBottom
  }

  // ───────── conectores (só caminho do vencedor) ─────────
  const connectors: PlacedConnector[] = []
  for (const [fromId, target] of model.winnerTarget) {
    const a = placed.get(fromId)
    const b = placed.get(target.id)
    if (!a || !b) continue
    const za = a.node.zone
    const zb = b.node.zone
    const sameZone = za === zb
    const intoFinal = zb === 'grand_final' && (za === 'upper' || za === 'lower')
    if (!sameZone && !intoFinal) continue
    if (b.x <= a.x) continue
    const x1 = a.x + g.W
    const x2 = b.x
    const xm = x2 - g.GAP_X / 2
    connectors.push({
      key: edgeKey(fromId, target.id),
      from: fromId,
      to: target.id,
      d: elbowPath(x1, midY(g, a), x2, midY(g, b), xm, g.RADIUS),
    })
  }

  const last = sections[sections.length - 1]
  const height = last ? last.top + last.height : 0
  const width = Math.max(maxRight, ...[...placed.values()].map((p) => p.x + g.W + g.PAD_X))
  const columns = Math.max(1, Math.round((width - g.PAD_X * 2 + g.GAP_X) / columnWidth))

  return { geometry: g, width, height, sections, floating, placed, connectors, columnWidth, columns }
}
