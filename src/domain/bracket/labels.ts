/** Rótulos pt-BR gravados em `Match.label`. */

/** Nome da rodada de eliminação pela quantidade de partidas na rodada. */
export function eliminationRoundLabel(matchesInRound: number, round: number): string {
  switch (matchesInRound) {
    case 1:
      return 'Final'
    case 2:
      return 'Semifinal'
    case 4:
      return 'Quartas de final'
    case 8:
      return 'Oitavas de final'
    case 16:
      return '16 avos de final'
    case 32:
      return '32 avos de final'
    default:
      return `Rodada ${round}`
  }
}

export function upperBracketLabel(round: number, totalRounds: number): string {
  return round === totalRounds ? 'Chave superior — Final' : `Chave superior — R${round}`
}

export function lowerBracketLabel(round: number, totalRounds: number): string {
  return round === totalRounds ? 'Chave inferior — Final' : `Chave inferior — R${round}`
}

export const GRAND_FINAL_LABEL = 'Grande final'
export const GRAND_FINAL_RESET_LABEL = 'Grande final (reset)'
export const THIRD_PLACE_LABEL = 'Disputa de 3º lugar'

export function roundRobinLabel(groupName: string | undefined, round: number): string {
  return groupName ? `${groupName} · Rodada ${round}` : `Rodada ${round}`
}

/**
 * "Rodada 3 · 1-1"; quando os recordes diferem (time flutuando de grupo), mostra os dois:
 * "Rodada 4 · 2-1 x 1-2".
 */
export function swissLabel(
  round: number,
  wins: number,
  losses: number,
  opponent?: { wins: number; losses: number },
): string {
  const own = `${wins}-${losses}`
  if (!opponent || (opponent.wins === wins && opponent.losses === losses)) return `Rodada ${round} · ${own}`
  return `Rodada ${round} · ${own} x ${opponent.wins}-${opponent.losses}`
}

export const GSL_LABELS = {
  openingA: 'Abertura',
  openingB: 'Abertura',
  winners: 'Vencedores',
  elimination: 'Eliminação',
  decider: 'Decisiva',
} as const

export function gslLabel(groupName: string, phase: keyof typeof GSL_LABELS): string {
  return `${groupName} · ${GSL_LABELS[phase]}`
}
