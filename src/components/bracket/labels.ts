/**
 * Textos pt-BR das visualizações de estágio: nomes de rodada, frases de status e resumo do estágio.
 * Rótulos genéricos (formato, MD, status) vêm de `@/lib/labels` para o app inteiro falar igual.
 */
import type { Match, Stage } from '@/domain/types'
import { formatDateTimeAccessible, plural } from '@/lib/format'
import { bestOfLabel, bestOfLongLabel, roundName, stageFormatLabel } from '@/lib/labels'
import { isLive } from '@/lib/match'
import { isByeMatch } from './utils'

/* ───────────────────────── Nomes de rodada (§5.9) ───────────────────────── */

export interface RoundName {
  long: string
  short: string
}

/** Nome pela quantidade de partidas da rodada (chave superior / eliminação simples). */
export function roundNameByMatches(matchesInRound: number, roundNumber: number): RoundName {
  return {
    long: roundName(matchesInRound, roundNumber),
    short: roundName(matchesInRound, roundNumber, true),
  }
}

export const GRAND_FINAL_NAME: RoundName = { long: 'Grande final', short: 'GF' }
export const GRAND_FINAL_RESET_NAME: RoundName = { long: 'Grande final (reset)', short: 'Reset' }
export const THIRD_PLACE_NAME: RoundName = { long: 'Disputa de 3º lugar', short: '3º lugar' }

/** Rótulo que cabe na coluna: o longo se couber, senão o curto. */
export function fitRoundName(name: RoundName, maxChars = 18): string {
  return name.long.length <= maxChars ? name.long : name.short
}

/* ───────────────────────── Status de partida ───────────────────────── */

/** Frase para leitores de tela ("finalizada", "ao vivo"…), usada no `aria-label` do card. */
export function matchStatusPhrase(m: Match, now: number): string {
  if (isByeMatch(m)) return 'avanço direto, sem adversário'
  switch (m.status) {
    case 'pending':
      return 'a definir'
    case 'scheduled':
      return m.scheduledAt ? `agendada para ${formatDateTimeAccessible(m.scheduledAt)}` : 'agendada'
    case 'checkin':
      return 'check-in aberto'
    case 'ready':
      return isLive(m, now) ? 'ao vivo' : 'pronta para jogar'
    case 'awaiting_confirmation':
      return 'aguardando confirmação do placar'
    case 'disputed':
      return 'em disputa'
    case 'finished':
      return 'finalizada'
    case 'walkover':
      return m.result?.winnerId ? 'vitória por W.O.' : 'duplo W.O.'
    case 'cancelled':
      return 'cancelada'
  }
}

/* ───────────────────────── Resumo do estágio ───────────────────────── */

export function stageTeamCount(stage: Stage): number {
  if (stage.participantIds.length > 0) return stage.participantIds.length
  return stage.groups.reduce((sum, g) => sum + g.teamIds.length, 0)
}

/** "8 avançam", "2 avançam por grupo", "Define o campeão". */
export function stageAdvanceText(stage: Stage): string {
  const n = stage.config.advancePerGroup
  if (n <= 0) return 'Define o campeão'
  const verb = n === 1 ? 'avança' : 'avançam'
  const perGroup = (stage.format === 'round_robin' || stage.format === 'gsl') && stage.config.groups > 1
  return perGroup ? `${n} ${verb} por grupo` : `${n} ${verb}`
}

export interface StageSummaryPart {
  key: 'teams' | 'format' | 'groups' | 'bestOf' | 'finalBestOf' | 'advance' | 'extra'
  text: string
  /** Texto completo para `<abbr title>` (MD1 → "Melhor de 1"). */
  title?: string
}

export interface StageSummaryOptions {
  /** Quantidade de times quando o estágio ainda não tem participantes (ex.: playoffs pendentes). */
  teamCount?: number
  /** Inclui detalhes (ida e volta, 3º lugar, reset, vitórias para classificar). */
  detailed?: boolean
}

/** Partes do resumo: "16 times · Suíço · MD1 · 8 avançam". */
export function stageSummaryParts(stage: Stage, options: StageSummaryOptions = {}): StageSummaryPart[] {
  const parts: StageSummaryPart[] = []
  const { config } = stage
  const count = stageTeamCount(stage) || options.teamCount || 0
  if (count > 0) parts.push({ key: 'teams', text: plural(count, 'time', 'times') })
  parts.push({ key: 'format', text: stageFormatLabel[stage.format] })
  if ((stage.format === 'round_robin' || stage.format === 'gsl') && config.groups > 1) {
    const perGroup = count > 0 && count % config.groups === 0 ? count / config.groups : null
    parts.push({
      key: 'groups',
      text: perGroup ? `${config.groups} grupos de ${perGroup}` : plural(config.groups, 'grupo', 'grupos'),
    })
  }
  parts.push({ key: 'bestOf', text: bestOfLabel(config.bestOf), title: bestOfLongLabel(config.bestOf) })
  if (config.finalBestOf && config.finalBestOf !== config.bestOf) {
    parts.push({
      key: 'finalBestOf',
      text: `final ${bestOfLabel(config.finalBestOf)}`,
      title: `Final em ${bestOfLongLabel(config.finalBestOf).toLowerCase()}`,
    })
  }
  parts.push({ key: 'advance', text: stageAdvanceText(stage) })
  if (options.detailed) {
    if (stage.format === 'round_robin' && config.doubleRoundRobin) parts.push({ key: 'extra', text: 'ida e volta' })
    if (stage.format === 'swiss') {
      const w = config.swissWins ?? 3
      const l = config.swissLosses ?? 3
      parts.push({ key: 'extra', text: `${plural(w, 'vitória', 'vitórias')} ${w === 1 ? 'classifica' : 'classificam'}` })
      parts.push({ key: 'extra', text: `${plural(l, 'derrota', 'derrotas')} ${l === 1 ? 'elimina' : 'eliminam'}` })
    }
    if (stage.format === 'single_elim' && config.thirdPlaceMatch) parts.push({ key: 'extra', text: 'disputa de 3º lugar' })
    if (stage.format === 'double_elim' && config.grandFinalReset) parts.push({ key: 'extra', text: 'grande final com reset' })
  }
  return parts
}

/** Texto corrido do resumo, com " · " entre as partes. */
export function stageSummaryText(stage: Stage, options?: StageSummaryOptions): string {
  return stageSummaryParts(stage, options)
    .map((p) => p.text)
    .join(' · ')
}

/** O reset da grande final já está confirmado (o time da chave inferior venceu a primeira partida). */
export function isResetConfirmed(m: Match): boolean {
  return (!!m.teamAId && !!m.teamBId) || (m.status !== 'pending' && m.status !== 'cancelled')
}

/** Nota sob o reset da grande final, conforme o momento. */
export function resetNote(m: Match): string {
  if (m.status === 'cancelled') return 'Não foi necessária: o time da chave superior venceu a grande final.'
  if (isResetConfirmed(m)) return 'Disputada porque o time da chave inferior venceu a grande final.'
  return 'Só acontece se o time da chave inferior vencer a grande final.'
}
