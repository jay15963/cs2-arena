/**
 * Helpers puros das visualizações de estágio (chave, grupos, suíço, GSL).
 * Formatação de datas/números vem de `@/lib/format`; estados derivados de partida, de `@/lib/match`.
 */
import type { ID, Match } from '@/domain/types'

export type Slot = 'A' | 'B'

/** 0 → A, 25 → Z, 26 → AA… (código de partida usado em "Vencedor de C"). */
export function codeFromIndex(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export function timeOf(value: string | null | undefined): number | null {
  if (!value) return null
  const t = Date.parse(value)
  return Number.isNaN(t) ? null : t
}

/** Partida decidida por bye (avanço direto, `result.source = 'bye'`). */
export function isByeMatch(m: Match): boolean {
  if (m.result?.source === 'bye') return true
  const oneSide = (m.teamAId == null) !== (m.teamBId == null)
  return oneSide && (m.status === 'finished' || m.status === 'walkover') && m.result?.winnerId != null
}

/** Estado de repouso: a partida não muda mais. */
export function isDoneMatch(m: Match): boolean {
  return m.status === 'finished' || m.status === 'walkover' || m.status === 'cancelled' || isByeMatch(m)
}

export function teamInMatch(m: Match, teamId: ID | null | undefined): boolean {
  return !!teamId && (m.teamAId === teamId || m.teamBId === teamId)
}

/** Empate (round robin): finalizada sem vencedor e placar igual, sem W.O. */
export function isDraw(m: Match): boolean {
  return (
    m.status === 'finished' &&
    !!m.result &&
    m.result.winnerId == null &&
    m.result.source !== 'walkover' &&
    m.result.scoreA === m.result.scoreB
  )
}

export function byRoundPosition(a: Match, b: Match): number {
  return a.round - b.round || a.position - b.position
}

/** Seed (1-based) de um time no estágio, pela ordem de `participantIds`. */
export function seedOf(participantIds: ID[], teamId: ID | null | undefined): number | null {
  if (!teamId) return null
  const i = participantIds.indexOf(teamId)
  return i >= 0 ? i + 1 : null
}

/** Placar a exibir na chave/tabela: só resultado oficial (o provisório fica na sala da partida). */
export function officialScore(m: Match): { a: number; b: number } | null {
  if (!m.result || isByeMatch(m)) return null
  return { a: m.result.scoreA, b: m.result.scoreB }
}
