# Guia rápido para agentes de páginas (gerado)

## Store: interface AppState (src/store/useApp.ts)
```ts
export interface AppState {
  db: Database
  session: Session
  toasts: Toast[]

  // auth
  login(userId: ID): void
  logout(): void

  // generic
  toast(t: Omit<Toast, 'id'>): void
  dismissToast(id: ID): void
  resetDemo(): void
  exportDb(): string
  importDb(json: string): Result
  /** Abre check-ins, aplica W.O. e auto-confirma placares vencidos. Idempotente. */
  processDeadlines(now?: Date): void

  // profile
  updateProfile(patch: ProfilePatch): Result

  // teams
  createTeam(input: CreateTeamInput): Result<ID>
  updateTeam(teamId: ID, patch: TeamPatch): Result
  inviteToTeam(teamId: ID, userId: ID, message?: string): Result
  cancelInvite(inviteId: ID): Result
  respondInvite(inviteId: ID, accept: boolean): Result
  requestToJoin(teamId: ID, message?: string): Result
  cancelJoinRequest(requestId: ID): Result
  respondJoinRequest(requestId: ID, accept: boolean): Result
  removeMember(teamId: ID, userId: ID): Result
  setMemberSlot(teamId: ID, userId: ID, slot: RosterSlot): Result
  transferCaptain(teamId: ID, userId: ID): Result
  leaveTeam(): Result

  // free agents
  upsertFreeAgentPost(input: FreeAgentPostInput): Result<ID>
  closeFreeAgentPost(id: ID): Result

  // tournaments (player side)
  registerTeam(tournamentId: ID, rosterUserIds: ID[]): Result
  withdrawRegistration(registrationId: ID): Result

  // matches
  checkIn(matchId: ID): Result
  setLobbyRoomUrl(matchId: ID, url: string): Result
  reportScore(matchId: ID, input: ReportScoreInput): Result
  confirmScore(matchId: ID): Result
  contestScore(matchId: ID, input: ContestScoreInput): Result
  /** Mensagem de capitão/jogador na disputa da partida. */
  disputeMessage(disputeId: ID, body: string): Result

  // notifications
  markNotificationRead(id: ID): void
  markAllNotificationsRead(): void

  // support
  openTicket(input: OpenTicketInput): Result<ID>
  replyTicket(ticketId: ID, body: string): Result
  closeTicket(ticketId: ID): Result

  // admin (todas checam role === 'admin' e gravam auditoria)
  adminSaveTournament(input: TournamentDraft): Result<ID>
  adminSetTournamentStatus(id: ID, status: TournamentStatus): Result
  adminDeleteTournament(id: ID, reason: string): Result
  adminRestoreTournament(id: ID): Result
  adminDuplicateTournament(id: ID): Result<ID>
  adminSetRegistrationStatus(registrationId: ID, status: RegistrationStatus): Result
  adminSetSeeds(tournamentId: ID, orderedTeamIds: ID[]): Result
  adminGenerateStage(stageId: ID): Result
  adminAdvanceStage(tournamentId: ID): Result
  adminFinishTournament(id: ID): Result
  adminSimulateMatch(matchId: ID): Result
  adminSimulateRound(stageId: ID): Result
  adminSetMatchResult(matchId: ID, input: AdminResultInput): Result
  adminApplyWalkover(matchId: ID, winnerTeamId: ID | null): Result
  adminRescheduleMatch(matchId: ID, isoDate: string): Result
  adminResolveDispute(disputeId: ID, input: AdminResultInput): Result
  adminDisputeMessage(disputeId: ID, body: string, internal: boolean): Result
  adminSetUserRole(userId: ID, role: UserRole): Result
  adminBanUser(userId: ID, banned: boolean): Result
  adminBanTeam(teamId: ID, banned: boolean): Result
  adminUpdateTeam(teamId: ID, patch: AdminTeamPatch): Result
  adminDisbandTeam(teamId: ID): Result
}
```
## Inputs das ações (src/store/actions.ts)
```ts
export type ProfilePatch = Partial<
  Pick<User, 'nickname' | 'bio' | 'positions' | 'gcLevel' | 'gcProfileUrl' | 'state' | 'realName'>
>

export interface CreateTeamInput {
  name: string
  tag: string
  color: string
  state?: string
  bio?: string
  logoUrl?: string | null
}
export type TeamPatch = Partial<Pick<Team, 'name' | 'tag' | 'color' | 'state' | 'bio' | 'logoUrl' | 'socials'>>
export type AdminTeamPatch = TeamPatch & Partial<Pick<Team, 'elo' | 'captainId'>>

export interface FreeAgentPostInput {
  /** Edita o anúncio existente (padrão: cria ou substitui o anúncio ativo do mesmo tipo). */
  id?: ID
  kind: FreeAgentPost['kind']
  /** Obrigatório para `lfp` (time procurando jogadores). */
  teamId?: ID
  positions: PlayerPosition[]
  minGcLevel?: number
  availability: string
  message: string
}
export interface ReportScoreInput {
  scoreA: number
  scoreB: number
  matchUrl: string
  maps?: ScoreReport['maps']
  note?: string
}
export interface ContestScoreInput {
  scoreA: number
  scoreB: number
  matchUrl: string
  reason: string
  maps?: ScoreReport['maps']
}
export interface OpenTicketInput {
  category: TicketCategory
  subject: string
  /** Mensagem inicial (`body` também é aceito). */
  message?: string
  body?: string
  relatedMatchId?: ID
  relatedTournamentId?: ID
}
export interface AdminResultInput {
  scoreA: number
  scoreB: number
  winnerId: ID | null
  note?: string
  maps?: ScoreReport['maps']
}
```
## TournamentDraft (src/domain/draft.ts)
```ts
export interface StageDraft {
  /** Id do estágio existente (edição). Ausente = estágio novo. */
  id?: ID
  name: string
  format: StageFormat
  config: StageConfig
  seeding: SeedingMethod
  startsAt?: ISODate
}
export interface TournamentDraft extends TournamentDraftFields {
  /** Id do campeonato (edição). Ausente = novo campeonato. */
  id?: ID
  slug?: string
  /** Status ao salvar (padrão: `draft` para novos; mantém o atual na edição). */
  status?: TournamentStatus
  stages: StageDraft[]
}
```
## Hooks (src/store/selectors.ts)
```ts
91:export type {
135:export function useClock(): number {
151:export function useSession(): Session {
155:export function useCurrentUserId(): ID | null {
159:export function useCurrentUser(): User | undefined {
163:export function useIsAdmin(): boolean {
168:export function useMyTeam(): Team | undefined {
177:export function useIsCaptain(teamId?: Maybe<ID>): boolean {
186:export function useUnreadCount(): number {
192:export function useUser(id: Maybe<ID>): User | undefined {
196:export function useTeam(id: Maybe<ID>): Team | undefined {
200:export function useTournament(id: Maybe<ID>): Tournament | undefined {
204:export function useStage(id: Maybe<ID>): Stage | undefined {
208:export function useMatch(id: Maybe<ID>): Match | undefined {
212:export function useDispute(id: Maybe<ID>): Dispute | undefined {
216:export function useTicket(id: Maybe<ID>): SupportTicket | undefined {
220:export function useSeason(id: Maybe<ID>): Season | undefined {
225:export function useUsersById(): Record<ID, User> {
230:export function useTeamsById(): Record<ID, Team> {
236:export function useTournaments(filter: TournamentFilter = {}): Tournament[] {
243:export function useTournamentPhaseCounts(): Record<TournamentPhase, number> {
248:export function useArchivedTournaments(): Tournament[] {
253:export function useFinishedTournaments(seasonId?: Maybe<ID>): Tournament[] {
258:export function useStagesOf(tournamentId: Maybe<ID>): Stage[] {
263:export function useCurrentStage(tournamentId: Maybe<ID>): Stage | undefined {
268:export function useRegistrations(tournamentId: Maybe<ID>, status?: RegistrationEntry['registration']['status']): RegistrationEntry[] {
275:export function useTeamRegistration(tournamentId: Maybe<ID>, teamId?: Maybe<ID>) {
281:export function useTournamentSlots(tournamentId: Maybe<ID>) {
289:export function useMatchesOf(filter: MatchFilter = {}): Match[] {
297:export function useMyNextMatches(): Match[] {
307:export function useMyPendingActions(): PendingAction[] {
322:export function useMatchRoster(match: Maybe<Match>, side: 'A' | 'B'): User[] {
331:export function useStandings(stageId: Maybe<ID>, groupId?: Maybe<ID>): StandingRow[] {
338:export function useRanking(seasonId?: Maybe<SeasonScope>): TeamRankingRow[] {
350:export function useActiveSeason(): Season | undefined {
355:export function useSeasons(): Season[] {
360:export function useTeamRankingTrend(teamId: Maybe<ID>, seasonId?: Maybe<ID>) {
367:export function useTeams(filter: TeamFilter = {}): Team[] {
373:export function useTeamMembers(teamId: Maybe<ID>): TeamMemberEntry[] {
379:export function useFormerMembers(teamId: Maybe<ID>): MembershipEntry[] {
386:export function useUserMemberships(userId: Maybe<ID>): MembershipEntry[] {
394:export function useTeamLock(teamId: Maybe<ID>): Tournament | undefined {
399:export function useTeamHistory(teamId: Maybe<ID>, opts: { order?: 'asc' | 'desc'; limit?: number } = {}): TeamHistoryEntry[] {
411:export function useTeamTitles(teamId: Maybe<ID>, order: 'asc' | 'desc' = 'desc'): TeamPlacementEntry[] {
417:export function useTeamPlacements(teamId: Maybe<ID>): TeamPlacementEntry[] {
423:export function useTeamTournaments(teamId: Maybe<ID>): TeamTournamentEntry[] {
429:export function useTeamStats(teamId: Maybe<ID>, seasonId?: Maybe<ID>): TeamStats {
443:export function useMyInvites() {
450:export function useMyJoinRequests() {
456:export function useTeamInvites(teamId: Maybe<ID>, onlyPending = true) {
461:export function useTeamJoinRequests(teamId: Maybe<ID>, onlyPending = true) {
466:export function useFreeAgentPosts(filter: FreeAgentFilter = {}) {
474:export function useInvitableUsers(teamId: Maybe<ID>, search = ''): User[] {
482:export function useNotifications(): Notification[] {
489:export function useDisputes(status: DisputeFilter = 'all'): Dispute[] {
495:export function useTickets(scope: TicketScope = 'mine'): SupportTicket[] {
501:export function useAuditLog(filter: Parameters<typeof getAuditLog>[1] = {}): AuditLogEntry[] {
509:export function useHallOfFame(): HallOfFame {
515:export function useAdminOverview(): AdminOverview {
531:export function useCalendarItems(opts: { from: number; to: number; teamId?: Maybe<ID> }): CalendarItem[] {
```
## Queries puras (src/store/queries.ts)
```ts
61:export function getCurrentUser(db: Pick<Database, 'users'>, userId: ID | null | undefined): User | undefined {
65:export function getUserTeam(db: Pick<Database, 'users' | 'teams'>, userId: ID | null | undefined): Team | undefined {
71:export function isUserAdmin(db: Pick<Database, 'users'>, userId: ID | null | undefined): boolean {
82:export type TournamentPhase = 'draft' | 'open' | 'upcoming' | 'live' | 'finished' | 'cancelled' | 'archived'
84:export function tournamentPhase(t: Tournament, now: number = Date.now()): TournamentPhase {
112:export interface TournamentFilter {
141:export function getTournaments(
187:export function countTournamentsByPhase(
197:export function getArchivedTournaments(db: Pick<Database, 'tournaments'>): Tournament[] {
204:export function getFinishedTournaments(db: Pick<Database, 'tournaments'>, seasonId?: ID): Tournament[] {
210:export function getStagesOf(db: Pick<Database, 'stages'>, tournamentId: ID | null | undefined): Stage[] {
218:export function getCurrentStage(db: Pick<Database, 'stages'>, tournamentId: ID | null | undefined): Stage | undefined {
227:export interface RegistrationEntry {
233:export function getRegistrations(
247:export function getTeamRegistration(
262:export function getTournamentSlots(
282:export interface MatchFilter {
297:export function getMatchesOf(db: Pick<Database, 'matches' | 'tournaments'>, filter: MatchFilter = {}): Match[] {
318:export function getMyNextMatches(db: Pick<Database, 'users' | 'teams' | 'matches' | 'tournaments'>, userId: ID | null | undefined): Match[] {
331:export type PendingActionKind = 'checkin' | 'host_room' | 'report' | 'confirm'
334:export interface PendingAction {
360:export function getPendingActions(
437:export function getMatchRoster(db: Pick<Database, 'registrations' | 'teams' | 'users'>, match: Match | undefined, side: 'A' | 'B'): User[] {
456:export function getStandings(
467:export function getRanking(db: RankingSource, seasonId?: SeasonScope | null): TeamRankingRow[] {
472:export function getActiveSeason(db: Pick<Database, 'seasons'>): Season | undefined {
478:export function getSeasons(db: Pick<Database, 'seasons'>): Season[] {
483:export function getTeamRankingTrend(
500:export interface TeamFilter {
510:export function getTeams(db: Pick<Database, 'teams'>, filter: TeamFilter = {}): Team[] {
530:export interface TeamMemberEntry {
539:export function getTeamMembers(db: Pick<Database, 'teams' | 'users'>, teamId: ID | null | undefined): TeamMemberEntry[] {
553:export interface MembershipEntry {
560:export function getFormerMembers(db: Pick<Database, 'teams' | 'users' | 'memberships'>, teamId: ID | null | undefined): MembershipEntry[] {
576:export function getUserMemberships(db: Pick<Database, 'teams' | 'users' | 'memberships'>, userId: ID | null | undefined): MembershipEntry[] {
585:export function getTeamLock(db: Pick<Database, 'registrations' | 'tournaments'>, teamId: ID | null | undefined): Tournament | undefined {
589:export type TeamMatchOutcome = 'W' | 'L' | 'WO_W' | 'WO_L'
591:export interface TeamHistoryEntry {
612:export function getTeamHistory(
647:export interface TeamPlacementEntry {
657:export function getTeamPlacements(
675:export function getTeamTitles(
683:export interface TeamTournamentEntry {
690:export function getTeamTournaments(
705:export interface TeamStats {
727:export function getTeamStats(
784:export function getUserInvites(db: Pick<Database, 'invites'>, userId: ID | null | undefined): TeamInvite[] {
792:export function getTeamInvites(db: Pick<Database, 'invites'>, teamId: ID | null | undefined, onlyPending = true): TeamInvite[] {
800:export function getTeamJoinRequests(db: Pick<Database, 'joinRequests'>, teamId: ID | null | undefined, onlyPending = true): JoinRequest[] {
808:export function getUserJoinRequests(db: Pick<Database, 'joinRequests'>, userId: ID | null | undefined, onlyPending = true): JoinRequest[] {
815:export interface FreeAgentFilter {
825:export function getFreeAgentPosts(
849:export function getInvitableUsers(
874:export function getNotifications(db: Pick<Database, 'notifications'>, userId: ID | null | undefined): Notification[] {
881:export function getUnreadCount(db: Pick<Database, 'notifications'>, userId: ID | null | undefined): number {
889:export type DisputeFilter = DisputeStatus | 'active' | 'all'
891:export function getDisputes(db: Pick<Database, 'disputes'>, status: DisputeFilter = 'all'): Dispute[] {
903:export type TicketScope = 'mine' | 'all'
906:export function getTickets(
922:export function getAuditLog(
940:export interface HallOfFameChampion {
948:export interface HallOfFameTeam {
957:export interface HallOfFame {
964:export function getHallOfFame(db: Pick<Database, 'tournaments' | 'seasons'>): HallOfFame {
991:export interface AdminOverview {
1012:export function getAdminOverview(
1060:export type CalendarItemKind = 'match' | 'checkin' | 'registration_opens' | 'registration_closes' | 'tournament_start'
1062:export interface CalendarItem {
1078:export function getCalendarItems(
```
## @/components/ui
```ts
export * from './Button'
export * from './IconButton'
export * from './Card'
export * from './Badge'
export * from './StatusPill'
export * from './Tabs'
export * from './SegmentedControl'
export * from './DataTable'
export * from './Countdown'
export * from './ResponsiveSheet'
export * from './ConfirmDialog'
export * from './Toaster'
export * from './EmptyState'
export * from './Skeleton'
export * from './Timeline'
export * from './StatCard'
export * from './FormTracker'
export * from './Sparkline'
export * from './Popover'
export * from './Menu'
export * from './Tooltip'
export * from './Avatar'
export * from './TeamLogo'
export * from './Progress'
export * from './Divider'
export * from './Kbd'
export * from './LogoGlyph'
export * from './forms'
export { tone, solid, outline, toneBg, toneText, type Tone } from '@/lib/tones'
```
## @/components/shared
```ts
export { TeamLogo, type TeamLogoProps, type TeamLogoTeam } from '@/components/ui/TeamLogo'
export * from './PlayerAvatar'
export * from './EloRing'
export * from './BrandMark'
export * from './TrophyIcon'
export * from './PositionBadges'
export * from './StatusFilterChips'
export * from './PageHeader'
export * from './MatchCard'
export * from './MatchCarousel'
export * from './TournamentCard'
export * from './PodiumTop3'
export * from './Calendar'
export * from './InstallPrompt'
```
## @/components/bracket
```ts
/**
 * Visualização de estágios e chaves (DESIGN §5.9–§5.11).
 * Componentes só de apresentação e derivação: recebem estágio, partidas e times por props.
 */

/* componentes principais */
export { StageView, type StageViewProps } from './StageView'
export { Bracket, type BracketProps } from './Bracket'
export { GroupTable, type GroupTableProps } from './GroupTable'
export { SwissBoard, type SwissBoardProps, type SwissView } from './SwissBoard'
export { GslGroup, gslPhase, type GslGroupProps, type GslPhaseKey } from './GslGroup'
export { StageStepper, buildStageSteps, type StageStepperProps, type StageStep, type StepState } from './StageStepper'
export { StageSummary, type StageSummaryProps } from './StageSummary'

/* peças reutilizáveis */
export { BracketTree, type BracketTreeProps, type ScrollRequest } from './BracketTree'
export { BracketRounds, type BracketRoundsProps, type BracketZoneTab } from './BracketRounds'
export { BracketMatchCard, type BracketMatchCardProps, type MatchCardVariant } from './BracketMatchCard'
export { MatchRow, type MatchRowProps } from './MatchRow'

/* derivação (sem React) */
export {
  buildBracketModel,
  currentNodeFor,
  edgeKey,
  isTraveled,
  slotInfo,
  teamPath,
  zoneOfMatch,
  type BracketModel,
  type BracketNode,
  type BracketRound,
  type BracketZone,
  type SlotFeed,
  type SlotInfo,
  type TeamPath,
} from './model'
export {
  GEOMETRY_COMPACT,
  GEOMETRY_REGULAR,
  GEOMETRY_WIDE,
  cardHeight,
  elbowPath,
  layoutTree,
  midY,
  type CollapsedSections,
  type ColumnLabel,
  type PlacedConnector,
  type PlacedNode,
  type PlacedSection,
  type TreeGeometry,
  type TreeLayout,
} from './layout'
export {
  buildSwissData,
  swissGoal,
  type SwissData,
  type SwissFinish,
  type SwissPool,
  type SwissRecordPair,
  type SwissRoundView,
} from './swiss'
export {
  GRAND_FINAL_NAME,
  GRAND_FINAL_RESET_NAME,
  THIRD_PLACE_NAME,
  fitRoundName,
  isResetConfirmed,
  matchStatusPhrase,
  resetNote,
  roundNameByMatches,
  stageAdvanceText,
  stageSummaryParts,
  stageSummaryText,
  stageTeamCount,
  type RoundName,
  type StageSummaryOptions,
  type StageSummaryPart,
} from './labels'

/* dados fictícios para o kitchen sink */
export { createBracketDemo, type BracketDemo, type BracketDemoKey, type BracketDemoStages } from './demo'
```
## @/components/layout
```ts
export { AppShell } from './AppShell'
export { AdminShell } from './AdminShell'
export { RootLayout } from './RootLayout'
export { RequireAuth, RequireAdmin, SignInPrompt, type LoginRedirectState } from './guards'
export { RouteErrorBoundary } from './RouteErrorBoundary'
export { AppSplash } from './AppSplash'
export { default as NotFound } from './NotFound'
export { usePageMeta, useCurrentPageMeta, type PageMeta } from './pageMeta'
export { useShell } from './shellContext'
export { useCenterTarget, type CenterTarget } from './useCenterTarget'
export { useNavBadges, type NavBadges } from './useNavBadges'
export { navGroups, adminNav, visibleNav, resolveRouteMeta, routeCrumbs, type NavItem, type NavGroup } from './nav'
```
## @/lib
```ts
export * from './cn'
export * from './tones'
export * from './format'
export * from './labels'
export * from './color'
export * from './match'
export * from './haptic'
export * from './share'
export * from './hooks'
src/lib/labels.ts:66:export const APP_NAME = 'CS2 Arena'
src/lib/labels.ts:70:export const userRoleLabel: Record<UserRole, string> = {
src/lib/labels.ts:75:export const positionLabel: Record<PlayerPosition, string> = {
src/lib/labels.ts:85:export const positionDescription: Record<PlayerPosition, string> = {
src/lib/labels.ts:95:export const POSITIONS: PlayerPosition[] = ['entry', 'awp', 'igl', 'support', 'lurker', 'rifler', 'coach']
src/lib/labels.ts:97:export const rosterSlotLabel: Record<RosterSlot, string> = {
src/lib/labels.ts:103:export const rosterSlotPluralLabel: Record<RosterSlot, string> = {
src/lib/labels.ts:110:export const ROSTER_LIMITS: Record<RosterSlot, number> = { starter: 5, reserve: 2, coach: 1 }
src/lib/labels.ts:112:export const inviteStatusLabel: Record<InviteStatus, string> = {
src/lib/labels.ts:119:export const freeAgentKindLabel: Record<FreeAgentPost['kind'], string> = {
src/lib/labels.ts:123:export const freeAgentKindTone: Record<FreeAgentPost['kind'], Tone> = { lft: 'info', lfp: 'success' }
src/lib/labels.ts:126:export const GC_LEVEL_MIN = 1
src/lib/labels.ts:127:export const GC_LEVEL_MAX = 21
src/lib/labels.ts:128:export const gcLevelLabel = (level: number) => `GC ${level}`
src/lib/labels.ts:140:export const tournamentStatusMeta: Record<TournamentStatus | 'archived', StatusMeta> = {
src/lib/labels.ts:150:export const tournamentStatusLabel = (status: TournamentStatus | 'archived') => tournamentStatusMeta[status].label
src/lib/labels.ts:153:export function tournamentDisplayStatus(t: Pick<Tournament, 'status' | 'deletedAt'>): TournamentStatus | 'archived' {
src/lib/labels.ts:157:export const tierLabel: Record<Tournament['tier'], string> = {
src/lib/labels.ts:164:export const stageFormatLabel: Record<StageFormat, string> = {
src/lib/labels.ts:172:export const stageFormatShortLabel: Record<StageFormat, string> = {
src/lib/labels.ts:180:export const stageFormatDescription: Record<StageFormat, string> = {
src/lib/labels.ts:188:export const stageFormatIcon: Record<StageFormat, LucideIcon> = {
src/lib/labels.ts:196:export const STAGE_FORMATS: StageFormat[] = ['single_elim', 'double_elim', 'round_robin', 'swiss', 'gsl']
src/lib/labels.ts:198:export const stageStatusLabel: Record<StageStatus, string> = {
src/lib/labels.ts:204:export const seedingMethodLabel: Record<SeedingMethod, string> = {
src/lib/labels.ts:211:export const bestOfLabel = (bo: BestOf | number) => `MD${bo}`
src/lib/labels.ts:212:export const bestOfLongLabel = (bo: BestOf | number) => `Melhor de ${bo}`
src/lib/labels.ts:213:export const BEST_OF_OPTIONS: BestOf[] = [1, 3, 5]
src/lib/labels.ts:215:export const registrationStatusMeta: Record<RegistrationStatus, StatusMeta & { outline?: boolean }> = {
src/lib/labels.ts:224:export const DEFAULT_PLACEMENT_POINTS = [
src/lib/labels.ts:235:export const matchStatusMeta: Record<MatchStatus, StatusMeta & { short: string; outline?: boolean; strike?: boolean }> = {
src/lib/labels.ts:247:export const matchStatusLabel = (s: MatchStatus) => matchStatusMeta[s].label
src/lib/labels.ts:249:export const bracketSideLabel: Record<BracketSide, string> = {
src/lib/labels.ts:256:export const resultSourceLabel: Record<MatchResult['source'], string> = {
src/lib/labels.ts:264:export const matchEventMeta: Record<MatchEventType, { label: string; tone: Tone }> = {
src/lib/labels.ts:281:export const CS_MAPS: CsMap[] = ['Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Dust2', 'Train', 'Overpass', 'Vertigo']
src/lib/labels.ts:284:export function roundName(matchesInRound: number, round: number, short = false): string {
src/lib/labels.ts:303:export const standingStatusMeta: Record<NonNullable<StandingRow['status']>, { label: string; tone: Tone }> = {
src/lib/labels.ts:311:export const disputeStatusMeta: Record<DisputeStatus, StatusMeta> = {
src/lib/labels.ts:317:export const ticketCategoryLabel: Record<TicketCategory, string> = {
src/lib/labels.ts:326:export const TICKET_CATEGORIES: TicketCategory[] = ['match', 'dispute', 'account', 'team', 'bug', 'other']
src/lib/labels.ts:328:export const ticketStatusMeta: Record<TicketStatus, StatusMeta> = {
src/lib/labels.ts:334:export const notificationMeta: Record<NotificationType, { label: string; tone: Tone; icon: LucideIcon }> = {
src/lib/labels.ts:355:export const notificationFallbackIcon: LucideIcon = Bell
src/lib/labels.ts:357:export const auditTargetLabel: Record<AuditLogEntry['targetType'], string> = {
src/lib/labels.ts:368:export const matchIcon: LucideIcon = Swords
src/lib/labels.ts:372:export const BRAZIL_STATES: { uf: string; name: string }[] = [
src/lib/format.ts:10:export function toDate(value: DateInput): Date {
src/lib/format.ts:39:export function formatWeekdayShort(value: DateInput): string {
src/lib/format.ts:46:export function formatWeekdayLong(value: DateInput): string {
src/lib/format.ts:52:export function formatTime(value: DateInput): string {
src/lib/format.ts:58:export function formatDateShort(value: DateInput): string {
src/lib/format.ts:64:export function formatDateNumeric(value: DateInput): string {
src/lib/format.ts:70:export function formatMonthShort(value: DateInput): string {
src/lib/format.ts:76:export function formatMonthYear(value: DateInput): string {
src/lib/format.ts:84:export function formatMatchDateTime(value: DateInput): string {
src/lib/format.ts:91:export function formatWeekdayDate(value: DateInput): string {
src/lib/format.ts:98:export function formatDateLong(value: DateInput): string {
src/lib/format.ts:105:export function formatOverlineDate(value: DateInput, withTime = true): string {
src/lib/format.ts:113:export function formatDateAccessible(value: DateInput): string {
src/lib/format.ts:119:export function formatDateTimeAccessible(value: DateInput): string {
src/lib/format.ts:127:export function startOfDay(value: DateInput): Date {
src/lib/format.ts:133:export function addDays(value: DateInput, days: number): Date {
src/lib/format.ts:139:export function addMonths(value: DateInput, months: number): Date {
src/lib/format.ts:149:export function isSameDay(a: DateInput, b: DateInput): boolean {
src/lib/format.ts:155:export function isSameMonth(a: DateInput, b: DateInput): boolean {
src/lib/format.ts:162:export function startOfWeek(value: DateInput): Date {
src/lib/format.ts:168:export function startOfMonth(value: DateInput): Date {
src/lib/format.ts:175:export function dayKey(value: DateInput): string {
src/lib/format.ts:183:export function diffCalendarDays(a: DateInput, b: DateInput): number {
src/lib/format.ts:188:export function formatDayHeading(value: DateInput, now: DateInput = Date.now()): string {
src/lib/format.ts:197:export function formatShortWhen(value: DateInput, now: DateInput = Date.now()): string {
src/lib/format.ts:208:export type RelativeGroup = 'today' | 'yesterday' | 'week' | 'older'
src/lib/format.ts:209:export const relativeGroupLabel: Record<RelativeGroup, string> = {
src/lib/format.ts:217:export function relativeGroup(value: DateInput, now: DateInput = Date.now()): RelativeGroup {
src/lib/format.ts:228:export function formatRelative(value: DateInput, now: DateInput = Date.now()): string {
src/lib/format.ts:244:export interface CountdownParts {
src/lib/format.ts:252:export function countdownParts(msRemaining: number): CountdownParts {
src/lib/format.ts:266:export function formatCountdown(msRemaining: number, endedLabel = 'Encerrado'): string {
src/lib/format.ts:276:export function formatCountdownAccessible(msRemaining: number): string {
src/lib/format.ts:290:export function formatNumber(n: number): string {
src/lib/format.ts:295:export function formatPercent(ratio: number, fractionDigits = 1): string {
src/lib/format.ts:304:export function formatCurrency(value: number, { compact = false }: { compact?: boolean } = {}): string {
src/lib/format.ts:314:export function formatOrdinal(n: number): string {
src/lib/format.ts:319:export function formatPlacementRange(from: number, to: number): string {
src/lib/format.ts:324:export function formatScore(a: number | null | undefined, b: number | null | undefined): string {
src/lib/format.ts:330:export function formatDelta(delta: number | null | undefined): string {
src/lib/format.ts:336:export function formatSigned(delta: number): string {
src/lib/format.ts:343:export function formatRecord(wins: number, losses: number, draws = 0): string {
src/lib/format.ts:348:export function formatBestOf(bestOf: number): string {
src/lib/format.ts:356:export function plural(n: number, singular: string, pluralForm: string, { withNumber = true } = {}): string {
src/lib/format.ts:362:export function formatList(items: string[]): string {
src/lib/format.ts:367:export function initials(text: string, count = 2): string {
src/lib/match.ts:7:export type MatchSide = 'A' | 'B'
src/lib/match.ts:10:export type MatchUiState =
src/lib/match.ts:23:export function sideOf(match: Pick<Match, 'teamAId' | 'teamBId'>, teamId: ID | null | undefined): MatchSide | null {
src/lib/match.ts:30:export const otherSide = (s: MatchSide): MatchSide => (s === 'A' ? 'B' : 'A')
src/lib/match.ts:33:export function isLive(match: Pick<Match, 'status' | 'scheduledAt'>, now: number = Date.now()): boolean {
src/lib/match.ts:38:export function reporterSide(match: Pick<Match, 'reports'>): MatchSide | null {
src/lib/match.ts:47:export function deriveMatchState(
src/lib/match.ts:67:export function needsMyAction(
src/lib/match.ts:80:export type MatchOutcome = 'W' | 'L' | 'D' | 'WO_W' | 'WO_L' | null
src/lib/match.ts:83:export function outcomeFor(match: Pick<Match, 'status' | 'result' | 'teamAId' | 'teamBId'>, teamId: ID): MatchOutcome {
src/lib/match.ts:95:export function winnerSide(match: Pick<Match, 'result' | 'teamAId' | 'teamBId'>): MatchSide | null {
src/lib/match.ts:102:export function displayScore(match: Pick<Match, 'result' | 'reports' | 'status'>): {
src/lib/match.ts:116:export function checkInClosesAt(match: Pick<Match, 'scheduledAt'>, closesMinutesBefore: number): number | null {
src/lib/match.ts:122:export function checkInOpensAt(match: Pick<Match, 'scheduledAt'>, opensMinutesBefore: number): number | null {
src/lib/match.ts:128:export function autoConfirmAt(match: Pick<Match, 'reports'>, confirmMinutes: number): number | null {
src/lib/match.ts:135:export function isHttpUrl(value: string): boolean {
src/lib/match.ts:145:export { isGamersClubUrl } from '@/domain/score'
```
## Contas demo
```ts
export const DEMO_USER_IDS = {
  captain: 'u_demo_capitao',
  freeAgent: 'u_demo_freeagent',
  player: 'u_demo_jogador',
  admin: 'u_admin',
} as const
```
