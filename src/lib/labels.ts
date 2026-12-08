/**
 * Rótulos pt-BR, tons e ícones dos enums de `src/domain/types.ts`.
 * Um único lugar para que "Em andamento", "MD3" ou "Suíço" sejam escritos igual em todo o app (DESIGN §10.2).
 */
import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  Ban,
  Bell,
  CalendarClock,
  Check,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Flag,
  Gavel,
  GitMerge,
  Grid2x2,
  Hourglass,
  LayoutGrid,
  LifeBuoy,
  Lock,
  Megaphone,
  Network,
  PencilLine,
  Play,
  Repeat,
  ShieldCheck,
  Shuffle,
  Swords,
  TimerReset,
  Trophy,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  XCircle,
} from 'lucide-react'
import type {
  BestOf,
  BracketSide,
  CsMap,
  DisputeStatus,
  FreeAgentPost,
  InviteStatus,
  MatchEventType,
  MatchResult,
  MatchStatus,
  NotificationType,
  PlayerPosition,
  RegistrationStatus,
  RosterSlot,
  SeedingMethod,
  StageFormat,
  StageStatus,
  StandingRow,
  TicketCategory,
  TicketStatus,
  Tournament,
  TournamentStatus,
  UserRole,
  AuditLogEntry,
} from '@/domain/types'
import type { Tone } from './tones'

export const APP_NAME = 'CS2 Arena'

/* ───────── Usuários e elenco ───────── */

export const userRoleLabel: Record<UserRole, string> = {
  player: 'Jogador',
  admin: 'Administrador',
}

export const positionLabel: Record<PlayerPosition, string> = {
  entry: 'Entry',
  awp: 'AWP',
  igl: 'IGL',
  support: 'Suporte',
  lurker: 'Lurker',
  rifler: 'Rifler',
  coach: 'Coach',
}

export const positionDescription: Record<PlayerPosition, string> = {
  entry: 'Abre os bombs e busca o primeiro abate',
  awp: 'Atirador de AWP do time',
  igl: 'Capitão in-game: chama as táticas',
  support: 'Utilitários e trocas para o time',
  lurker: 'Joga separado, pega rotações',
  rifler: 'Rifler de linha, versátil',
  coach: 'Comissão técnica (não joga)',
}

export const POSITIONS: PlayerPosition[] = ['entry', 'awp', 'igl', 'support', 'lurker', 'rifler', 'coach']

export const rosterSlotLabel: Record<RosterSlot, string> = {
  starter: 'Titular',
  reserve: 'Reserva',
  coach: 'Coach',
}

export const rosterSlotPluralLabel: Record<RosterSlot, string> = {
  starter: 'Titulares',
  reserve: 'Reservas',
  coach: 'Coach',
}

/** Limites do elenco (SPEC: 5 titulares, 2 reservas, 1 coach). */
export const ROSTER_LIMITS: Record<RosterSlot, number> = { starter: 5, reserve: 2, coach: 1 }

export const inviteStatusLabel: Record<InviteStatus, string> = {
  pending: 'Pendente',
  accepted: 'Aceito',
  declined: 'Recusado',
  cancelled: 'Cancelado',
}

export const freeAgentKindLabel: Record<FreeAgentPost['kind'], string> = {
  lft: 'Procura time',
  lfp: 'Procura jogadores',
}
export const freeAgentKindTone: Record<FreeAgentPost['kind'], Tone> = { lft: 'info', lfp: 'success' }

/** Níveis da GamersClub (1–21, autodeclarados). */
export const GC_LEVEL_MIN = 1
export const GC_LEVEL_MAX = 21
export const gcLevelLabel = (level: number) => `GC ${level}`

/* ───────── Campeonatos e estágios ───────── */

interface StatusMeta {
  label: string
  tone: Tone
  icon?: LucideIcon
  /** Usa ponto em vez de ícone (e ping/urgente quando indicado). */
  dot?: 'static' | 'ping' | 'urgent'
}

export const tournamentStatusMeta: Record<TournamentStatus | 'archived', StatusMeta> = {
  draft: { label: 'Rascunho', tone: 'neutral', icon: PencilLine },
  registration: { label: 'Inscrições abertas', tone: 'success', dot: 'static' },
  registration_closed: { label: 'Inscrições encerradas', tone: 'neutral', icon: Lock },
  ongoing: { label: 'Em andamento', tone: 'info', dot: 'static' },
  finished: { label: 'Finalizado', tone: 'neutral', icon: Trophy },
  cancelled: { label: 'Cancelado', tone: 'neutral', icon: Ban },
  archived: { label: 'Arquivado', tone: 'neutral', icon: Archive },
}

export const tournamentStatusLabel = (status: TournamentStatus | 'archived') => tournamentStatusMeta[status].label

/** Status efetivo considerando o soft delete (`deletedAt` → "Arquivado"). */
export function tournamentDisplayStatus(t: Pick<Tournament, 'status' | 'deletedAt'>): TournamentStatus | 'archived' {
  return t.deletedAt ? 'archived' : t.status
}

export const tierLabel: Record<Tournament['tier'], string> = {
  open: 'Aberto',
  amateur: 'Amador',
  pro: 'Pro',
  invitational: 'Convidados',
}

export const stageFormatLabel: Record<StageFormat, string> = {
  single_elim: 'Eliminação simples',
  double_elim: 'Dupla eliminação',
  round_robin: 'Grupos',
  swiss: 'Suíço',
  gsl: 'GSL',
}

export const stageFormatShortLabel: Record<StageFormat, string> = {
  single_elim: 'Elim. simples',
  double_elim: 'Dupla elim.',
  round_robin: 'Grupos',
  swiss: 'Suíço',
  gsl: 'GSL',
}

export const stageFormatDescription: Record<StageFormat, string> = {
  single_elim: 'Perdeu, está fora. Ideal para playoffs.',
  double_elim: 'Chave superior e inferior: o time só cai com duas derrotas.',
  round_robin: 'Todos contra todos dentro de cada grupo.',
  swiss: 'Times com o mesmo recorde se enfrentam até atingir as vitórias ou derrotas limite.',
  gsl: 'Grupos de 4 em dupla eliminação curta: abertura, vencedores, eliminação e decisiva.',
}

export const stageFormatIcon: Record<StageFormat, LucideIcon> = {
  single_elim: Network,
  double_elim: GitMerge,
  round_robin: LayoutGrid,
  swiss: Shuffle,
  gsl: Grid2x2,
}

export const STAGE_FORMATS: StageFormat[] = ['single_elim', 'double_elim', 'round_robin', 'swiss', 'gsl']

export const stageStatusLabel: Record<StageStatus, string> = {
  pending: 'Aguardando',
  ongoing: 'Em andamento',
  finished: 'Finalizado',
}

export const seedingMethodLabel: Record<SeedingMethod, string> = {
  elo: 'Por Elo',
  random: 'Aleatório',
  manual: 'Manual',
  previous_stage: 'Classificação do estágio anterior',
}

export const bestOfLabel = (bo: BestOf | number) => `MD${bo}`
export const bestOfLongLabel = (bo: BestOf | number) => `Melhor de ${bo}`
export const BEST_OF_OPTIONS: BestOf[] = [1, 3, 5]

export const registrationStatusMeta: Record<RegistrationStatus, StatusMeta & { outline?: boolean }> = {
  pending: { label: 'Em análise', tone: 'pending', icon: Hourglass, outline: true },
  approved: { label: 'Aprovada', tone: 'success', icon: Check },
  rejected: { label: 'Recusada', tone: 'loss', icon: XCircle },
  waitlist: { label: 'Lista de espera', tone: 'neutral', icon: Hourglass },
  withdrawn: { label: 'Desistiu', tone: 'neutral', icon: UserX },
}

/** Pontos por colocação padrão (SPEC → Ranking). */
export const DEFAULT_PLACEMENT_POINTS = [
  { from: 1, to: 1, points: 1000 },
  { from: 2, to: 2, points: 700 },
  { from: 3, to: 4, points: 450 },
  { from: 5, to: 8, points: 250 },
  { from: 9, to: 16, points: 100 },
  { from: 17, to: 256, points: 25 },
]

/* ───────── Partidas ───────── */

export const matchStatusMeta: Record<MatchStatus, StatusMeta & { short: string; outline?: boolean; strike?: boolean }> = {
  pending: { label: 'A definir', short: 'A definir', tone: 'neutral', icon: CircleDashed },
  scheduled: { label: 'Agendada', short: 'Agendada', tone: 'neutral', icon: CalendarClock },
  checkin: { label: 'Check-in aberto', short: 'Check-in', tone: 'pending', dot: 'urgent' },
  ready: { label: 'Pronta', short: 'Pronta', tone: 'info', dot: 'static' },
  awaiting_confirmation: { label: 'Aguardando confirmação', short: 'Aguardando', tone: 'pending', icon: Hourglass, outline: true },
  disputed: { label: 'Em disputa', short: 'Disputa', tone: 'dispute', icon: Gavel },
  finished: { label: 'Finalizada', short: 'Fim', tone: 'neutral', icon: Check },
  walkover: { label: 'W.O.', short: 'W.O.', tone: 'neutral', icon: UserX },
  cancelled: { label: 'Cancelada', short: 'Cancelada', tone: 'neutral', icon: Ban, strike: true },
}

export const matchStatusLabel = (s: MatchStatus) => matchStatusMeta[s].label

export const bracketSideLabel: Record<BracketSide, string> = {
  upper: 'Chave superior',
  lower: 'Chave inferior',
  grand_final: 'Grande final',
  third_place: 'Disputa de 3º lugar',
}

export const resultSourceLabel: Record<MatchResult['source'], string> = {
  agreement: 'Confirmado pelos capitães',
  auto_confirm: 'Confirmado automaticamente',
  admin: 'Decisão da organização',
  walkover: 'W.O.',
  bye: 'Sem adversário (bye)',
}

export const matchEventMeta: Record<MatchEventType, { label: string; tone: Tone }> = {
  created: { label: 'Partida criada', tone: 'neutral' },
  scheduled: { label: 'Horário definido', tone: 'info' },
  checkin_opened: { label: 'Check-in aberto', tone: 'pending' },
  checked_in: { label: 'Check-in feito', tone: 'brand' },
  lobby_ready: { label: 'Sala pronta', tone: 'info' },
  reported: { label: 'Placar informado', tone: 'pending' },
  confirmed: { label: 'Placar confirmado', tone: 'success' },
  contested: { label: 'Placar contestado', tone: 'dispute' },
  dispute_opened: { label: 'Disputa aberta', tone: 'dispute' },
  dispute_resolved: { label: 'Disputa resolvida', tone: 'success' },
  walkover: { label: 'W.O.', tone: 'neutral' },
  rescheduled: { label: 'Partida remarcada', tone: 'info' },
  admin_override: { label: 'Ajuste da organização', tone: 'admin' },
  finished: { label: 'Partida finalizada', tone: 'success' },
}

export const CS_MAPS: CsMap[] = ['Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Dust2', 'Train', 'Overpass', 'Vertigo']

/** Nomes de rodada pela quantidade de partidas da rodada (DESIGN §5.9). */
export function roundName(matchesInRound: number, round: number, short = false): string {
  switch (matchesInRound) {
    case 1:
      return 'Final'
    case 2:
      return short ? 'Semi' : 'Semifinal'
    case 4:
      return short ? 'Quartas' : 'Quartas de final'
    case 8:
      return short ? 'Oitavas' : 'Oitavas de final'
    case 16:
      return short ? '16-avos' : '16-avos de final'
    default:
      return short ? `R${round}` : `Rodada ${round}`
  }
}

/* ───────── Classificação ───────── */

export const standingStatusMeta: Record<NonNullable<StandingRow['status']>, { label: string; tone: Tone }> = {
  advanced: { label: 'Classificado', tone: 'win' },
  eliminated: { label: 'Eliminado', tone: 'loss' },
  alive: { label: 'Na disputa', tone: 'neutral' },
}

/* ───────── Disputas, suporte, notificações e auditoria ───────── */

export const disputeStatusMeta: Record<DisputeStatus, StatusMeta> = {
  open: { label: 'Aberta', tone: 'dispute', icon: Gavel },
  in_review: { label: 'Em análise', tone: 'pending', icon: Hourglass },
  resolved: { label: 'Resolvida', tone: 'success', icon: CircleCheck },
}

export const ticketCategoryLabel: Record<TicketCategory, string> = {
  match: 'Partida',
  dispute: 'Disputa',
  account: 'Conta',
  team: 'Time',
  bug: 'Problema técnico',
  other: 'Outro assunto',
}

export const TICKET_CATEGORIES: TicketCategory[] = ['match', 'dispute', 'account', 'team', 'bug', 'other']

export const ticketStatusMeta: Record<TicketStatus, StatusMeta> = {
  open: { label: 'Aberto', tone: 'info', dot: 'static' },
  answered: { label: 'Respondido', tone: 'success', icon: CircleCheck },
  closed: { label: 'Fechado', tone: 'neutral', icon: Lock },
}

export const notificationMeta: Record<NotificationType, { label: string; tone: Tone; icon: LucideIcon }> = {
  match_scheduled: { label: 'Partida marcada', tone: 'info', icon: CalendarClock },
  checkin_open: { label: 'Check-in aberto', tone: 'pending', icon: TimerReset },
  match_ready: { label: 'Sala pronta', tone: 'info', icon: Play },
  opponent_reported: { label: 'Confirme o placar', tone: 'pending', icon: CircleAlert },
  result_confirmed: { label: 'Placar confirmado', tone: 'success', icon: CircleCheck },
  dispute_opened: { label: 'Disputa aberta', tone: 'dispute', icon: Gavel },
  dispute_resolved: { label: 'Disputa resolvida', tone: 'success', icon: ShieldCheck },
  walkover: { label: 'W.O. registrado', tone: 'neutral', icon: UserX },
  invite_received: { label: 'Convite recebido', tone: 'brand', icon: UserPlus },
  invite_accepted: { label: 'Convite aceito', tone: 'success', icon: UserCheck },
  join_request: { label: 'Pedido de entrada', tone: 'brand', icon: Users },
  registration_approved: { label: 'Inscrição aprovada', tone: 'success', icon: CircleCheck },
  registration_rejected: { label: 'Inscrição recusada', tone: 'loss', icon: XCircle },
  tournament_started: { label: 'Campeonato começou', tone: 'info', icon: Flag },
  stage_advanced: { label: 'Novo estágio', tone: 'info', icon: Repeat },
  tournament_finished: { label: 'Campeonato terminou', tone: 'highlight', icon: Trophy },
  support_reply: { label: 'Resposta do suporte', tone: 'info', icon: LifeBuoy },
  system: { label: 'Aviso', tone: 'neutral', icon: Megaphone },
}

export const notificationFallbackIcon: LucideIcon = Bell

export const auditTargetLabel: Record<AuditLogEntry['targetType'], string> = {
  tournament: 'Campeonato',
  stage: 'Estágio',
  match: 'Partida',
  team: 'Time',
  user: 'Usuário',
  dispute: 'Disputa',
  ticket: 'Ticket',
  system: 'Sistema',
}

export const matchIcon: LucideIcon = Swords

/* ───────── Brasil ───────── */

export const BRAZIL_STATES: { uf: string; name: string }[] = [
  { uf: 'AC', name: 'Acre' },
  { uf: 'AL', name: 'Alagoas' },
  { uf: 'AP', name: 'Amapá' },
  { uf: 'AM', name: 'Amazonas' },
  { uf: 'BA', name: 'Bahia' },
  { uf: 'CE', name: 'Ceará' },
  { uf: 'DF', name: 'Distrito Federal' },
  { uf: 'ES', name: 'Espírito Santo' },
  { uf: 'GO', name: 'Goiás' },
  { uf: 'MA', name: 'Maranhão' },
  { uf: 'MT', name: 'Mato Grosso' },
  { uf: 'MS', name: 'Mato Grosso do Sul' },
  { uf: 'MG', name: 'Minas Gerais' },
  { uf: 'PA', name: 'Pará' },
  { uf: 'PB', name: 'Paraíba' },
  { uf: 'PR', name: 'Paraná' },
  { uf: 'PE', name: 'Pernambuco' },
  { uf: 'PI', name: 'Piauí' },
  { uf: 'RJ', name: 'Rio de Janeiro' },
  { uf: 'RN', name: 'Rio Grande do Norte' },
  { uf: 'RS', name: 'Rio Grande do Sul' },
  { uf: 'RO', name: 'Rondônia' },
  { uf: 'RR', name: 'Roraima' },
  { uf: 'SC', name: 'Santa Catarina' },
  { uf: 'SP', name: 'São Paulo' },
  { uf: 'SE', name: 'Sergipe' },
  { uf: 'TO', name: 'Tocantins' },
]
