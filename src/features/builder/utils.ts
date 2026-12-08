import { defaultStageConfig, stageDraft, type StageDraft, type TournamentDraft } from '@/domain'
import type { StageFormat, Tournament } from '@/domain/types'

/** ISO → valor de `<input type="datetime-local">` no fuso local. */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Valor de `datetime-local` → ISO (UTC). Vazio/inválido vira string vazia. */
export function localInputToIso(value: string): string {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

export const BANNER_SWATCHES: [string, string][] = [
  ['#FFB21A', '#FF5A1F'],
  ['#FF5A1F', '#E11D48'],
  ['#F43F5E', '#7C3AED'],
  ['#8B5CF6', '#2563EB'],
  ['#3B82F6', '#06B6D4'],
  ['#10B981', '#0EA5E9'],
  ['#22C55E', '#EAB308'],
  ['#64748B', '#0F172A'],
]

export interface StagePreset {
  key: string
  label: string
  description: string
  minTeams: number
  maxTeams: number
  stages: () => StageDraft[]
}

export const STAGE_PRESETS: StagePreset[] = [
  {
    key: 'major',
    label: 'Major: Suíço → Playoffs',
    description: '16 times no suíço 3-3, os 8 classificados vão para playoffs MD3.',
    minTeams: 16,
    maxTeams: 16,
    stages: () => [
      stageDraft('swiss', 'Fase suíça', { bestOf: 1, advancePerGroup: 8 }),
      { ...stageDraft('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 3 }), seeding: 'previous_stage' },
    ],
  },
  {
    key: 'groups-de',
    label: 'Grupos → Dupla eliminação',
    description: '4 grupos de todos contra todos; os 2 melhores de cada vão para a dupla eliminação.',
    minTeams: 16,
    maxTeams: 16,
    stages: () => [
      stageDraft('round_robin', 'Fase de grupos', { groups: 4, bestOf: 1, advancePerGroup: 2 }),
      { ...stageDraft('double_elim', 'Playoffs', { bestOf: 3, finalBestOf: 5 }), seeding: 'previous_stage' },
    ],
  },
  {
    key: 'cup',
    label: 'Copa: Eliminação simples',
    description: 'Mata-mata direto em MD1 com final MD3. Rápido e aceita qualquer quantidade de times.',
    minTeams: 8,
    maxTeams: 32,
    stages: () => [stageDraft('single_elim', 'Chave principal', { bestOf: 1, finalBestOf: 3 })],
  },
  {
    key: 'league',
    label: 'Liga: Todos contra todos',
    description: 'Um grupo único em que todos se enfrentam; a tabela define o campeão.',
    minTeams: 4,
    maxTeams: 10,
    stages: () => [stageDraft('round_robin', 'Liga', { groups: 1, bestOf: 1, advancePerGroup: 0, roundIntervalMinutes: 1440 })],
  },
]

/** Troca o formato preservando o melhor-de e o intervalo quando fizer sentido. */
export function changeStageFormat(stage: StageDraft, format: StageFormat, isLast: boolean): StageDraft {
  const config = defaultStageConfig(format, { bestOf: stage.config.bestOf })
  if (isLast) config.advancePerGroup = 0
  return { ...stage, format, config }
}

/** Tournament "falso" só para a prévia do card (não vai para o store). */
export function draftToPreviewTournament(draft: TournamentDraft, slug: string): Tournament {
  const now = new Date().toISOString()
  return {
    id: draft.id ?? 'preview',
    slug: slug || 'novo-campeonato',
    name: draft.name.trim() || 'Nome do campeonato',
    tagline: draft.tagline || undefined,
    description: draft.description,
    rules: draft.rules,
    seasonId: draft.seasonId,
    status: draft.status ?? 'draft',
    bannerColors: draft.bannerColors,
    prize: draft.prize || undefined,
    prizePool: draft.prizePool,
    tier: draft.tier,
    region: draft.region,
    minTeams: draft.minTeams,
    maxTeams: draft.maxTeams,
    minRoster: draft.minRoster,
    maxRoster: draft.maxRoster,
    minGcLevel: draft.minGcLevel,
    registrationOpensAt: draft.registrationOpensAt || now,
    registrationClosesAt: draft.registrationClosesAt || now,
    startsAt: draft.startsAt || now,
    checkInOpensMinutes: draft.checkInOpensMinutes,
    checkInClosesMinutes: draft.checkInClosesMinutes,
    reportConfirmMinutes: draft.reportConfirmMinutes,
    placementPoints: draft.placementPoints,
    stageIds: [],
    createdBy: '',
    createdAt: now,
    updatedAt: now,
    featured: draft.featured,
  }
}

export type BuilderStepKey = 'info' | 'rules' | 'stages' | 'points' | 'review'

export const BUILDER_STEPS: { key: BuilderStepKey; label: string; hint: string }[] = [
  { key: 'info', label: 'Informações', hint: 'Nome, banner e premiação' },
  { key: 'rules', label: 'Inscrições e regras', hint: 'Vagas, datas e check-in' },
  { key: 'stages', label: 'Estágios', hint: 'Formatos e classificação' },
  { key: 'points', label: 'Pontuação', hint: 'Pontos por colocação' },
  { key: 'review', label: 'Revisão', hint: 'Conferir e publicar' },
]
