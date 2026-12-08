import type { ID, Match, Stage } from '../types'
import { gslGroupPositions } from './gsl'
import { isSettled, winnerOf } from './progression'
import { crossGroupSeeding } from './seeding'
import { computeStandings } from './standings'

/**
 * Times que avançam do estágio, **em ordem de seed para o próximo estágio**:
 * - suíço: quem atingiu `swissWins`, pela classificação (3-0, 3-1, 3-2...), limitado a `advancePerGroup`
 *   (o plano validado garante a conta exata; W.O. duplo pode mudá-la e a lista é cortada/completada);
 * - grupos (round robin / GSL): top N de cada grupo, cruzando grupos (1ºA × 2ºB na chave padrão);
 * - eliminação simples intermediária: vencedores da última rodada gerada, na ordem de seed original.
 * Último estágio (`advancePerGroup = 0`) e dupla eliminação não "avançam" ninguém.
 */
export function resolveAdvancement(stage: Stage, matches: readonly Match[]): ID[] {
  const perGroup = stage.config.advancePerGroup
  if (perGroup <= 0) return []
  const own = matches.filter((m) => m.stageId === stage.id)
  switch (stage.format) {
    case 'swiss': {
      const rows = computeStandings(stage, own)
      const qualified = rows.filter((r) => r.status === 'advanced').map((r) => r.teamId)
      if (qualified.length >= perGroup) return qualified.slice(0, perGroup)
      // Rede de segurança: W.O. duplo ou folga mudaram a conta do plano (validado para dar exatamente
      // `advancePerGroup`). Completa com os melhores não classificados para o próximo estágio fechar.
      const rest = rows.filter((r) => r.status !== 'advanced').map((r) => r.teamId)
      return [...qualified, ...rest.slice(0, perGroup - qualified.length)]
    }
    case 'round_robin': {
      const ranked = stage.groups.map((g) =>
        computeStandings(stage, own, g.id)
          .slice(0, perGroup)
          .map((r) => r.teamId),
      )
      return crossGroupSeeding(ranked, perGroup)
    }
    case 'gsl': {
      const ranked = stage.groups.map((g) => {
        const positions = gslGroupPositions(own.filter((m) => m.groupId === g.id))
        return [...positions.entries()]
          .filter(([, pos]) => pos <= perGroup)
          .sort((a, b) => a[1] - b[1])
          .map(([id]) => id)
      })
      return crossGroupSeeding(ranked, perGroup)
    }
    case 'single_elim': {
      const maxRound = Math.max(0, ...own.filter((m) => m.side !== 'third_place').map((m) => m.round))
      const seedIndex = (id: ID) => {
        const i = stage.participantIds.indexOf(id)
        return i < 0 ? Number.MAX_SAFE_INTEGER : i
      }
      return own
        .filter((m) => m.round === maxRound && m.side !== 'third_place' && isSettled(m))
        .map(winnerOf)
        .filter((id): id is ID => !!id)
        .sort((a, b) => seedIndex(a) - seedIndex(b))
    }
    default:
      return []
  }
}
