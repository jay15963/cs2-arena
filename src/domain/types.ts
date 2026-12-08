/**
 * CS2 Arena — domain contract.
 * Every module (store, bracket engine, seed, pages) depends on these types.
 * Change only with care: all features are built against this file.
 *
 * Conventions
 * - IDs are strings (prefixed: "u_", "t_", "tn_", "st_", "m_", "n_", ...).
 * - Dates are ISO-8601 strings (UTC). Format for display with src/lib/format.ts (pt-BR).
 * - "TBD" slots in brackets are represented by `null` team ids plus a `MatchSlotSource`.
 */

export type ID = string
export type ISODate = string

/* ───────────────────────── Users & players ───────────────────────── */

export type UserRole = 'player' | 'admin'

/** In-game role a player prefers. */
export type PlayerPosition = 'entry' | 'awp' | 'igl' | 'support' | 'lurker' | 'rifler' | 'coach'

export interface User {
  id: ID
  /** Steam 64-bit id (mocked until Steam OpenID is wired). */
  steamId: string
  nickname: string
  realName?: string
  /** URL or null → UI renders generated avatar from nickname. */
  avatarUrl: string | null
  /** Hue 0-360 used for generated avatars. */
  avatarHue: number
  role: UserRole
  country: string // ISO-2, e.g. "BR"
  state?: string // UF, e.g. "SP"
  bio?: string
  positions: PlayerPosition[]
  /** GamersClub level 1-21 (self declared). */
  gcLevel: number
  /** Public GamersClub profile URL (self declared). */
  gcProfileUrl?: string
  createdAt: ISODate
  /** Current team (a user belongs to at most one team). */
  teamId: ID | null
  /** Banned users cannot register or play. */
  bannedAt?: ISODate | null
}

/* ───────────────────────── Teams ───────────────────────── */

export type RosterSlot = 'starter' | 'reserve' | 'coach'

export interface TeamMember {
  userId: ID
  slot: RosterSlot
  joinedAt: ISODate
}

export interface TeamMembershipRecord {
  userId: ID
  teamId: ID
  joinedAt: ISODate
  leftAt: ISODate | null
}

export interface Team {
  id: ID
  name: string
  /** 2–5 uppercase chars. */
  tag: string
  /** URL or null → generated logo (tag + colors). */
  logoUrl: string | null
  /** Primary brand color hex, used for generated logo and accents. */
  color: string
  captainId: ID
  members: TeamMember[]
  state?: string // UF
  bio?: string
  createdAt: ISODate
  /** Elo rating (starts at 1000). */
  elo: number
  /** Disbanded/banned teams stay for history. */
  disbandedAt?: ISODate | null
  bannedAt?: ISODate | null
  socials?: { twitter?: string; instagram?: string; twitch?: string; discord?: string }
}

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled'

export interface TeamInvite {
  id: ID
  teamId: ID
  userId: ID
  invitedBy: ID
  message?: string
  status: InviteStatus
  createdAt: ISODate
  respondedAt?: ISODate
}

/** Player asks to join a team (from free agent board or team page). */
export interface JoinRequest {
  id: ID
  teamId: ID
  userId: ID
  message?: string
  status: InviteStatus
  createdAt: ISODate
  respondedAt?: ISODate
}

/* ───────────────────────── Free agents ───────────────────────── */

export interface FreeAgentPost {
  id: ID
  /** Player looking for team (LFT) or team looking for players (LFP). */
  kind: 'lft' | 'lfp'
  userId: ID // author (player for lft, captain for lfp)
  teamId?: ID // for lfp
  positions: PlayerPosition[]
  minGcLevel?: number // for lfp
  availability: string // free text, e.g. "Seg–Sex 20h–00h"
  message: string
  createdAt: ISODate
  active: boolean
}

/* ───────────────────────── Seasons & ranking ───────────────────────── */

export interface Season {
  id: ID
  name: string // "Temporada 2026"
  startsAt: ISODate
  endsAt: ISODate
  active: boolean
}

/** Points awarded by final placement in a tournament (1st, 2nd, 3rd-4th, ...). */
export interface PlacementPoints {
  /** Inclusive placement range, e.g. { from: 3, to: 4, points: 300 }. */
  from: number
  to: number
  points: number
}

/** Snapshot used to draw ranking trend arrows and Elo history charts. */
export interface RankingSnapshot {
  id: ID
  seasonId: ID
  takenAt: ISODate
  entries: { teamId: ID; position: number; points: number; elo: number }[]
}

/* ───────────────────────── Tournaments & stages ───────────────────────── */

export type TournamentStatus =
  | 'draft' // only admin sees it
  | 'registration' // registrations open
  | 'registration_closed' // waiting for admin to generate stage 1
  | 'ongoing'
  | 'finished'
  | 'cancelled'

export type StageFormat = 'single_elim' | 'double_elim' | 'round_robin' | 'swiss' | 'gsl'

export type SeedingMethod = 'elo' | 'random' | 'manual' | 'previous_stage'

export type BestOf = 1 | 3 | 5

export interface StageConfig {
  /** Number of groups (round_robin, gsl). Elimination/swiss use 1. */
  groups: number
  /** Default best-of for matches in this stage. */
  bestOf: BestOf
  /** Optional best-of override for finals (single/double elim grand final). */
  finalBestOf?: BestOf
  /**
   * How many teams advance to the next stage.
   * - round_robin / gsl: per group (e.g. 2 = top 2 of each group)
   * - swiss: total (teams reaching `swissWins`)
   * - single/double elim used as a non-final stage: total survivors (power of 2)
   * - last stage: 0 (it crowns the champion)
   */
  advancePerGroup: number
  /** single_elim: play a 3rd place match. */
  thirdPlaceMatch?: boolean
  /** double_elim: grand final bracket reset if lower bracket team wins. */
  grandFinalReset?: boolean
  /** round_robin: play each opponent twice. */
  doubleRoundRobin?: boolean
  /** swiss: wins to qualify (default 3) and losses to be eliminated (default 3). */
  swissWins?: number
  swissLosses?: number
  /** Minutes between rounds when auto-scheduling. */
  roundIntervalMinutes: number
}

export type StageStatus = 'pending' | 'ongoing' | 'finished'

export interface StageGroup {
  id: ID
  name: string // "Grupo A"
  teamIds: ID[]
}

export interface Stage {
  id: ID
  tournamentId: ID
  name: string // "Fase Suíça", "Playoffs"
  order: number // 0-based
  format: StageFormat
  config: StageConfig
  seeding: SeedingMethod
  status: StageStatus
  groups: StageGroup[]
  /** Teams that entered this stage, in seed order. */
  participantIds: ID[]
  /** Filled when the stage finishes: teams that advance, in seed order for next stage. */
  advancedIds: ID[]
  startsAt?: ISODate
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'waitlist' | 'withdrawn'

export interface Registration {
  id: ID
  tournamentId: ID
  teamId: ID
  /** Snapshot of roster used in this tournament (locked when tournament starts). */
  rosterUserIds: ID[]
  status: RegistrationStatus
  seed?: number
  createdAt: ISODate
  /** Check-in for the tournament (not per match), optional. */
  checkedInAt?: ISODate | null
}

export interface Tournament {
  id: ID
  slug: string
  name: string
  /** Short tagline shown on cards. */
  tagline?: string
  description: string // markdown-ish plain text
  rules: string // plain text with line breaks
  seasonId: ID
  status: TournamentStatus
  /** Two hex colors for generated banner gradient. */
  bannerColors: [string, string]
  bannerUrl?: string | null
  /** e.g. "R$ 2.000 + medalhas" */
  prize?: string
  prizePool?: number // BRL, for sorting/display
  tier: 'open' | 'amateur' | 'pro' | 'invitational'
  region: string // "Brasil", "Sudeste"...
  minTeams: number
  maxTeams: number
  /** Minimum players per roster (5 starters) and max (with reserves + coach). */
  minRoster: number
  maxRoster: number
  minGcLevel?: number
  registrationOpensAt: ISODate
  registrationClosesAt: ISODate
  startsAt: ISODate
  endsAt?: ISODate
  /** Minutes before each match that check-in opens / closes (W.O. after close). */
  checkInOpensMinutes: number
  checkInClosesMinutes: number
  /** Minutes the other captain has to confirm a reported score before it auto-confirms. */
  reportConfirmMinutes: number
  placementPoints: PlacementPoints[]
  stageIds: ID[]
  createdBy: ID
  createdAt: ISODate
  updatedAt: ISODate
  /** Final placements, filled when finished: teamId → placement (1 = champion). */
  placements?: { teamId: ID; placement: number; points: number }[]
  championTeamId?: ID | null
  /** Soft delete: deleted tournaments are shown in "Competições arquivadas". */
  deletedAt?: ISODate | null
  deletedBy?: ID | null
  deletedReason?: string | null
  /** Pinned/featured on home. */
  featured?: boolean
}

/* ───────────────────────── Matches ───────────────────────── */

export type MatchStatus =
  | 'pending' // teams not yet known (TBD)
  | 'scheduled' // both teams known, before check-in window
  | 'checkin' // check-in window open
  | 'ready' // both checked in → lobby info visible, go play on GamersClub
  | 'awaiting_confirmation' // one captain reported, waiting for other captain
  | 'disputed' // reports conflict or contested → admin
  | 'finished'
  | 'walkover' // finished by W.O.
  | 'cancelled'

export type BracketSide = 'upper' | 'lower' | 'grand_final' | 'third_place'

/** Where a TBD slot gets its team from. */
export interface MatchSlotSource {
  type: 'winner' | 'loser' | 'seed' | 'group'
  matchId?: ID
  seed?: number
  groupId?: ID
  groupPosition?: number
}

export interface ScoreReport {
  teamId: ID // team whose captain reported
  reportedBy: ID // userId
  scoreA: number // maps (bo3) or rounds (bo1) for team A
  scoreB: number
  /** GamersClub match URL — the source of truth in disputes. */
  matchUrl: string
  /** Optional rounds per map, e.g. [[13, 9], [10, 13], [13, 7]]. */
  maps?: { map: CsMap; roundsA: number; roundsB: number }[]
  note?: string
  at: ISODate
}

export type CsMap = 'Mirage' | 'Inferno' | 'Nuke' | 'Ancient' | 'Anubis' | 'Dust2' | 'Train' | 'Overpass' | 'Vertigo'

export interface MatchResult {
  scoreA: number
  scoreB: number
  winnerId: ID | null // null only for double W.O./cancel
  source: 'agreement' | 'auto_confirm' | 'admin' | 'walkover' | 'bye'
  maps?: ScoreReport['maps']
  matchUrl?: string
  decidedAt: ISODate
  decidedBy?: ID
  /**
   * Variação de Elo aplicada por este resultado (A e B). Ausente em byes e W.O. (que não mexem no Elo).
   * Permite desfazer o Elo ao corrigir um resultado e reconstruir o Elo de temporadas passadas.
   */
  eloDelta?: { A: number; B: number }
}

export type MatchEventType =
  | 'created'
  | 'scheduled'
  | 'checkin_opened'
  | 'checked_in'
  | 'lobby_ready'
  | 'reported'
  | 'confirmed'
  | 'contested'
  | 'dispute_opened'
  | 'dispute_resolved'
  | 'walkover'
  | 'rescheduled'
  | 'admin_override'
  | 'finished'

export interface MatchEvent {
  id: ID
  type: MatchEventType
  at: ISODate
  actorId?: ID
  teamId?: ID
  message: string
}

export interface Match {
  id: ID
  tournamentId: ID
  stageId: ID
  groupId?: ID
  /** 1-based round number within its bracket side / group. */
  round: number
  /** 0-based position inside the round (top to bottom). */
  position: number
  side?: BracketSide
  /** Human label, e.g. "Quartas de final", "Rodada 2 (1-0)". */
  label: string
  teamAId: ID | null
  teamBId: ID | null
  sourceA?: MatchSlotSource
  sourceB?: MatchSlotSource
  /** For winners/losers propagation. */
  nextMatchId?: ID | null
  nextMatchSlot?: 'A' | 'B'
  loserNextMatchId?: ID | null
  loserNextMatchSlot?: 'A' | 'B'
  bestOf: BestOf
  scheduledAt: ISODate | null
  status: MatchStatus
  checkIn: { A: ISODate | null; B: ISODate | null }
  /** Lobby: GamersClub room instructions; host team creates it. */
  lobby: {
    code: string // e.g. "ARENA-7F3K"
    password: string
    hostTeamId: ID | null
    gcRoomUrl?: string // optional link to GC lobby, filled by host captain
    /** Side pick / notes visible in the room. */
    notes?: string
  }
  reports: { A?: ScoreReport; B?: ScoreReport }
  result?: MatchResult
  disputeId?: ID | null
  events: MatchEvent[]
  /** Swiss: record of team A/B before this match, e.g. "1-0". */
  swissRecord?: string
}

/* ───────────────────────── Disputes & support ───────────────────────── */

export type DisputeStatus = 'open' | 'in_review' | 'resolved'

export interface Dispute {
  id: ID
  matchId: ID
  tournamentId: ID
  openedBy: ID // userId (captain) or 'system' when reports conflict
  reason: string
  status: DisputeStatus
  createdAt: ISODate
  assignedAdminId?: ID | null
  resolution?: {
    scoreA: number
    scoreB: number
    winnerId: ID | null
    note: string
    resolvedBy: ID
    resolvedAt: ISODate
  }
  /** Internal admin notes + messages from captains. */
  messages: { id: ID; authorId: ID; body: string; at: ISODate; internal?: boolean }[]
}

export type TicketCategory = 'match' | 'dispute' | 'account' | 'team' | 'bug' | 'other'
export type TicketStatus = 'open' | 'answered' | 'closed'

export interface SupportTicket {
  id: ID
  userId: ID
  subject: string
  category: TicketCategory
  status: TicketStatus
  relatedMatchId?: ID
  relatedTournamentId?: ID
  createdAt: ISODate
  updatedAt: ISODate
  messages: { id: ID; authorId: ID; body: string; at: ISODate }[]
}

/* ───────────────────────── Notifications & audit ───────────────────────── */

export type NotificationType =
  | 'match_scheduled'
  | 'checkin_open'
  | 'match_ready'
  | 'opponent_reported'
  | 'result_confirmed'
  | 'dispute_opened'
  | 'dispute_resolved'
  | 'walkover'
  | 'invite_received'
  | 'invite_accepted'
  | 'join_request'
  | 'registration_approved'
  | 'registration_rejected'
  | 'tournament_started'
  | 'stage_advanced'
  | 'tournament_finished'
  | 'support_reply'
  | 'system'

export interface Notification {
  id: ID
  userId: ID
  type: NotificationType
  title: string
  body: string
  /** In-app route, e.g. "/partidas/m_123". */
  href?: string
  createdAt: ISODate
  readAt: ISODate | null
}

export interface AuditLogEntry {
  id: ID
  actorId: ID
  action: string // e.g. "tournament.delete", "dispute.resolve"
  targetType: 'tournament' | 'stage' | 'match' | 'team' | 'user' | 'dispute' | 'ticket' | 'system'
  targetId: ID
  summary: string // human-readable pt-BR
  at: ISODate
}

/* ───────────────────────── Root DB ───────────────────────── */

export interface Database {
  version: number
  users: Record<ID, User>
  teams: Record<ID, Team>
  memberships: TeamMembershipRecord[]
  invites: Record<ID, TeamInvite>
  joinRequests: Record<ID, JoinRequest>
  freeAgentPosts: Record<ID, FreeAgentPost>
  seasons: Record<ID, Season>
  rankingSnapshots: RankingSnapshot[]
  tournaments: Record<ID, Tournament>
  stages: Record<ID, Stage>
  registrations: Record<ID, Registration>
  matches: Record<ID, Match>
  disputes: Record<ID, Dispute>
  tickets: Record<ID, SupportTicket>
  notifications: Record<ID, Notification>
  audit: AuditLogEntry[]
}

/** Derived (never stored): standings row for group/swiss tables and ranking. */
export interface StandingRow {
  teamId: ID
  played: number
  wins: number
  losses: number
  draws: number
  /** Maps won/lost (bo3) or rounds won/lost (bo1). */
  scoreFor: number
  scoreAgainst: number
  diff: number
  points: number
  position: number
  /** Swiss/group outcome. */
  status?: 'advanced' | 'eliminated' | 'alive'
}

export interface TeamRankingRow {
  teamId: ID
  position: number
  previousPosition: number | null
  points: number
  elo: number
  eloDelta: number
  wins: number
  losses: number
  titles: number
  /** Last 5 results, most recent first. */
  form: ('W' | 'L')[]
}
