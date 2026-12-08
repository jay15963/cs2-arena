/**
 * Prazos automáticos (idempotente): abre o check-in, aplica W.O. quando o check-in fecha e
 * auto-confirma placares sem resposta. Eventos usam o horário do prazo, não o do processamento.
 */
import { appendEvent } from '../bracket/progression'
import { teamLabel } from '../db'
import { formatClock, matchHref, notifyMatchSide, scoreText } from '../notify'
import { walkoverScore } from '../score'
import { MINUTE, toIso } from '../time'
import type { Database, ID, Match } from '../types'
import type { EngineContext } from './context'
import { finalizeMatch } from './matches'

export interface DeadlineWindows {
  opensAt: number
  closesAt: number
  scheduledAt: number
}

export function checkInWindow(w: Database, m: Match): DeadlineWindows | null {
  const t = w.tournaments[m.tournamentId]
  if (!t || !m.scheduledAt) return null
  const scheduledAt = Date.parse(m.scheduledAt)
  if (!Number.isFinite(scheduledAt)) return null
  return {
    scheduledAt,
    opensAt: scheduledAt - t.checkInOpensMinutes * MINUTE,
    closesAt: scheduledAt - t.checkInClosesMinutes * MINUTE,
  }
}

/**
 * Prazo da auto-confirmação do placar: conta a partir do reporte, mas nunca antes do horário da partida
 * nem de uma reabertura de prazo (evento `rescheduled`, ex.: campeonato reativado).
 */
export function confirmDeadline(m: Pick<Match, 'scheduledAt' | 'events'>, reportAt: string, confirmMinutes: number): number {
  let base = Date.parse(reportAt)
  if (m.scheduledAt) base = Math.max(base, Date.parse(m.scheduledAt))
  for (const e of m.events) if (e.type === 'rescheduled') base = Math.max(base, Date.parse(e.at))
  return base + confirmMinutes * MINUTE
}

/** Processa os prazos de uma partida. Retorna quantas transições aplicou. */
export function processMatchDeadline(w: Database, matchId: ID, ctx: EngineContext): number {
  let changes = 0
  for (let guard = 0; guard < 4; guard++) {
    const m = w.matches[matchId]
    if (!m) return changes
    const t = w.tournaments[m.tournamentId]
    if (!t || t.deletedAt || t.status !== 'ongoing') return changes
    const now = ctx.now.getTime()

    if (m.status === 'scheduled' && m.teamAId && m.teamBId) {
      const win = checkInWindow(w, m)
      if (!win || now < win.opensAt) return changes
      const at = toIso(win.opensAt)
      w.matches[matchId] = appendEvent(
        { ...m, status: 'checkin' },
        'checkin_opened',
        `Check-in aberto. Fecha às ${formatClock(toIso(win.closesAt))}.`,
        at,
      )
      if (now < win.closesAt) {
        for (const side of ['A', 'B'] as const) {
          const opponent = side === 'A' ? m.teamBId : m.teamAId
          notifyMatchSide(w, ctx, m, side, {
            type: 'checkin_open',
            title: 'Check-in aberto',
            body: `Faça o check-in até ${formatClock(toIso(win.closesAt))} contra ${teamLabel(w, opponent)}.`,
            href: matchHref(m.id),
          })
        }
      }
      changes++
      continue
    }

    if (m.status === 'checkin') {
      const win = checkInWindow(w, m)
      if (!win || now < win.closesAt) return changes
      const at = toIso(win.closesAt)
      const a = !!m.checkIn.A
      const b = !!m.checkIn.B
      if (a && b) {
        w.matches[matchId] = appendEvent({ ...m, status: 'ready' }, 'lobby_ready', 'Os dois times fizeram check-in. Sala liberada.', at)
        changes++
        return changes
      }
      const winner: 'A' | 'B' | null = a ? 'A' : b ? 'B' : null
      const score = walkoverScore(m.bestOf, winner)
      const absent = winner === 'A' ? m.teamBId : winner === 'B' ? m.teamAId : null
      const message = winner
        ? `W.O.: ${teamLabel(w, absent)} não fez check-in a tempo.`
        : 'W.O. duplo: nenhum time fez check-in a tempo.'
      const result = finalizeMatch(
        w,
        matchId,
        {
          ...score,
          winnerId: winner === 'A' ? m.teamAId : winner === 'B' ? m.teamBId : null,
          source: 'walkover',
          decidedAt: at,
          message,
        },
        ctx,
      )
      if (result.ok) changes++
      return changes
    }

    if (m.status === 'awaiting_confirmation') {
      const side: 'A' | 'B' | null = m.reports.A && !m.reports.B ? 'A' : m.reports.B && !m.reports.A ? 'B' : null
      const report = side ? m.reports[side] : undefined
      if (!report) return changes
      const deadline = confirmDeadline(m, report.at, t.reportConfirmMinutes)
      if (now < deadline) return changes
      const at = toIso(deadline)
      w.matches[matchId] = appendEvent(
        m,
        'confirmed',
        `Placar ${scoreText(report.scoreA, report.scoreB)} confirmado automaticamente: sem resposta em ${t.reportConfirmMinutes} min.`,
        at,
      )
      const input = {
        scoreA: report.scoreA,
        scoreB: report.scoreB,
        source: 'auto_confirm' as const,
        decidedAt: at,
        matchUrl: report.matchUrl,
        ...(report.maps ? { maps: report.maps } : {}),
      }
      const result = finalizeMatch(w, matchId, input, ctx)
      if (result.ok) changes++
      return changes
    }
    return changes
  }
  return changes
}

/** Processa os prazos de todas as partidas (em cascata, até estabilizar). */
export function processDeadlines(w: Database, ctx: EngineContext): number {
  let total = 0
  for (let pass = 0; pass < 12; pass++) {
    let changes = 0
    for (const id of Object.keys(w.matches)) {
      const m = w.matches[id]
      if (!m || (m.status !== 'scheduled' && m.status !== 'checkin' && m.status !== 'awaiting_confirmation')) continue
      changes += processMatchDeadline(w, id, ctx)
    }
    total += changes
    if (changes === 0) break
  }
  return total
}
