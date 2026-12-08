import type { PlacementPoints, RosterSlot, StageConfig, StageFormat } from './types'

/** Pontos de temporada por colocação final (SPEC): 1º 1000, 2º 700, 3º-4º 450, 5º-8º 250, 9º-16º 100, demais 25. */
export const DEFAULT_PLACEMENT_POINTS: PlacementPoints[] = [
  { from: 1, to: 1, points: 1000 },
  { from: 2, to: 2, points: 700 },
  { from: 3, to: 4, points: 450 },
  { from: 5, to: 8, points: 250 },
  { from: 9, to: 16, points: 100 },
  { from: 17, to: 999, points: 25 },
]

/** Vagas do elenco: até 5 titulares, 2 reservas e 1 coach. */
export const ROSTER_SLOT_LIMITS: Record<RosterSlot, number> = { starter: 5, reserve: 2, coach: 1 }
export const MAX_TEAM_MEMBERS = ROSTER_SLOT_LIMITS.starter + ROSTER_SLOT_LIMITS.reserve + ROSTER_SLOT_LIMITS.coach
/** Jogadores mínimos (sem contar o coach) para inscrever um time. */
export const MIN_PLAYERS_TO_REGISTER = 5

export const DEFAULT_CHECKIN_OPENS_MINUTES = 30
export const DEFAULT_CHECKIN_CLOSES_MINUTES = 5
export const DEFAULT_REPORT_CONFIRM_MINUTES = 60

/** Limite de notificações guardadas por usuário (as mais antigas já lidas saem primeiro). */
export const MAX_NOTIFICATIONS_PER_USER = 100
export const MAX_AUDIT_ENTRIES = 2000

export const GC_LEVEL_MIN = 1
export const GC_LEVEL_MAX = 21

export const TEAM_TAG_PATTERN = /^[A-Z0-9]{2,5}$/
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

/** Configuração padrão de um estágio por formato (usada pelo construtor e pelo seed). */
export function defaultStageConfig(format: StageFormat, overrides: Partial<StageConfig> = {}): StageConfig {
  const base: StageConfig = (() => {
    switch (format) {
      case 'single_elim':
        return { groups: 1, bestOf: 3, finalBestOf: 3, advancePerGroup: 0, thirdPlaceMatch: false, roundIntervalMinutes: 120 }
      case 'double_elim':
        return { groups: 1, bestOf: 3, finalBestOf: 5, advancePerGroup: 0, grandFinalReset: true, roundIntervalMinutes: 120 }
      case 'round_robin':
        return { groups: 4, bestOf: 1, advancePerGroup: 2, doubleRoundRobin: false, roundIntervalMinutes: 1440 }
      case 'swiss':
        return { groups: 1, bestOf: 1, advancePerGroup: 8, swissWins: 3, swissLosses: 3, roundIntervalMinutes: 180 }
      case 'gsl':
        return { groups: 4, bestOf: 1, advancePerGroup: 2, roundIntervalMinutes: 180 }
    }
  })()
  return { ...base, ...overrides }
}

/** Formatos que formam chave (o W.O. duplo aguarda decisão do admin). */
export function isEliminationFormat(format: StageFormat): boolean {
  return format === 'single_elim' || format === 'double_elim' || format === 'gsl'
}

export const DEFAULT_RULES = [
  '1. Partidas na GamersClub, servidor 128 tick, configuração oficial do campeonato.',
  '2. Check-in obrigatório na sala da partida dentro da janela indicada. Sem check-in, o time perde por W.O.',
  '3. O time anfitrião (o primeiro da chave) cria a sala na GamersClub e cola o link na sala da partida.',
  '4. Escolha de mapas: veto alternado começando pelo time de menor seed. MD1 termina no último mapa restante.',
  '5. Ao fim da partida, um capitão informa o placar com o link da partida na GamersClub; o outro confirma ou contesta.',
  '6. Sem resposta do adversário no prazo, o placar é confirmado automaticamente.',
  '7. Em caso de disputa, a prova é o link da partida na GamersClub. A decisão da organização é final.',
  '8. Elenco travado durante o campeonato: só jogadores inscritos podem atuar.',
  '9. Proibido uso de cheats, scripts, macros ou contas de terceiros. Punição: banimento do time.',
  '10. Respeito acima de tudo: ofensas no chat ou em comunicação geram advertência ou desclassificação.',
].join('\n')
