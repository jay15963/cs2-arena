/**
 * `TournamentDraft`: o que o construtor de campeonato (admin) edita — dados do campeonato mais a
 * definição dos estágios. `adminSaveTournament` cria ou atualiza a partir dele.
 */
import { validateStagePlanRange, type StagePlanValidation } from './bracket/validate'
import {
  DEFAULT_CHECKIN_CLOSES_MINUTES,
  DEFAULT_CHECKIN_OPENS_MINUTES,
  DEFAULT_PLACEMENT_POINTS,
  DEFAULT_REPORT_CONFIRM_MINUTES,
  DEFAULT_RULES,
  defaultStageConfig,
} from './constants'
import { tournamentStages } from './db'
import { DAY, toIso } from './time'
import type {
  Database,
  ID,
  ISODate,
  SeedingMethod,
  StageConfig,
  StageFormat,
  Tournament,
  TournamentStatus,
} from './types'

export interface StageDraft {
  /** Id do estágio existente (edição). Ausente = estágio novo. */
  id?: ID
  name: string
  format: StageFormat
  config: StageConfig
  seeding: SeedingMethod
  startsAt?: ISODate
}

type TournamentDraftFields = Pick<
  Tournament,
  | 'name'
  | 'description'
  | 'rules'
  | 'seasonId'
  | 'bannerColors'
  | 'tier'
  | 'region'
  | 'minTeams'
  | 'maxTeams'
  | 'minRoster'
  | 'maxRoster'
  | 'registrationOpensAt'
  | 'registrationClosesAt'
  | 'startsAt'
  | 'checkInOpensMinutes'
  | 'checkInClosesMinutes'
  | 'reportConfirmMinutes'
  | 'placementPoints'
> &
  Partial<Pick<Tournament, 'tagline' | 'bannerUrl' | 'prize' | 'prizePool' | 'minGcLevel' | 'endsAt' | 'featured'>>

export interface TournamentDraft extends TournamentDraftFields {
  /** Id do campeonato (edição). Ausente = novo campeonato. */
  id?: ID
  slug?: string
  /** Status ao salvar (padrão: `draft` para novos; mantém o atual na edição). */
  status?: TournamentStatus
  stages: StageDraft[]
}

export function stageDraft(format: StageFormat, name: string, overrides: Partial<StageConfig> = {}): StageDraft {
  return { name, format, config: defaultStageConfig(format, overrides), seeding: 'elo' }
}

/**
 * Rascunho inicial do construtor: suíço de 16 → playoffs de 8, datas a partir de `now`. O suíço 3-3
 * exige exatamente 16 times (mínimo = máximo), para não haver folgas nem classificados a mais.
 */
export function createTournamentDraft(opts: { now: Date; seasonId: ID }): TournamentDraft {
  const base = opts.now.getTime()
  const day = (n: number, hourUtc = 23) => {
    const d = new Date(base + n * DAY)
    d.setUTCHours(hourUtc, 0, 0, 0)
    return toIso(d)
  }
  return {
    name: '',
    tagline: '',
    description: '',
    rules: DEFAULT_RULES,
    seasonId: opts.seasonId,
    status: 'draft',
    bannerColors: ['#FFB21A', '#FF5A1F'],
    prize: '',
    tier: 'amateur',
    region: 'Brasil',
    minTeams: 16,
    maxTeams: 16,
    minRoster: 5,
    maxRoster: 8,
    registrationOpensAt: day(1, 15),
    registrationClosesAt: day(12),
    startsAt: day(14),
    checkInOpensMinutes: DEFAULT_CHECKIN_OPENS_MINUTES,
    checkInClosesMinutes: DEFAULT_CHECKIN_CLOSES_MINUTES,
    reportConfirmMinutes: DEFAULT_REPORT_CONFIRM_MINUTES,
    placementPoints: DEFAULT_PLACEMENT_POINTS.map((p) => ({ ...p })),
    featured: false,
    stages: [
      stageDraft('swiss', 'Fase suíça', { bestOf: 1, advancePerGroup: 8 }),
      { ...stageDraft('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 3 }), seeding: 'previous_stage' },
    ],
  }
}

/** Rascunho a partir de um campeonato existente (modo edição do construtor). */
export function tournamentToDraft(db: Pick<Database, 'tournaments' | 'stages'>, tournamentId: ID): TournamentDraft | undefined {
  const t = db.tournaments[tournamentId]
  if (!t) return undefined
  const draft: TournamentDraft = {
    id: t.id,
    slug: t.slug,
    status: t.status,
    name: t.name,
    description: t.description,
    rules: t.rules,
    seasonId: t.seasonId,
    bannerColors: [...t.bannerColors] as [string, string],
    tier: t.tier,
    region: t.region,
    minTeams: t.minTeams,
    maxTeams: t.maxTeams,
    minRoster: t.minRoster,
    maxRoster: t.maxRoster,
    registrationOpensAt: t.registrationOpensAt,
    registrationClosesAt: t.registrationClosesAt,
    startsAt: t.startsAt,
    checkInOpensMinutes: t.checkInOpensMinutes,
    checkInClosesMinutes: t.checkInClosesMinutes,
    reportConfirmMinutes: t.reportConfirmMinutes,
    placementPoints: t.placementPoints.map((p) => ({ ...p })),
    stages: tournamentStages(db, t.id).map((s) => {
      const sd: StageDraft = { id: s.id, name: s.name, format: s.format, config: { ...s.config }, seeding: s.seeding }
      if (s.startsAt) sd.startsAt = s.startsAt
      return sd
    }),
  }
  if (t.tagline != null) draft.tagline = t.tagline
  if (t.bannerUrl != null) draft.bannerUrl = t.bannerUrl
  if (t.prize != null) draft.prize = t.prize
  if (t.prizePool != null) draft.prizePool = t.prizePool
  if (t.minGcLevel != null) draft.minGcLevel = t.minGcLevel
  if (t.endsAt != null) draft.endsAt = t.endsAt
  if (t.featured != null) draft.featured = t.featured
  return draft
}

export interface DraftValidation {
  ok: boolean
  /** Erros que impedem salvar/publicar. */
  errors: string[]
  stagePlan: StagePlanValidation
}

/**
 * Valida o rascunho. Rascunhos (`publishing = false`) só exigem nome e datas coerentes; para publicar
 * (abrir inscrições) o plano de estágios não pode ter erros.
 */
export function validateTournamentDraft(draft: TournamentDraft, opts: { publishing: boolean }): DraftValidation {
  const errors: string[] = []
  const name = draft.name.trim()
  if (name.length < 3) errors.push('Dê um nome ao campeonato (pelo menos 3 caracteres).')
  if (name.length > 60) errors.push('O nome do campeonato pode ter até 60 caracteres.')
  const opens = Date.parse(draft.registrationOpensAt)
  const closes = Date.parse(draft.registrationClosesAt)
  const starts = Date.parse(draft.startsAt)
  if (![opens, closes, starts].every(Number.isFinite)) errors.push('Preencha as datas de inscrição e de início.')
  else {
    if (closes <= opens) errors.push('O fim das inscrições precisa ser depois da abertura.')
    if (starts < closes) errors.push('O campeonato precisa começar depois do fim das inscrições.')
  }
  if (!Number.isInteger(draft.minTeams) || draft.minTeams < 2) errors.push('O mínimo de times é 2.')
  if (!Number.isInteger(draft.maxTeams) || draft.maxTeams < draft.minTeams) {
    errors.push('O máximo de times precisa ser maior ou igual ao mínimo.')
  }
  if (draft.maxTeams > 128) errors.push('O máximo de times é 128.')
  if (draft.minRoster < 5) errors.push('O elenco mínimo é de 5 jogadores.')
  if (draft.maxRoster < draft.minRoster) errors.push('O elenco máximo precisa ser maior ou igual ao mínimo.')
  if (draft.checkInOpensMinutes <= draft.checkInClosesMinutes) {
    errors.push('O check-in precisa abrir antes de fechar (abertura com mais minutos de antecedência).')
  }
  if (draft.checkInClosesMinutes < 0) errors.push('O fechamento do check-in não pode ser negativo.')
  if (draft.reportConfirmMinutes < 5) errors.push('Dê pelo menos 5 minutos para o adversário confirmar o placar.')
  const points = [...draft.placementPoints].sort((a, b) => a.from - b.from)
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (!p) continue
    if (p.from < 1 || p.to < p.from || p.points < 0) {
      errors.push('Revise a tabela de pontos: faixas de colocação e pontos precisam ser positivos.')
      break
    }
    const prev = points[i - 1]
    if (prev && p.from <= prev.to) {
      errors.push('Revise a tabela de pontos: há faixas de colocação sobrepostas.')
      break
    }
  }
  const stagePlan = validateStagePlanRange(draft.stages, draft.minTeams, draft.maxTeams)
  if (opts.publishing && !stagePlan.ok) errors.push('Corrija os erros dos estágios antes de publicar.')
  if (!draft.stages.length) errors.push('Adicione pelo menos um estágio.')
  return { ok: errors.length === 0, errors, stagePlan }
}
