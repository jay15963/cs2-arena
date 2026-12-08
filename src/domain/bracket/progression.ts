/**
 * Progressão da chave sobre um índice de partidas (`Record<ID, Match>`): estados de vaga, colocação de
 * vencedor/perdedor no próximo jogo, byes automáticos e o reset da grande final.
 * Funções puras sobre o índice recebido (substituem entidades, nunca alteram no lugar).
 */
import type { ID, ISODate, Match, MatchEvent, MatchEventType, MatchResult } from '../types'

export type MatchIndex = Record<ID, Match>
export type Slot = 'A' | 'B'
/** `team`: time definido · `pending`: aguardando outra partida · `empty`: não virá ninguém (bye). */
export type SlotState = 'team' | 'pending' | 'empty'

export interface ProgressionHooks {
  /** Chamado quando a partida passa a ter os dois times. Pode devolver a partida ajustada (agenda, eventos). */
  onBothTeamsKnown?(match: Match): Match
}

const CLOSED_STATUSES = new Set<Match['status']>(['finished', 'walkover', 'cancelled'])

/**
 * W.O. duplo em chave (ninguém fez check-in) aguarda decisão do admin: não propaga até ele decidir
 * (vencedor ou eliminação dos dois com `decidedBy`).
 */
export function needsAdminDecision(m: Match): boolean {
  return (
    m.status === 'walkover' &&
    !!m.result &&
    m.result.winnerId === null &&
    !m.result.decidedBy &&
    (m.side != null || m.nextMatchId != null)
  )
}

/** A partida tem desfecho definitivo (resultado, W.O., bye ou cancelada). */
export function isSettled(m: Match): boolean {
  return CLOSED_STATUSES.has(m.status) && !needsAdminDecision(m)
}

export function isByeResult(m: Match): boolean {
  return m.result?.source === 'bye'
}

/** Partida jogável: os dois times definidos e ainda sem desfecho. */
export function isPlayable(m: Match): boolean {
  return !!m.teamAId && !!m.teamBId && !CLOSED_STATUSES.has(m.status)
}

export function winnerOf(m: Match): ID | null {
  return m.result?.winnerId ?? null
}

export function loserOf(m: Match): ID | null {
  const w = m.result?.winnerId
  if (!w || !m.teamAId || !m.teamBId) return null
  return w === m.teamAId ? m.teamBId : m.teamAId
}

export function slotState(index: MatchIndex, m: Match, slot: Slot): SlotState {
  const teamId = slot === 'A' ? m.teamAId : m.teamBId
  if (teamId) return 'team'
  const source = slot === 'A' ? m.sourceA : m.sourceB
  if (!source || source.type === 'seed') return 'empty'
  if (source.type === 'group') return 'pending'
  const from = source.matchId ? index[source.matchId] : undefined
  if (!from) return 'empty'
  return isSettled(from) ? 'empty' : 'pending'
}

/** Nova partida com um evento a mais na linha do tempo. */
export function appendEvent(
  m: Match,
  type: MatchEventType,
  message: string,
  at: ISODate,
  extra: { actorId?: ID; teamId?: ID } = {},
): Match {
  const event: MatchEvent = { id: `ev_${m.id}_${m.events.length + 1}`, type, at, message }
  if (extra.actorId) event.actorId = extra.actorId
  if (extra.teamId) event.teamId = extra.teamId
  return { ...m, events: [...m.events, event] }
}

/** Coloca (ou troca) um time numa vaga. Com os dois times, a partida vira `scheduled`. */
export function placeTeam(index: MatchIndex, matchId: ID, slot: Slot, teamId: ID | null, hooks: ProgressionHooks = {}): void {
  const m = index[matchId]
  if (!m) return
  const current = slot === 'A' ? m.teamAId : m.teamBId
  if (current === teamId) return
  let next: Match =
    slot === 'A'
      ? { ...m, teamAId: teamId, checkIn: { ...m.checkIn, A: null } }
      : { ...m, teamBId: teamId, checkIn: { ...m.checkIn, B: null } }
  if (next.teamAId && next.teamBId) {
    if (next.status === 'pending') next.status = 'scheduled'
    next.lobby = { ...next.lobby, hostTeamId: next.teamAId }
    index[matchId] = next
    if (hooks.onBothTeamsKnown) index[matchId] = hooks.onBothTeamsKnown(next)
  } else {
    if (!CLOSED_STATUSES.has(next.status)) next = { ...next, status: 'pending' }
    next.lobby = { ...next.lobby, hostTeamId: null }
    index[matchId] = next
  }
}

/** Leva vencedor e perdedor da partida decidida para as próximas. */
export function propagate(index: MatchIndex, matchId: ID, hooks: ProgressionHooks = {}): void {
  const m = index[matchId]
  if (!m || !isSettled(m)) return
  const winner = winnerOf(m)
  const loser = loserOf(m)
  // Grande final: o reset só existe se o time da chave inferior (B) vencer.
  if (m.side === 'grand_final' && m.round === 1 && winner && winner === m.teamAId) {
    if (m.nextMatchId) {
      placeTeam(index, m.nextMatchId, m.nextMatchSlot ?? 'A', null, hooks)
      placeTeam(index, m.nextMatchId, m.loserNextMatchSlot ?? 'B', null, hooks)
    }
    return
  }
  if (m.nextMatchId) placeTeam(index, m.nextMatchId, m.nextMatchSlot ?? 'A', winner, hooks)
  if (m.loserNextMatchId) placeTeam(index, m.loserNextMatchId, m.loserNextMatchSlot ?? 'A', loser, hooks)
}

function byeResult(winnerId: ID | null, at: ISODate): MatchResult {
  return { scoreA: 0, scoreB: 0, winnerId, source: 'bye', decidedAt: at }
}

/**
 * Resolve byes em cascata: vaga com time × vaga vazia → avanço direto (`source: 'bye'`);
 * duas vagas vazias → partida cancelada. Retorna os ids resolvidos.
 */
export function resolveByes(index: MatchIndex, matchIds: readonly ID[], at: ISODate, hooks: ProgressionHooks = {}): ID[] {
  const resolved: ID[] = []
  let changed = true
  let guard = 0
  while (changed && guard++ < 64) {
    changed = false
    for (const id of matchIds) {
      const m = index[id]
      if (!m || m.status !== 'pending') continue
      const a = slotState(index, m, 'A')
      const b = slotState(index, m, 'B')
      if (a === 'pending' || b === 'pending' || (a === 'team' && b === 'team')) continue
      if (a === 'empty' && b === 'empty') {
        const message =
          m.side === 'grand_final' && m.round === 2
            ? 'O reset da grande final não foi necessário: o time da chave superior venceu.'
            : 'Partida sem times: não será disputada.'
        index[id] = appendEvent({ ...m, status: 'cancelled', result: byeResult(null, at) }, 'finished', message, at)
      } else {
        const winner = a === 'team' ? m.teamAId : m.teamBId
        index[id] = appendEvent(
          { ...m, status: 'finished', result: byeResult(winner, at) },
          'finished',
          'Avanço direto: sem adversário nesta rodada (bye).',
          at,
          winner ? { teamId: winner } : {},
        )
        propagate(index, id, hooks)
      }
      resolved.push(id)
      changed = true
    }
  }
  return resolved
}

/** Partidas que dependem do resultado de `matchId` (vencedor/perdedor). */
export function downstreamOf(index: MatchIndex, matchId: ID): Match[] {
  const m = index[matchId]
  if (!m) return []
  const ids = [m.nextMatchId, m.loserNextMatchId].filter((x): x is ID => !!x)
  return [...new Set(ids)].map((id) => index[id]).filter((x): x is Match => !!x)
}
