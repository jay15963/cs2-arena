/**
 * GSL (grupo de 4, dupla eliminação curta): Abertura (1×4 e 2×3) → Vencedores e Eliminação → Decisiva.
 * 1º = vencedor do jogo dos Vencedores; 2º = vencedor da Decisiva; 3º = perdedor da Decisiva;
 * 4º = perdedor da Eliminação.
 */
import type { ID, Match, Stage, StageGroup } from '../types'
import { createMatch, defaultAt, linkLoser, linkWinner, slotTime, toIndex, type GenerateOptions } from './factory'
import { gslLabel } from './labels'
import { isSettled, loserOf, resolveByes, winnerOf } from './progression'

export function generateGsl(stage: Stage, groups: readonly StageGroup[], opts: GenerateOptions = {}): Match[] {
  const cfg = stage.config
  const bestOf = opts.bestOf ?? cfg.bestOf
  const startsAt = opts.startsAt !== undefined ? opts.startsAt : (stage.startsAt ?? null)
  const interval = opts.intervalMinutes ?? cfg.roundIntervalMinutes
  const all: Match[] = []

  groups.forEach((group, gi) => {
    const t = (i: number): ID | null => group.teamIds[i] ?? null
    const base = { groupId: group.id, bestOf }
    const openingA = createMatch(stage, {
      ...base,
      key: `g${gi}_oa`,
      round: 1,
      position: 0,
      side: 'upper',
      label: gslLabel(group.name, 'openingA'),
      teamAId: t(0),
      teamBId: t(3),
      sourceA: { type: 'seed', seed: 1, groupId: group.id },
      sourceB: { type: 'seed', seed: 4, groupId: group.id },
      scheduledAt: slotTime(startsAt, 0, interval),
    })
    const openingB = createMatch(stage, {
      ...base,
      key: `g${gi}_ob`,
      round: 1,
      position: 1,
      side: 'upper',
      label: gslLabel(group.name, 'openingB'),
      teamAId: t(1),
      teamBId: t(2),
      sourceA: { type: 'seed', seed: 2, groupId: group.id },
      sourceB: { type: 'seed', seed: 3, groupId: group.id },
      scheduledAt: slotTime(startsAt, 0, interval),
    })
    const winners = createMatch(stage, {
      ...base,
      key: `g${gi}_w`,
      round: 2,
      position: 0,
      side: 'upper',
      label: gslLabel(group.name, 'winners'),
      scheduledAt: slotTime(startsAt, 1, interval),
    })
    const elimination = createMatch(stage, {
      ...base,
      key: `g${gi}_e`,
      round: 2,
      position: 1,
      side: 'lower',
      label: gslLabel(group.name, 'elimination'),
      scheduledAt: slotTime(startsAt, 1, interval),
    })
    const decider = createMatch(stage, {
      ...base,
      key: `g${gi}_d`,
      round: 3,
      position: 0,
      side: 'lower',
      label: gslLabel(group.name, 'decider'),
      scheduledAt: slotTime(startsAt, 2, interval),
    })
    linkWinner(openingA, winners, 'A')
    linkWinner(openingB, winners, 'B')
    linkLoser(openingA, elimination, 'A')
    linkLoser(openingB, elimination, 'B')
    linkLoser(winners, decider, 'A')
    linkWinner(elimination, decider, 'B')
    all.push(openingA, openingB, winners, elimination, decider)
  })

  const index = toIndex(all)
  resolveByes(
    index,
    all.map((m) => m.id),
    defaultAt(opts, stage),
  )
  return all.map((m) => index[m.id] as Match)
}

export type GslPhase = 'openingA' | 'openingB' | 'winners' | 'elimination' | 'decider'

export function gslPhaseOf(m: Pick<Match, 'round' | 'position' | 'side'>): GslPhase {
  if (m.round === 1) return m.position === 0 ? 'openingA' : 'openingB'
  if (m.round === 2) return m.side === 'lower' ? 'elimination' : 'winners'
  return 'decider'
}

/** Posições definidas no grupo GSL até agora (1º..4º). Times ainda sem posição não aparecem. */
export function gslGroupPositions(groupMatches: readonly Match[]): Map<ID, number> {
  const positions = new Map<ID, number>()
  const byPhase = new Map<GslPhase, Match>()
  for (const m of groupMatches) byPhase.set(gslPhaseOf(m), m)
  const winners = byPhase.get('winners')
  const elimination = byPhase.get('elimination')
  const decider = byPhase.get('decider')
  if (winners && isSettled(winners)) {
    const w = winnerOf(winners)
    if (w) positions.set(w, 1)
  }
  if (decider && isSettled(decider)) {
    const w = winnerOf(decider)
    const l = loserOf(decider)
    if (w) positions.set(w, 2)
    if (l) positions.set(l, 3)
  }
  if (elimination && isSettled(elimination)) {
    const l = loserOf(elimination)
    if (l) positions.set(l, 4)
  }
  // W.O. duplo decidido pelo admin elimina os dois: 3º (Vencedores/Decisiva) ou 4º (Abertura/Eliminação)
  for (const [phase, m] of byPhase) {
    if (!isSettled(m) || !m.result || m.result.source === 'bye' || m.result.winnerId !== null) continue
    if (!m.teamAId || !m.teamBId) continue
    const pos = phase === 'winners' || phase === 'decider' ? 3 : 4
    for (const id of [m.teamAId, m.teamBId]) if (!positions.has(id)) positions.set(id, pos)
  }
  return positions
}
