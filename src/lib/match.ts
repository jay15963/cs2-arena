/**
 * Estados derivados de partida para a UI (DESIGN §5.4 e Apêndice A). Funções puras: recebem a partida,
 * o time do usuário (perspectiva) e o "agora".
 */
import type { ID, Match } from '@/domain/types'

export type MatchSide = 'A' | 'B'

/** Estado visual: os status do domínio + derivados ("ao vivo", "confirme o placar"). */
export type MatchUiState =
  | 'pending'
  | 'scheduled'
  | 'checkin'
  | 'ready'
  | 'live'
  | 'awaiting_other'
  | 'awaiting_mine'
  | 'disputed'
  | 'finished'
  | 'walkover'
  | 'cancelled'

export function sideOf(match: Pick<Match, 'teamAId' | 'teamBId'>, teamId: ID | null | undefined): MatchSide | null {
  if (!teamId) return null
  if (match.teamAId === teamId) return 'A'
  if (match.teamBId === teamId) return 'B'
  return null
}

export const otherSide = (s: MatchSide): MatchSide => (s === 'A' ? 'B' : 'A')

/** "Ao vivo" = pronta e já passou do horário marcado. */
export function isLive(match: Pick<Match, 'status' | 'scheduledAt'>, now: number = Date.now()): boolean {
  return match.status === 'ready' && !!match.scheduledAt && new Date(match.scheduledAt).getTime() <= now
}

/** Quem informou o placar (o primeiro reporte, se houver). */
export function reporterSide(match: Pick<Match, 'reports'>): MatchSide | null {
  const a = match.reports.A
  const b = match.reports.B
  if (a && b) return new Date(a.at).getTime() <= new Date(b.at).getTime() ? 'A' : 'B'
  if (a) return 'A'
  if (b) return 'B'
  return null
}

export function deriveMatchState(
  match: Pick<Match, 'status' | 'scheduledAt' | 'reports' | 'teamAId' | 'teamBId'>,
  opts: { myTeamId?: ID | null; now?: number } = {},
): MatchUiState {
  const now = opts.now ?? Date.now()
  switch (match.status) {
    case 'ready':
      return isLive(match, now) ? 'live' : 'ready'
    case 'awaiting_confirmation': {
      const mine = sideOf(match, opts.myTeamId)
      const reporter = reporterSide(match)
      if (mine && reporter && reporter !== mine && !match.reports[mine]) return 'awaiting_mine'
      return 'awaiting_other'
    }
    default:
      return match.status
  }
}

/** Precisa de ação do usuário (perspectiva do time)? Check-in pendente, placar a informar/confirmar. */
export function needsMyAction(
  match: Pick<Match, 'status' | 'scheduledAt' | 'reports' | 'teamAId' | 'teamBId' | 'checkIn'>,
  myTeamId: ID | null | undefined,
  now: number = Date.now(),
): boolean {
  const mine = sideOf(match, myTeamId)
  if (!mine) return false
  if (match.status === 'checkin') return !match.checkIn[mine]
  if (match.status === 'awaiting_confirmation') return deriveMatchState(match, { myTeamId, now }) === 'awaiting_mine'
  if (match.status === 'ready') return isLive(match, now) && !match.reports[mine]
  return false
}

export type MatchOutcome = 'W' | 'L' | 'D' | 'WO_W' | 'WO_L' | null

/** Resultado do ponto de vista de um time. */
export function outcomeFor(match: Pick<Match, 'status' | 'result' | 'teamAId' | 'teamBId'>, teamId: ID): MatchOutcome {
  const side = sideOf(match, teamId)
  const r = match.result
  if (!side || !r || (match.status !== 'finished' && match.status !== 'walkover')) return null
  const wo = match.status === 'walkover' || r.source === 'walkover'
  if (r.winnerId == null) return wo ? 'WO_L' : 'D'
  const won = r.winnerId === teamId
  if (wo) return won ? 'WO_W' : 'WO_L'
  return won ? 'W' : 'L'
}

/** Lado vencedor (lista neutra: vencedor em peso, perdedor esmaecido). */
export function winnerSide(match: Pick<Match, 'result' | 'teamAId' | 'teamBId'>): MatchSide | null {
  const w = match.result?.winnerId
  if (!w) return null
  return w === match.teamAId ? 'A' : w === match.teamBId ? 'B' : null
}

/** Placar provisório (reporte aguardando confirmação/disputa) ou final. */
export function displayScore(match: Pick<Match, 'result' | 'reports' | 'status'>): {
  a: number
  b: number
  provisional: boolean
} | null {
  if (match.result) return { a: match.result.scoreA, b: match.result.scoreB, provisional: false }
  const rep = match.reports.A ?? match.reports.B
  if (rep && (match.status === 'awaiting_confirmation' || match.status === 'disputed')) {
    return { a: rep.scoreA, b: rep.scoreB, provisional: true }
  }
  return null
}

/** Momento em que o check-in fecha (W.O. depois disso). */
export function checkInClosesAt(match: Pick<Match, 'scheduledAt'>, closesMinutesBefore: number): number | null {
  if (!match.scheduledAt) return null
  return new Date(match.scheduledAt).getTime() - closesMinutesBefore * 60_000
}

/** Momento em que o check-in abre. */
export function checkInOpensAt(match: Pick<Match, 'scheduledAt'>, opensMinutesBefore: number): number | null {
  if (!match.scheduledAt) return null
  return new Date(match.scheduledAt).getTime() - opensMinutesBefore * 60_000
}

/** Prazo de auto-confirmação do placar reportado. */
export function autoConfirmAt(match: Pick<Match, 'reports'>, confirmMinutes: number): number | null {
  const side = reporterSide(match)
  const rep = side ? match.reports[side] : undefined
  return rep ? new Date(rep.at).getTime() + confirmMinutes * 60_000 : null
}

/** Valida URL http(s) (link da GamersClub é obrigatório no reporte). */
export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim())
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

/** Link da GamersClub (mesma regra do domínio, usada pelo store ao validar o reporte). */
export { isGamersClubUrl } from '@/domain/score'
