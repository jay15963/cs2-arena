import { teamName } from '../db'
import { appendEvent, type ProgressionHooks } from '../bracket/progression'
import { formatMatchDate, matchHref, notifyMatchSide } from '../notify'
import { MINUTE, roundUpMinutes, toIso } from '../time'
import type { Database, Match } from '../types'
import type { EngineContext } from './context'

/** Antecedência mínima ao (re)agendar uma partida que acabou de ter os dois times definidos. */
export function earliestStart(w: Database, match: Pick<Match, 'tournamentId'>, ctx: EngineContext): Date {
  const t = w.tournaments[match.tournamentId]
  const lead = Math.max(t?.checkInOpensMinutes ?? 30, 15) + 10
  return roundUpMinutes(ctx.now.getTime() + lead * MINUTE, 5)
}

/**
 * Ganchos do motor para a progressão da chave: quando uma partida passa a ter os dois times,
 * garante um horário viável (sem cair num check-in já fechado), registra o evento e avisa os elencos.
 */
export function engineHooks(w: Database, ctx: EngineContext): ProgressionHooks {
  return {
    onBothTeamsKnown(m) {
      let next: Match = m
      const t = w.tournaments[m.tournamentId]
      const closeLead = (t?.checkInClosesMinutes ?? 5) * MINUTE
      const scheduled = m.scheduledAt ? Date.parse(m.scheduledAt) : Number.NaN
      if (!Number.isFinite(scheduled) || scheduled - closeLead < ctx.now.getTime() + 10 * MINUTE) {
        next = { ...next, scheduledAt: toIso(earliestStart(w, m, ctx)) }
      }
      next = appendEvent(
        next,
        'scheduled',
        `Confronto definido: ${teamName(w, next.teamAId)} x ${teamName(w, next.teamBId)}.`,
        ctx.now.toISOString(),
      )
      if (t) {
        for (const side of ['A', 'B'] as const) {
          const opponent = side === 'A' ? next.teamBId : next.teamAId
          notifyMatchSide(w, ctx, next, side, {
            type: 'match_scheduled',
            title: 'Partida marcada',
            body: `${t.name} · vs ${w.teams[opponent ?? '']?.tag ?? 'adversário'} · ${formatMatchDate(next.scheduledAt)}`,
            href: matchHref(next.id),
          })
        }
      }
      return next
    },
  }
}
