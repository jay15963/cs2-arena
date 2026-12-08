/**
 * Ações do store como funções sobre um banco de trabalho (`env.w`, criado por `beginTx`).
 * Cada ação valida sessão, permissões e regras de negócio e devolve `Result` com erro em pt-BR.
 * Se a ação falhar, o store descarta o banco de trabalho (as ações são transacionais).
 */
import { isSettled, needsAdminDecision, appendEvent } from '@/domain/bracket/progression'
import { validateStagePlanRange } from '@/domain/bracket/validate'
import {
  GC_LEVEL_MAX,
  GC_LEVEL_MIN,
  HEX_COLOR_PATTERN,
  MAX_AUDIT_ENTRIES,
  MIN_PLAYERS_TO_REGISTER,
  ROSTER_SLOT_LIMITS,
  TEAM_TAG_PATTERN,
} from '@/domain/constants'
import {
  ACTIVE_REGISTRATION_STATUSES,
  activeRegistration,
  isAdmin,
  matchRosterIds,
  sideOfTeam,
  teamLabel,
  teamLockingTournament,
  teamName,
  tournamentMatches,
  tournamentNotStarted,
  tournamentStages,
} from '@/domain/db'
import { validateTournamentDraft, type TournamentDraft } from '@/domain/draft'
import { ELO_INITIAL } from '@/domain/elo'
import type { EngineContext } from '@/domain/engine/context'
import { checkInWindow, processMatchDeadline } from '@/domain/engine/deadlines'
import { earliestStart } from '@/domain/engine/hooks'
import { finalizeMatch } from '@/domain/engine/matches'
import { simulateMatchResult } from '@/domain/engine/simulate'
import { advanceTournament, finishTournament, generateStage } from '@/domain/engine/stages'
import { slugify } from '@/domain/ids'
import {
  formatClock,
  formatMatchDate,
  matchHref,
  notifyAdmins,
  notifyCaptain,
  notifyMatchSide,
  notifyTeam,
  notifyUsers,
  scoreText,
  tournamentHref,
} from '@/domain/notify'
import { err, ok, plural, type Result } from '@/domain/result'
import { createRng } from '@/domain/rng'
import { validateMatchUrl, validateScore, walkoverScore } from '@/domain/score'
import { MINUTE, toIso } from '@/domain/time'
import type {
  AuditLogEntry,
  Database,
  Dispute,
  FreeAgentPost,
  ID,
  ISODate,
  Match,
  PlayerPosition,
  Registration,
  RegistrationStatus,
  RosterSlot,
  ScoreReport,
  Stage,
  SupportTicket,
  Team,
  TicketCategory,
  Tournament,
  TournamentStatus,
  User,
  UserRole,
} from '@/domain/types'

export interface ActionEnv {
  w: Database
  me: User | undefined
  ctx: EngineContext
}

/* ───────────────────────── Tipos de entrada ───────────────────────── */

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

/* ───────────────────────── Guardas e utilidades ───────────────────────── */

const nowIso = (env: ActionEnv): ISODate => env.ctx.now.toISOString()

function needUser(env: ActionEnv): Result<User> {
  const me = env.me ? env.w.users[env.me.id] : undefined
  if (!me) return err('Entre na sua conta para continuar.')
  if (me.bannedAt) return err('Sua conta está suspensa. Fale com o suporte.')
  return ok(me)
}

function needAdmin(env: ActionEnv): Result<User> {
  const me = needUser(env)
  if (!me.ok) return me
  if (!isAdmin(me.value)) return err('Apenas administradores podem fazer isso.')
  return me
}

function audit(env: ActionEnv, action: string, targetType: AuditLogEntry['targetType'], targetId: ID, summary: string): void {
  if (!env.me) return
  const entry: AuditLogEntry = {
    id: env.ctx.ids('a'),
    actorId: env.me.id,
    action,
    targetType,
    targetId,
    summary,
    at: nowIso(env),
  }
  const next = [...env.w.audit, entry]
  env.w.audit = next.length > MAX_AUDIT_ENTRIES ? next.slice(next.length - MAX_AUDIT_ENTRIES) : next
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function getTeam(env: ActionEnv, teamId: ID): Result<Team> {
  const team = env.w.teams[teamId]
  if (!team) return err('Time não encontrado.')
  if (team.disbandedAt) return err('Este time foi dissolvido.')
  return ok(team)
}

/** Capitão do time (ou admin, quando `allowAdmin`). */
function needCaptain(env: ActionEnv, teamId: ID, allowAdmin = false): Result<{ me: User; team: Team }> {
  const me = needUser(env)
  if (!me.ok) return me
  const team = getTeam(env, teamId)
  if (!team.ok) return team
  if (team.value.captainId !== me.value.id && !(allowAdmin && isAdmin(me.value))) {
    return err('Apenas o capitão do time pode fazer isso.')
  }
  return ok({ me: me.value, team: team.value })
}

function lockError(env: ActionEnv, teamId: ID): string | null {
  const t = teamLockingTournament(env.w, teamId)
  return t ? `Elenco travado: ${teamName(env.w, teamId)} está disputando ${t.name}.` : null
}

/** Admin agindo por uma função de capitão (não é o capitão do time): a ação vai para a auditoria. */
function actingAsAdmin(me: User, team: Team): boolean {
  return team.captainId !== me.id && isAdmin(me)
}

/** Jogadores de linha (sem o coach): o limite do elenco é de 5 titulares e 2 reservas. */
function playerCount(team: Team): number {
  return team.members.filter((m) => m.slot !== 'coach').length
}

/** Tira o jogador do elenco inscrito pelo time nos campeonatos que ainda não começaram. */
function dropFromRegisteredRosters(env: ActionEnv, teamId: ID, userId: ID): void {
  for (const r of Object.values(env.w.registrations)) {
    if (r.teamId !== teamId || !ACTIVE_REGISTRATION_STATUSES.has(r.status) || !r.rosterUserIds.includes(userId)) continue
    if (!tournamentNotStarted(env.w.tournaments[r.tournamentId])) continue
    env.w.registrations[r.id] = { ...r, rosterUserIds: r.rosterUserIds.filter((id) => id !== userId) }
  }
}

/**
 * Encerra as inscrições ativas do time nos campeonatos que ainda não começaram (time dissolvido ou
 * suspenso). Devolve os nomes dos campeonatos afetados.
 */
function dropTeamRegistrations(env: ActionEnv, teamId: ID, status: 'withdrawn' | 'rejected'): string[] {
  const names: string[] = []
  for (const r of Object.values(env.w.registrations)) {
    if (r.teamId !== teamId || !ACTIVE_REGISTRATION_STATUSES.has(r.status)) continue
    const t = env.w.tournaments[r.tournamentId]
    if (!t || !tournamentNotStarted(t)) continue
    const next = { ...r, status } as Registration
    delete next.seed
    env.w.registrations[r.id] = next
    names.push(t.name)
  }
  return names
}

/** Time deixa de existir: fecha anúncios, cancela convites e pedidos e retira as inscrições. */
function retireTeam(env: ActionEnv, teamId: ID): string[] {
  const at = nowIso(env)
  for (const post of Object.values(env.w.freeAgentPosts)) {
    if (post.teamId === teamId && post.active) env.w.freeAgentPosts[post.id] = { ...post, active: false }
  }
  for (const inv of Object.values(env.w.invites)) {
    if (inv.teamId === teamId && inv.status === 'pending') env.w.invites[inv.id] = { ...inv, status: 'cancelled', respondedAt: at }
  }
  for (const jr of Object.values(env.w.joinRequests)) {
    if (jr.teamId === teamId && jr.status === 'pending') {
      env.w.joinRequests[jr.id] = { ...jr, status: 'cancelled', respondedAt: at }
    }
  }
  return dropTeamRegistrations(env, teamId, 'withdrawn')
}

function closeMembership(env: ActionEnv, userId: ID, teamId: ID): void {
  const at = nowIso(env)
  env.w.memberships = env.w.memberships.map((r) =>
    r.userId === userId && r.teamId === teamId && r.leftAt === null ? { ...r, leftAt: at } : r,
  )
}

/** Cancela convites/pedidos pendentes do usuário e encerra seu anúncio "procura time". */
function clearPendingFor(env: ActionEnv, userId: ID, except?: ID): void {
  const at = nowIso(env)
  for (const inv of Object.values(env.w.invites)) {
    if (inv.userId === userId && inv.status === 'pending' && inv.id !== except) {
      env.w.invites[inv.id] = { ...inv, status: 'cancelled', respondedAt: at }
    }
  }
  for (const jr of Object.values(env.w.joinRequests)) {
    if (jr.userId === userId && jr.status === 'pending' && jr.id !== except) {
      env.w.joinRequests[jr.id] = { ...jr, status: 'cancelled', respondedAt: at }
    }
  }
  for (const post of Object.values(env.w.freeAgentPosts)) {
    if (post.userId === userId && post.kind === 'lft' && post.active) {
      env.w.freeAgentPosts[post.id] = { ...post, active: false }
    }
  }
}

function slotCount(team: Team, slot: RosterSlot, excludeUserId?: ID): number {
  return team.members.filter((m) => m.slot === slot && m.userId !== excludeUserId).length
}

/** Adiciona o usuário ao elenco (titular se houver vaga, senão reserva). */
function addMember(env: ActionEnv, teamId: ID, userId: ID, exceptPending?: ID): Result {
  const team = getTeam(env, teamId)
  if (!team.ok) return team
  if (team.value.bannedAt) return err('Este time está suspenso.')
  const user = env.w.users[userId]
  if (!user) return err('Jogador não encontrado.')
  if (user.bannedAt) return err(`${user.nickname} está com a conta suspensa.`)
  if (user.teamId) return err(`${user.nickname} já faz parte de um time.`)
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  const slot: RosterSlot | null =
    slotCount(team.value, 'starter') < ROSTER_SLOT_LIMITS.starter
      ? 'starter'
      : slotCount(team.value, 'reserve') < ROSTER_SLOT_LIMITS.reserve
        ? 'reserve'
        : null
  if (!slot) return err('O elenco está completo (5 titulares e 2 reservas).')
  const at = nowIso(env)
  env.w.teams[teamId] = { ...team.value, members: [...team.value.members, { userId, slot, joinedAt: at }] }
  env.w.users[userId] = { ...user, teamId }
  env.w.memberships = [...env.w.memberships, { userId, teamId, joinedAt: at, leftAt: null }]
  clearPendingFor(env, userId, exceptPending)
  return ok()
}

function validateTeamFields(env: ActionEnv, patch: TeamPatch, ignoreTeamId?: ID): Result<TeamPatch> {
  const out: TeamPatch = { ...patch }
  if (patch.name !== undefined) {
    const name = patch.name.trim().replace(/\s+/g, ' ')
    if (name.length < 3 || name.length > 24) return err('O nome do time precisa ter de 3 a 24 caracteres.')
    const clash = Object.values(env.w.teams).some(
      (t) => t.id !== ignoreTeamId && !t.disbandedAt && norm(t.name) === norm(name),
    )
    if (clash) return err('Já existe um time com esse nome.')
    out.name = name
  }
  if (patch.tag !== undefined) {
    const tag = patch.tag.trim().toUpperCase()
    if (!TEAM_TAG_PATTERN.test(tag)) return err('A tag precisa ter de 2 a 5 letras ou números, sem espaços.')
    const clash = Object.values(env.w.teams).some((t) => t.id !== ignoreTeamId && !t.disbandedAt && t.tag === tag)
    if (clash) return err('Essa tag já é usada por outro time.')
    out.tag = tag
  }
  if (patch.color !== undefined && !HEX_COLOR_PATTERN.test(patch.color)) return err('Escolha uma cor válida (ex.: #FFB21A).')
  if (patch.bio !== undefined) {
    const bio = patch.bio.trim()
    if (bio.length > 280) return err('A descrição do time pode ter até 280 caracteres.')
    out.bio = bio
  }
  if (patch.state !== undefined) {
    const state = patch.state.trim().toUpperCase()
    if (state && !/^[A-Z]{2}$/.test(state)) return err('Informe a UF com 2 letras (ex.: SP).')
    out.state = state || undefined
  }
  if (patch.logoUrl !== undefined && patch.logoUrl !== null && patch.logoUrl.trim() && !isHttpUrl(patch.logoUrl.trim())) {
    return err('O link do logo precisa começar com http:// ou https://.')
  }
  if (patch.logoUrl !== undefined) out.logoUrl = patch.logoUrl?.trim() || null
  return ok(out)
}

/* ───────────────────────── Perfil ───────────────────────── */

export function updateProfile(env: ActionEnv, patch: ProfilePatch): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const next: User = { ...me.value }
  if (patch.nickname !== undefined) {
    const nick = patch.nickname.trim()
    if (nick.length < 2 || nick.length > 16) return err('O nick precisa ter de 2 a 16 caracteres.')
    if (/\s{2,}/.test(nick)) return err('O nick não pode ter espaços seguidos.')
    const clash = Object.values(env.w.users).some((u) => u.id !== me.value.id && norm(u.nickname) === norm(nick))
    if (clash) return err('Esse nick já está em uso.')
    next.nickname = nick
  }
  if (patch.realName !== undefined) {
    const name = patch.realName.trim()
    if (name.length > 60) return err('O nome pode ter até 60 caracteres.')
    next.realName = name || undefined
  }
  if (patch.bio !== undefined) {
    const bio = patch.bio.trim()
    if (bio.length > 280) return err('A bio pode ter até 280 caracteres.')
    next.bio = bio || undefined
  }
  if (patch.positions !== undefined) {
    const valid: PlayerPosition[] = ['entry', 'awp', 'igl', 'support', 'lurker', 'rifler', 'coach']
    const unique = [...new Set(patch.positions)]
    if (unique.some((p) => !valid.includes(p))) return err('Escolha funções válidas.')
    if (unique.length > 3) return err('Escolha até 3 funções.')
    next.positions = unique
  }
  if (patch.gcLevel !== undefined) {
    if (!Number.isInteger(patch.gcLevel) || patch.gcLevel < GC_LEVEL_MIN || patch.gcLevel > GC_LEVEL_MAX) {
      return err(`O nível GC vai de ${GC_LEVEL_MIN} a ${GC_LEVEL_MAX}.`)
    }
    next.gcLevel = patch.gcLevel
  }
  if (patch.gcProfileUrl !== undefined) {
    const url = patch.gcProfileUrl.trim()
    if (url && !isHttpUrl(url)) return err('O link do perfil na GamersClub precisa começar com http:// ou https://.')
    next.gcProfileUrl = url || undefined
  }
  if (patch.state !== undefined) {
    const state = patch.state.trim().toUpperCase()
    if (state && !/^[A-Z]{2}$/.test(state)) return err('Informe a UF com 2 letras (ex.: SP).')
    next.state = state || undefined
  }
  env.w.users[me.value.id] = next
  return ok()
}

/* ───────────────────────── Times ───────────────────────── */

export function createTeam(env: ActionEnv, input: CreateTeamInput): Result<ID> {
  const me = needUser(env)
  if (!me.ok) return me
  if (me.value.teamId) return err('Você já faz parte de um time. Saia dele para criar outro.')
  const fields = validateTeamFields(env, {
    name: input.name,
    tag: input.tag,
    color: input.color,
    ...(input.state !== undefined ? { state: input.state } : {}),
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
  })
  if (!fields.ok) return fields
  const id = env.ctx.ids('t')
  const at = nowIso(env)
  const team: Team = {
    id,
    name: fields.value.name as string,
    tag: fields.value.tag as string,
    logoUrl: fields.value.logoUrl ?? null,
    color: input.color.toUpperCase(),
    captainId: me.value.id,
    members: [{ userId: me.value.id, slot: 'starter', joinedAt: at }],
    createdAt: at,
    elo: ELO_INITIAL,
  }
  if (fields.value.state) team.state = fields.value.state
  if (fields.value.bio) team.bio = fields.value.bio
  env.w.teams[id] = team
  env.w.users[me.value.id] = { ...me.value, teamId: id }
  env.w.memberships = [...env.w.memberships, { userId: me.value.id, teamId: id, joinedAt: at, leftAt: null }]
  clearPendingFor(env, me.value.id)
  return ok(id)
}

export function updateTeam(env: ActionEnv, teamId: ID, patch: TeamPatch): Result {
  const cap = needCaptain(env, teamId, true)
  if (!cap.ok) return cap
  const fields = validateTeamFields(env, patch, teamId)
  if (!fields.ok) return fields
  const next: Team = { ...cap.value.team, ...fields.value }
  if (fields.value.color) next.color = fields.value.color.toUpperCase()
  env.w.teams[teamId] = next
  if (actingAsAdmin(cap.value.me, cap.value.team)) audit(env, 'team.update', 'team', teamId, `Editou o time ${next.name}.`)
  return ok()
}

export function inviteToTeam(env: ActionEnv, teamId: ID, userId: ID, message?: string): Result {
  const cap = needCaptain(env, teamId)
  if (!cap.ok) return cap
  const { me, team } = cap.value
  if (team.bannedAt) return err('Este time está suspenso.')
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  const user = env.w.users[userId]
  if (!user) return err('Jogador não encontrado.')
  if (user.id === me.id) return err('Você já está no time.')
  if (user.bannedAt) return err(`${user.nickname} está com a conta suspensa.`)
  if (user.teamId === teamId) return err(`${user.nickname} já está no seu time.`)
  if (user.teamId) return err(`${user.nickname} já faz parte de outro time.`)
  if (playerCount(team) >= ROSTER_SLOT_LIMITS.starter + ROSTER_SLOT_LIMITS.reserve) {
    return err('O elenco está completo (5 titulares e 2 reservas).')
  }
  const pending = Object.values(env.w.invites).some((i) => i.teamId === teamId && i.userId === userId && i.status === 'pending')
  if (pending) return err(`Já existe um convite pendente para ${user.nickname}.`)
  const text = message?.trim()
  if (text && text.length > 300) return err('A mensagem do convite pode ter até 300 caracteres.')
  const id = env.ctx.ids('inv')
  env.w.invites[id] = {
    id,
    teamId,
    userId,
    invitedBy: me.id,
    status: 'pending',
    createdAt: nowIso(env),
    ...(text ? { message: text } : {}),
  }
  notifyUsers(env.w, env.ctx, [userId], {
    type: 'invite_received',
    title: `Convite para ${team.name}`,
    body: `${me.nickname} convidou você para o elenco.`,
    href: '/perfil',
  })
  return ok()
}

/** Capitão cancela um convite enviado. */
export function cancelInvite(env: ActionEnv, inviteId: ID): Result {
  const inv = env.w.invites[inviteId]
  if (!inv) return err('Convite não encontrado.')
  const cap = needCaptain(env, inv.teamId, true)
  if (!cap.ok) return cap
  if (inv.status !== 'pending') return err('Este convite já foi respondido.')
  env.w.invites[inviteId] = { ...inv, status: 'cancelled', respondedAt: nowIso(env) }
  if (actingAsAdmin(cap.value.me, cap.value.team)) {
    const nick = env.w.users[inv.userId]?.nickname ?? 'jogador'
    audit(env, 'team.invite_cancel', 'team', inv.teamId, `Cancelou o convite do ${cap.value.team.name} para ${nick}.`)
  }
  return ok()
}

export function respondInvite(env: ActionEnv, inviteId: ID, accept: boolean): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const inv = env.w.invites[inviteId]
  if (!inv || inv.userId !== me.value.id) return err('Convite não encontrado.')
  if (inv.status !== 'pending') return err('Este convite já foi respondido ou cancelado.')
  const team = env.w.teams[inv.teamId]
  if (!accept) {
    env.w.invites[inviteId] = { ...inv, status: 'declined', respondedAt: nowIso(env) }
    notifyCaptain(env.w, env.ctx, inv.teamId, {
      type: 'system',
      title: 'Convite recusado',
      body: `${me.value.nickname} recusou o convite para o ${team?.name ?? 'time'}.`,
      href: `/times/${inv.teamId}/gerenciar`,
    })
    return ok()
  }
  const added = addMember(env, inv.teamId, me.value.id, inviteId)
  if (!added.ok) return added
  env.w.invites[inviteId] = { ...inv, status: 'accepted', respondedAt: nowIso(env) }
  notifyCaptain(env.w, env.ctx, inv.teamId, {
    type: 'invite_accepted',
    title: 'Convite aceito',
    body: `${me.value.nickname} entrou no ${team?.name ?? 'time'}.`,
    href: `/times/${inv.teamId}/gerenciar`,
  })
  return ok()
}

export function requestToJoin(env: ActionEnv, teamId: ID, message?: string): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const team = getTeam(env, teamId)
  if (!team.ok) return team
  if (team.value.bannedAt) return err('Este time está suspenso.')
  if (me.value.teamId === teamId) return err('Você já faz parte deste time.')
  if (me.value.teamId) return err('Você já faz parte de um time. Saia dele antes de pedir para entrar em outro.')
  const pending = Object.values(env.w.joinRequests).some(
    (r) => r.teamId === teamId && r.userId === me.value.id && r.status === 'pending',
  )
  if (pending) return err('Você já pediu para entrar neste time. Aguarde a resposta do capitão.')
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  if (playerCount(team.value) >= ROSTER_SLOT_LIMITS.starter + ROSTER_SLOT_LIMITS.reserve) {
    return err('O elenco deste time está completo.')
  }
  const text = message?.trim()
  if (text && text.length > 300) return err('A mensagem pode ter até 300 caracteres.')
  const id = env.ctx.ids('jr')
  env.w.joinRequests[id] = {
    id,
    teamId,
    userId: me.value.id,
    status: 'pending',
    createdAt: nowIso(env),
    ...(text ? { message: text } : {}),
  }
  notifyCaptain(env.w, env.ctx, teamId, {
    type: 'join_request',
    title: 'Pedido de entrada',
    body: `${me.value.nickname} quer entrar no ${team.value.name}.`,
    href: `/times/${teamId}/gerenciar`,
  })
  return ok()
}

/** Jogador cancela o próprio pedido de entrada. */
export function cancelJoinRequest(env: ActionEnv, requestId: ID): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const jr = env.w.joinRequests[requestId]
  if (!jr || jr.userId !== me.value.id) return err('Pedido não encontrado.')
  if (jr.status !== 'pending') return err('Este pedido já foi respondido.')
  env.w.joinRequests[requestId] = { ...jr, status: 'cancelled', respondedAt: nowIso(env) }
  return ok()
}

export function respondJoinRequest(env: ActionEnv, requestId: ID, accept: boolean): Result {
  const jr = env.w.joinRequests[requestId]
  if (!jr) return err('Pedido não encontrado.')
  const cap = needCaptain(env, jr.teamId)
  if (!cap.ok) return cap
  if (jr.status !== 'pending') return err('Este pedido já foi respondido ou cancelado.')
  if (!accept) {
    env.w.joinRequests[requestId] = { ...jr, status: 'declined', respondedAt: nowIso(env) }
    notifyUsers(env.w, env.ctx, [jr.userId], {
      type: 'system',
      title: 'Pedido recusado',
      body: `O ${cap.value.team.name} não aceitou seu pedido de entrada desta vez.`,
      href: '/free-agents',
    })
    return ok()
  }
  const added = addMember(env, jr.teamId, jr.userId, requestId)
  if (!added.ok) return added
  env.w.joinRequests[requestId] = { ...jr, status: 'accepted', respondedAt: nowIso(env) }
  notifyUsers(env.w, env.ctx, [jr.userId], {
    type: 'invite_accepted',
    title: 'Pedido aceito',
    body: `Você agora faz parte do ${cap.value.team.name}.`,
    href: `/times/${jr.teamId}`,
  })
  return ok()
}

export function removeMember(env: ActionEnv, teamId: ID, userId: ID): Result {
  const cap = needCaptain(env, teamId, true)
  if (!cap.ok) return cap
  const { team } = cap.value
  if (!team.members.some((m) => m.userId === userId)) return err('Este jogador não está no elenco.')
  if (team.captainId === userId) return err('Transfira a capitania antes de remover o capitão.')
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  env.w.teams[teamId] = { ...team, members: team.members.filter((m) => m.userId !== userId) }
  const user = env.w.users[userId]
  if (user) env.w.users[userId] = { ...user, teamId: null }
  closeMembership(env, userId, teamId)
  dropFromRegisteredRosters(env, teamId, userId)
  const byAdmin = actingAsAdmin(cap.value.me, team)
  notifyUsers(env.w, env.ctx, [userId], {
    type: 'system',
    title: 'Você saiu do elenco',
    body: byAdmin ? `A organização removeu você do ${team.name}.` : `O capitão removeu você do ${team.name}.`,
    href: `/times/${teamId}`,
  })
  if (byAdmin) {
    notifyCaptain(env.w, env.ctx, teamId, {
      type: 'system',
      title: 'Elenco alterado pela organização',
      body: `${user?.nickname ?? 'Um jogador'} foi removido do ${team.name} pela organização.`,
      href: `/times/${teamId}/gerenciar`,
    })
    audit(env, 'team.remove_member', 'team', teamId, `Removeu ${user?.nickname ?? 'um jogador'} do ${team.name}.`)
  }
  return ok()
}

export function setMemberSlot(env: ActionEnv, teamId: ID, userId: ID, slot: RosterSlot): Result {
  const cap = needCaptain(env, teamId, true)
  if (!cap.ok) return cap
  const { team } = cap.value
  const member = team.members.find((m) => m.userId === userId)
  if (!member) return err('Este jogador não está no elenco.')
  if (member.slot === slot) return ok()
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  if (slotCount(team, slot, userId) >= ROSTER_SLOT_LIMITS[slot]) {
    const label = slot === 'starter' ? 'titulares (máx. 5)' : slot === 'reserve' ? 'reservas (máx. 2)' : 'coach (máx. 1)'
    return err(`Não há vaga de ${label}.`)
  }
  env.w.teams[teamId] = { ...team, members: team.members.map((m) => (m.userId === userId ? { ...m, slot } : m)) }
  if (actingAsAdmin(cap.value.me, team)) {
    const label = slot === 'starter' ? 'titular' : slot === 'reserve' ? 'reserva' : 'coach'
    audit(env, 'team.slot', 'team', teamId, `Definiu ${env.w.users[userId]?.nickname ?? 'um jogador'} como ${label} no ${team.name}.`)
  }
  return ok()
}

export function transferCaptain(env: ActionEnv, teamId: ID, userId: ID): Result {
  const cap = needCaptain(env, teamId, true)
  if (!cap.ok) return cap
  const { team } = cap.value
  if (team.captainId === userId) return err('Este jogador já é o capitão.')
  if (!team.members.some((m) => m.userId === userId)) return err('A capitania só pode ir para alguém do elenco.')
  const user = env.w.users[userId]
  if (!user || user.bannedAt) return err('Este jogador não pode ser capitão no momento.')
  env.w.teams[teamId] = { ...team, captainId: userId }
  notifyUsers(env.w, env.ctx, [userId], {
    type: 'system',
    title: 'Você é o novo capitão',
    body: `Agora você gerencia o elenco e as partidas do ${team.name}.`,
    href: `/times/${teamId}/gerenciar`,
  })
  if (actingAsAdmin(cap.value.me, team)) {
    notifyUsers(env.w, env.ctx, [team.captainId], {
      type: 'system',
      title: 'Capitania transferida pela organização',
      body: `${user.nickname} agora é o capitão do ${team.name}.`,
      href: `/times/${teamId}`,
    })
    audit(env, 'team.captain', 'team', teamId, `Transferiu a capitania do ${team.name} para ${user.nickname}.`)
  }
  return ok()
}

export function leaveTeam(env: ActionEnv): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const teamId = me.value.teamId
  const team = teamId ? env.w.teams[teamId] : undefined
  if (!teamId || !team) return err('Você não faz parte de um time.')
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  const others = team.members.filter((m) => m.userId !== me.value.id)
  if (team.captainId === me.value.id && others.length > 0) {
    return err('Você é o capitão: transfira a capitania antes de sair do time.')
  }
  const at = nowIso(env)
  if (others.length === 0) {
    env.w.teams[teamId] = { ...team, members: [], disbandedAt: at }
    retireTeam(env, teamId)
  } else {
    dropFromRegisteredRosters(env, teamId, me.value.id)
    env.w.teams[teamId] = { ...team, members: others }
    notifyCaptain(env.w, env.ctx, teamId, {
      type: 'system',
      title: 'Jogador saiu do time',
      body: `${me.value.nickname} saiu do ${team.name}.`,
      href: `/times/${teamId}/gerenciar`,
    })
  }
  env.w.users[me.value.id] = { ...me.value, teamId: null }
  closeMembership(env, me.value.id, teamId)
  return ok()
}

/* ───────────────────────── Free agents ───────────────────────── */

export function upsertFreeAgentPost(env: ActionEnv, input: FreeAgentPostInput): Result<ID> {
  const me = needUser(env)
  if (!me.ok) return me
  const message = input.message.trim()
  const availability = input.availability.trim()
  if (message.length < 10) return err('Escreva uma mensagem com pelo menos 10 caracteres.')
  if (message.length > 500) return err('A mensagem pode ter até 500 caracteres.')
  if (!availability) return err('Informe sua disponibilidade (ex.: Seg–Sex 20h–00h).')
  if (availability.length > 80) return err('A disponibilidade pode ter até 80 caracteres.')
  if (!input.positions.length) return err('Escolha pelo menos uma função.')
  if (input.minGcLevel != null && (input.minGcLevel < GC_LEVEL_MIN || input.minGcLevel > GC_LEVEL_MAX)) {
    return err(`O nível GC vai de ${GC_LEVEL_MIN} a ${GC_LEVEL_MAX}.`)
  }
  let teamId: ID | undefined
  if (input.kind === 'lft') {
    if (me.value.teamId) return err('Você já está num time. Para buscar jogadores, publique como time (procura jogadores).')
  } else {
    teamId = input.teamId ?? me.value.teamId ?? undefined
    if (!teamId) return err('Escolha o time que está procurando jogadores.')
    const cap = needCaptain(env, teamId)
    if (!cap.ok) return cap
  }
  const existing = input.id
    ? env.w.freeAgentPosts[input.id]
    : Object.values(env.w.freeAgentPosts).find(
        (p) => p.active && p.kind === input.kind && (input.kind === 'lft' ? p.userId === me.value.id : p.teamId === teamId),
      )
  if (input.id && (!existing || (existing.userId !== me.value.id && !isAdmin(me.value)))) {
    return err('Anúncio não encontrado.')
  }
  const id = existing?.id ?? env.ctx.ids('fa')
  const post: FreeAgentPost = {
    id,
    kind: input.kind,
    userId: existing?.userId ?? me.value.id,
    positions: [...new Set(input.positions)],
    availability,
    message,
    createdAt: existing?.createdAt ?? nowIso(env),
    active: true,
  }
  if (teamId) post.teamId = teamId
  if (input.minGcLevel != null) post.minGcLevel = input.minGcLevel
  env.w.freeAgentPosts[id] = post
  return ok(id)
}

export function closeFreeAgentPost(env: ActionEnv, postId: ID): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const post = env.w.freeAgentPosts[postId]
  if (!post) return err('Anúncio não encontrado.')
  const isCaptainOfPostTeam = !!post.teamId && env.w.teams[post.teamId]?.captainId === me.value.id
  if (post.userId !== me.value.id && !isCaptainOfPostTeam && !isAdmin(me.value)) {
    return err('Você não pode encerrar este anúncio.')
  }
  if (!post.active) return ok()
  env.w.freeAgentPosts[postId] = { ...post, active: false }
  return ok()
}

/* ───────────────────────── Inscrições ───────────────────────── */

export function registerTeam(env: ActionEnv, tournamentId: ID, rosterUserIds: ID[]): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const teamId = me.value.teamId
  if (!teamId) return err('Você precisa ter um time para se inscrever. Crie um time ou entre em um.')
  const cap = needCaptain(env, teamId)
  if (!cap.ok) return err('Apenas o capitão pode inscrever o time.')
  const { team } = cap.value
  if (team.bannedAt) return err('Seu time está suspenso e não pode se inscrever.')
  const t = env.w.tournaments[tournamentId]
  if (!t || t.deletedAt) return err('Campeonato não encontrado.')
  if (t.status !== 'registration') return err('As inscrições deste campeonato não estão abertas.')
  const now = env.ctx.now.getTime()
  if (now < Date.parse(t.registrationOpensAt)) {
    return err(`As inscrições abrem em ${formatMatchDate(t.registrationOpensAt)}.`)
  }
  if (now > Date.parse(t.registrationClosesAt)) return err('O prazo de inscrição deste campeonato terminou.')
  if (activeRegistration(env.w, tournamentId, teamId)) return err('Seu time já está inscrito neste campeonato.')

  const roster = [...new Set(rosterUserIds)]
  const membersById = new Map(team.members.map((m) => [m.userId, m]))
  if (roster.some((id) => !membersById.has(id))) return err('Só jogadores do seu time podem entrar no elenco inscrito.')
  const players = roster.filter((id) => membersById.get(id)?.slot !== 'coach')
  const minPlayers = Math.max(MIN_PLAYERS_TO_REGISTER, t.minRoster)
  if (players.length < minPlayers) {
    const missing = minPlayers - players.length
    return err(
      `O elenco precisa de pelo menos ${minPlayers} jogadores (sem contar o coach). ${missing === 1 ? 'Falta 1' : `Faltam ${missing}`}.`,
    )
  }
  if (roster.length > t.maxRoster) return err(`O elenco inscrito pode ter no máximo ${plural(t.maxRoster, 'pessoa', 'pessoas')}.`)
  for (const id of roster) {
    const u = env.w.users[id]
    if (!u) return err('Um dos jogadores do elenco não foi encontrado.')
    if (u.bannedAt) return err(`${u.nickname} está com a conta suspensa e não pode jogar.`)
    if (t.minGcLevel && membersById.get(id)?.slot !== 'coach' && u.gcLevel < t.minGcLevel) {
      return err(`${u.nickname} está abaixo do nível GC mínimo do campeonato (${t.minGcLevel}).`)
    }
  }
  const approved = Object.values(env.w.registrations).filter(
    (r) => r.tournamentId === tournamentId && r.status === 'approved',
  ).length
  const id = env.ctx.ids('reg')
  const status: RegistrationStatus = approved >= t.maxTeams ? 'waitlist' : 'pending'
  env.w.registrations[id] = { id, tournamentId, teamId, rosterUserIds: roster, status, createdAt: nowIso(env), checkedInAt: null }
  notifyAdmins(env.w, env.ctx, {
    type: 'system',
    title: 'Nova inscrição',
    body: `${team.name} se inscreveu na ${t.name}.`,
    href: `/admin/campeonatos/${t.id}`,
  })
  return ok()
}

export function withdrawRegistration(env: ActionEnv, registrationId: ID): Result {
  const reg = env.w.registrations[registrationId]
  if (!reg) return err('Inscrição não encontrada.')
  const cap = needCaptain(env, reg.teamId, true)
  if (!cap.ok) return cap
  if (reg.status === 'withdrawn' || reg.status === 'rejected') return err('Esta inscrição não está ativa.')
  const t = env.w.tournaments[reg.tournamentId]
  if (t && (t.status === 'ongoing' || t.status === 'finished')) {
    return err('O campeonato já começou: não é possível cancelar a inscrição.')
  }
  env.w.registrations[registrationId] = { ...reg, status: 'withdrawn' }
  if (actingAsAdmin(cap.value.me, cap.value.team)) {
    notifyCaptain(env.w, env.ctx, reg.teamId, {
      type: 'system',
      title: 'Inscrição retirada pela organização',
      body: `A inscrição do ${cap.value.team.name} na ${t?.name ?? 'competição'} foi retirada pela organização.`,
      href: t ? tournamentHref(t.id) : '/campeonatos',
    })
    audit(env, 'registration.withdrawn', 'tournament', reg.tournamentId, `Retirou a inscrição de ${cap.value.team.name} na ${t?.name ?? 'competição'}.`)
  }
  return ok()
}

/* ───────────────────────── Partidas ───────────────────────── */

function getMatch(env: ActionEnv, matchId: ID): Result<Match> {
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  const t = env.w.tournaments[m.tournamentId]
  if (!t || t.deletedAt) return err('Esta partida pertence a um campeonato arquivado.')
  return ok(m)
}

/** Lado do usuário pelo elenco (qualquer jogador do elenco). */
function rosterSide(env: ActionEnv, m: Match, userId: ID): 'A' | 'B' | null {
  if (matchRosterIds(env.w, m, 'A').includes(userId)) return 'A'
  if (matchRosterIds(env.w, m, 'B').includes(userId)) return 'B'
  return null
}

/** Lado do capitão. */
function captainSide(env: ActionEnv, m: Match, userId: ID): 'A' | 'B' | null {
  if (m.teamAId && env.w.teams[m.teamAId]?.captainId === userId) return 'A'
  if (m.teamBId && env.w.teams[m.teamBId]?.captainId === userId) return 'B'
  return null
}

function statusBlock(m: Match): string | null {
  switch (m.status) {
    case 'pending':
      return 'Os times desta partida ainda não foram definidos.'
    case 'finished':
    case 'walkover':
      return 'Esta partida já terminou.'
    case 'cancelled':
      return 'Esta partida foi cancelada.'
    case 'disputed':
      return 'Esta partida está em disputa. Aguarde a decisão da organização.'
    default:
      return null
  }
}

export function checkIn(env: ActionEnv, matchId: ID): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const found = getMatch(env, matchId)
  if (!found.ok) return found
  processMatchDeadline(env.w, matchId, env.ctx)
  const m = env.w.matches[matchId] as Match
  const side = rosterSide(env, m, me.value.id)
  if (!side) return err('Apenas jogadores dos elencos desta partida podem fazer check-in.')
  if (m.status === 'scheduled') {
    const win = checkInWindow(env.w, m)
    return err(win ? `O check-in abre às ${formatClock(toIso(win.opensAt))}.` : 'O check-in ainda não abriu.')
  }
  if (m.status === 'ready' || m.status === 'awaiting_confirmation') return err('Seu time já fez check-in.')
  if (m.status === 'walkover') return err('O check-in já foi encerrado.')
  const blocked = statusBlock(m)
  if (blocked) return err(blocked)
  if (m.status !== 'checkin') return err('O check-in não está aberto.')
  if (m.checkIn[side]) return err('Seu time já fez check-in.')
  const at = nowIso(env)
  const teamId = (side === 'A' ? m.teamAId : m.teamBId) as ID
  let next: Match = { ...m, checkIn: { ...m.checkIn, [side]: at } as Match['checkIn'] }
  next = appendEvent(next, 'checked_in', `${me.value.nickname} fez check-in pelo ${teamLabel(env.w, teamId)}.`, at, {
    actorId: me.value.id,
    teamId,
  })
  if (next.checkIn.A && next.checkIn.B) {
    next = appendEvent(
      { ...next, status: 'ready' },
      'lobby_ready',
      `Os dois times fizeram check-in. Sala liberada: ${teamLabel(env.w, next.lobby.hostTeamId)} cria a sala na GamersClub.`,
      at,
    )
    env.w.matches[matchId] = next
    for (const s of ['A', 'B'] as const) {
      notifyMatchSide(env.w, env.ctx, next, s, {
        type: 'match_ready',
        title: 'Sala pronta',
        body: `Os dois times fizeram check-in. Código: ${next.lobby.code}.`,
        href: matchHref(matchId),
      })
    }
  } else {
    env.w.matches[matchId] = next
  }
  return ok()
}

export function setLobbyRoomUrl(env: ActionEnv, matchId: ID, url: string): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const found = getMatch(env, matchId)
  if (!found.ok) return found
  const m = found.value
  const side = rosterSide(env, m, me.value.id)
  const hostSide = sideOfTeam(m, m.lobby.hostTeamId)
  if (!isAdmin(me.value) && (!side || side !== hostSide)) {
    return err('Só o time anfitrião cria a sala e cola o link.')
  }
  if (m.status !== 'ready' && m.status !== 'checkin') {
    return err('O link da sala só pode ser informado durante o check-in ou com a sala pronta.')
  }
  const check = validateMatchUrl(url)
  if (!check.ok) return err(check.error ?? 'Link inválido.')
  const at = nowIso(env)
  const updated = appendEvent(
    { ...m, lobby: { ...m.lobby, gcRoomUrl: check.url as string } },
    'lobby_ready',
    `${teamLabel(env.w, m.lobby.hostTeamId)} criou a sala na GamersClub.`,
    at,
    { actorId: me.value.id },
  )
  env.w.matches[matchId] = updated
  const other = hostSide === 'A' ? 'B' : 'A'
  notifyMatchSide(env.w, env.ctx, updated, other, {
    type: 'match_ready',
    title: 'Sala criada na GamersClub',
    body: `${teamLabel(env.w, m.lobby.hostTeamId)} criou a sala. Entre pelo link na sala da partida.`,
    href: matchHref(matchId),
  })
  return ok()
}

function sameScore(a: Pick<ScoreReport, 'scoreA' | 'scoreB'>, b: Pick<ScoreReport, 'scoreA' | 'scoreB'>): boolean {
  return a.scoreA === b.scoreA && a.scoreB === b.scoreB
}

function reportLine(env: ActionEnv, m: Match, r: Pick<ScoreReport, 'scoreA' | 'scoreB'>): string {
  return `${teamLabel(env.w, m.teamAId)} ${scoreText(r.scoreA, r.scoreB)} ${teamLabel(env.w, m.teamBId)}`
}

function openDispute(env: ActionEnv, m: Match, openedBy: ID, reason: string): Match {
  const id = env.ctx.ids('d')
  const at = nowIso(env)
  const dispute: Dispute = {
    id,
    matchId: m.id,
    tournamentId: m.tournamentId,
    openedBy,
    reason,
    status: 'open',
    createdAt: at,
    assignedAdminId: null,
    messages: openedBy === 'system' ? [] : [{ id: env.ctx.ids('dm'), authorId: openedBy, body: reason, at }],
  }
  env.w.disputes[id] = dispute
  const updated = appendEvent(
    { ...m, status: 'disputed', disputeId: id },
    'dispute_opened',
    'Disputa aberta: a organização vai analisar os links da partida na GamersClub.',
    at,
  )
  env.w.matches[m.id] = updated
  const t = env.w.tournaments[m.tournamentId]
  for (const side of ['A', 'B'] as const) {
    const opponent = side === 'A' ? m.teamBId : m.teamAId
    notifyMatchSide(env.w, env.ctx, updated, side, {
      type: 'dispute_opened',
      title: 'Disputa aberta',
      body: `A partida contra ${teamLabel(env.w, opponent)} está em análise.`,
      href: matchHref(m.id),
    })
  }
  notifyAdmins(env.w, env.ctx, {
    type: 'dispute_opened',
    title: 'Nova disputa',
    body: `${teamLabel(env.w, m.teamAId)} x ${teamLabel(env.w, m.teamBId)} · ${t?.name ?? ''}: ${reason}`,
    href: '/admin/disputas',
  })
  return updated
}

export function reportScore(env: ActionEnv, matchId: ID, input: ReportScoreInput): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const found = getMatch(env, matchId)
  if (!found.ok) return found
  processMatchDeadline(env.w, matchId, env.ctx)
  const m = env.w.matches[matchId] as Match
  const side = captainSide(env, m, me.value.id)
  if (!side) return err('Apenas os capitães dos dois times podem informar o placar.')
  if (m.status === 'scheduled' || m.status === 'checkin') {
    return err('O placar só pode ser informado depois que os dois times fizerem check-in.')
  }
  const blocked = statusBlock(m)
  if (blocked) return err(blocked)
  if (m.status !== 'ready' && m.status !== 'awaiting_confirmation') return err('Não é possível informar o placar agora.')
  if (m.scheduledAt && env.ctx.now.getTime() < Date.parse(m.scheduledAt)) {
    return err(`A partida começa às ${formatClock(m.scheduledAt)}. Informe o placar depois de jogar.`)
  }
  const score = validateScore(m.bestOf, input.scoreA, input.scoreB, input.maps ? { maps: input.maps } : {})
  if (!score.ok) return err(score.error)
  const url = validateMatchUrl(input.matchUrl)
  if (!url.ok) return err(url.error ?? 'Link inválido.')
  const note = input.note?.trim()
  if (note && note.length > 300) return err('A observação pode ter até 300 caracteres.')

  const teamId = (side === 'A' ? m.teamAId : m.teamBId) as ID
  const at = nowIso(env)
  const report: ScoreReport = {
    teamId,
    reportedBy: me.value.id,
    scoreA: input.scoreA,
    scoreB: input.scoreB,
    matchUrl: url.url as string,
    at,
    ...(input.maps?.length ? { maps: input.maps } : {}),
    ...(note ? { note } : {}),
  }
  const other = side === 'A' ? 'B' : 'A'
  const otherReport = m.reports[other]
  const edited = !!m.reports[side]
  let next: Match = appendEvent(
    { ...m, reports: { ...m.reports, [side]: report } },
    'reported',
    `${me.value.nickname} (${teamLabel(env.w, teamId)}) ${edited ? 'corrigiu o placar para' : 'informou'} ${reportLine(env, m, report)}.`,
    at,
    { actorId: me.value.id, teamId },
  )

  if (otherReport) {
    if (sameScore(otherReport, report)) {
      next = appendEvent(next, 'confirmed', 'Os dois capitães informaram o mesmo placar.', at)
      env.w.matches[matchId] = next
      return finalizeMatch(
        env.w,
        matchId,
        {
          scoreA: report.scoreA,
          scoreB: report.scoreB,
          source: 'agreement',
          matchUrl: otherReport.matchUrl,
          ...((report.maps ?? otherReport.maps) ? { maps: report.maps ?? otherReport.maps } : {}),
        },
        env.ctx,
      )
    }
    env.w.matches[matchId] = next
    openDispute(
      env,
      next,
      'system',
      `Os capitães informaram placares diferentes: ${teamLabel(env.w, otherReport.teamId)} informou ${reportLine(env, m, otherReport)} e ${teamLabel(env.w, teamId)} informou ${reportLine(env, m, report)}.`,
    )
    return ok()
  }

  const t = env.w.tournaments[m.tournamentId] as Tournament
  env.w.matches[matchId] = { ...next, status: 'awaiting_confirmation' }
  notifyCaptain(env.w, env.ctx, other === 'A' ? m.teamAId : m.teamBId, {
    type: 'opponent_reported',
    title: 'Confirme o placar',
    body: `${teamLabel(env.w, teamId)} informou ${reportLine(env, m, report)}. Confirma sozinho em ${t.reportConfirmMinutes} min.`,
    href: matchHref(matchId),
  })
  return ok()
}

export function confirmScore(env: ActionEnv, matchId: ID): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const found = getMatch(env, matchId)
  if (!found.ok) return found
  processMatchDeadline(env.w, matchId, env.ctx)
  const m = env.w.matches[matchId] as Match
  const side = captainSide(env, m, me.value.id)
  if (!side) return err('Apenas o capitão adversário pode confirmar o placar.')
  if (m.status !== 'awaiting_confirmation') {
    return err(statusBlock(m) ?? 'Não há placar aguardando confirmação nesta partida.')
  }
  const other = side === 'A' ? 'B' : 'A'
  const theirs = m.reports[other]
  if (!theirs) return err('Aguarde o capitão adversário confirmar o placar que você informou.')
  const at = nowIso(env)
  const teamId = (side === 'A' ? m.teamAId : m.teamBId) as ID
  env.w.matches[matchId] = appendEvent(
    m,
    'confirmed',
    `${me.value.nickname} (${teamLabel(env.w, teamId)}) confirmou o placar ${reportLine(env, m, theirs)}.`,
    at,
    { actorId: me.value.id, teamId },
  )
  return finalizeMatch(
    env.w,
    matchId,
    {
      scoreA: theirs.scoreA,
      scoreB: theirs.scoreB,
      source: 'agreement',
      matchUrl: theirs.matchUrl,
      ...(theirs.maps ? { maps: theirs.maps } : {}),
    },
    env.ctx,
  )
}

export function contestScore(env: ActionEnv, matchId: ID, input: ContestScoreInput): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const found = getMatch(env, matchId)
  if (!found.ok) return found
  processMatchDeadline(env.w, matchId, env.ctx)
  const m = env.w.matches[matchId] as Match
  const side = captainSide(env, m, me.value.id)
  if (!side) return err('Apenas o capitão adversário pode contestar o placar.')
  if (m.status !== 'awaiting_confirmation') {
    return err(statusBlock(m) ?? 'Não há placar aguardando confirmação nesta partida.')
  }
  const other = side === 'A' ? 'B' : 'A'
  const theirs = m.reports[other]
  if (!theirs) return err('Você informou este placar. Para mudar, corrija o seu reporte.')
  const reason = input.reason.trim()
  if (reason.length < 10) return err('Explique o motivo da contestação (pelo menos 10 caracteres).')
  if (reason.length > 500) return err('O motivo pode ter até 500 caracteres.')
  const score = validateScore(m.bestOf, input.scoreA, input.scoreB, input.maps ? { maps: input.maps } : {})
  if (!score.ok) return err(score.error)
  const url = validateMatchUrl(input.matchUrl)
  if (!url.ok) return err(url.error ?? 'Link inválido.')
  if (sameScore(theirs, input)) return err('O placar informado é igual ao do adversário. Use "Está correto" para confirmar.')
  const teamId = (side === 'A' ? m.teamAId : m.teamBId) as ID
  const at = nowIso(env)
  const report: ScoreReport = {
    teamId,
    reportedBy: me.value.id,
    scoreA: input.scoreA,
    scoreB: input.scoreB,
    matchUrl: url.url as string,
    note: reason,
    at,
    ...(input.maps?.length ? { maps: input.maps } : {}),
  }
  const next = appendEvent(
    { ...m, reports: { ...m.reports, [side]: report } },
    'contested',
    `${me.value.nickname} (${teamLabel(env.w, teamId)}) contestou e informou ${reportLine(env, m, report)}.`,
    at,
    { actorId: me.value.id, teamId },
  )
  env.w.matches[matchId] = next
  openDispute(env, next, me.value.id, reason)
  return ok()
}

/** Mensagem de um jogador dos elencos na disputa (o admin usa `adminDisputeMessage`). */
export function disputeMessage(env: ActionEnv, disputeId: ID, body: string): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const d = env.w.disputes[disputeId]
  if (!d) return err('Disputa não encontrada.')
  const m = env.w.matches[d.matchId]
  if (!m || (!rosterSide(env, m, me.value.id) && !isAdmin(me.value))) {
    return err('Apenas os elencos da partida podem enviar mensagens nesta disputa.')
  }
  if (d.status === 'resolved') return err('Esta disputa já foi resolvida.')
  const text = body.trim()
  if (text.length < 2) return err('Escreva uma mensagem.')
  if (text.length > 1000) return err('A mensagem pode ter até 1000 caracteres.')
  env.w.disputes[disputeId] = {
    ...d,
    messages: [...d.messages, { id: env.ctx.ids('dm'), authorId: me.value.id, body: text, at: nowIso(env) }],
  }
  const admins = d.assignedAdminId ? [d.assignedAdminId] : null
  const input = {
    type: 'system' as const,
    title: 'Nova mensagem na disputa',
    body: `${me.value.nickname}: ${text.slice(0, 120)}`,
    href: '/admin/disputas',
  }
  if (admins) notifyUsers(env.w, env.ctx, admins, input)
  else notifyAdmins(env.w, env.ctx, input)
  return ok()
}

/* ───────────────────────── Notificações ───────────────────────── */

export function markNotificationRead(env: ActionEnv, id: ID): Result {
  const me = env.me
  const n = env.w.notifications[id]
  if (!me || !n || n.userId !== me.id || n.readAt) return ok()
  env.w.notifications[id] = { ...n, readAt: nowIso(env) }
  return ok()
}

export function markAllNotificationsRead(env: ActionEnv): Result {
  const me = env.me
  if (!me) return ok()
  const at = nowIso(env)
  for (const n of Object.values(env.w.notifications)) {
    if (n.userId === me.id && !n.readAt) env.w.notifications[n.id] = { ...n, readAt: at }
  }
  return ok()
}

/* ───────────────────────── Suporte ───────────────────────── */

export function openTicket(env: ActionEnv, input: OpenTicketInput): Result<ID> {
  const me = needUser(env)
  if (!me.ok) return me
  const subject = input.subject.trim()
  const message = (input.message ?? input.body ?? '').trim()
  if (subject.length < 4) return err('Escreva um assunto com pelo menos 4 caracteres.')
  if (subject.length > 120) return err('O assunto pode ter até 120 caracteres.')
  if (message.length < 10) return err('Descreva o problema com pelo menos 10 caracteres.')
  if (message.length > 2000) return err('A mensagem pode ter até 2000 caracteres.')
  if (input.relatedMatchId && !env.w.matches[input.relatedMatchId]) return err('A partida relacionada não foi encontrada.')
  const id = env.ctx.ids('tk')
  const at = nowIso(env)
  const ticket: SupportTicket = {
    id,
    userId: me.value.id,
    subject,
    category: input.category,
    status: 'open',
    createdAt: at,
    updatedAt: at,
    messages: [{ id: env.ctx.ids('tm'), authorId: me.value.id, body: message, at }],
  }
  const relatedTournament = input.relatedTournamentId ?? (input.relatedMatchId ? env.w.matches[input.relatedMatchId]?.tournamentId : undefined)
  if (input.relatedMatchId) ticket.relatedMatchId = input.relatedMatchId
  if (relatedTournament) ticket.relatedTournamentId = relatedTournament
  env.w.tickets[id] = ticket
  notifyAdmins(env.w, env.ctx, {
    type: 'system',
    title: 'Novo ticket de suporte',
    body: `${me.value.nickname}: ${subject}`,
    href: '/admin/suporte',
  })
  return ok(id)
}

export function replyTicket(env: ActionEnv, ticketId: ID, body: string): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const ticket = env.w.tickets[ticketId]
  if (!ticket) return err('Ticket não encontrado.')
  const admin = isAdmin(me.value)
  if (ticket.userId !== me.value.id && !admin) return err('Você não tem acesso a este ticket.')
  if (ticket.status === 'closed') return err('Este ticket está fechado. Abra um novo ticket se precisar.')
  const text = body.trim()
  if (text.length < 2) return err('Escreva uma mensagem.')
  if (text.length > 2000) return err('A mensagem pode ter até 2000 caracteres.')
  const at = nowIso(env)
  const fromStaff = admin && ticket.userId !== me.value.id
  env.w.tickets[ticketId] = {
    ...ticket,
    status: fromStaff ? 'answered' : 'open',
    updatedAt: at,
    messages: [...ticket.messages, { id: env.ctx.ids('tm'), authorId: me.value.id, body: text, at }],
  }
  if (fromStaff) {
    notifyUsers(env.w, env.ctx, [ticket.userId], {
      type: 'support_reply',
      title: 'Resposta do suporte',
      body: `${ticket.subject}.`,
      href: '/suporte',
    })
    audit(env, 'ticket.reply', 'ticket', ticketId, `Respondeu o ticket "${ticket.subject}".`)
  }
  return ok()
}

export function closeTicket(env: ActionEnv, ticketId: ID): Result {
  const me = needUser(env)
  if (!me.ok) return me
  const ticket = env.w.tickets[ticketId]
  if (!ticket) return err('Ticket não encontrado.')
  const admin = isAdmin(me.value)
  if (ticket.userId !== me.value.id && !admin) return err('Você não tem acesso a este ticket.')
  if (ticket.status === 'closed') return ok()
  env.w.tickets[ticketId] = { ...ticket, status: 'closed', updatedAt: nowIso(env) }
  if (admin && ticket.userId !== me.value.id) {
    audit(env, 'ticket.close', 'ticket', ticketId, `Fechou o ticket "${ticket.subject}".`)
  }
  return ok()
}

/* ───────────────────────── Admin: campeonatos ───────────────────────── */

const STATUS_LABEL: Record<TournamentStatus, string> = {
  draft: 'Rascunho',
  registration: 'Inscrições abertas',
  registration_closed: 'Inscrições encerradas',
  ongoing: 'Em andamento',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
}

function uniqueSlug(env: ActionEnv, name: string, ignoreId?: ID): string {
  const base = slugify(name) || 'campeonato'
  const taken = new Set(
    Object.values(env.w.tournaments)
      .filter((t) => t.id !== ignoreId)
      .map((t) => t.slug),
  )
  if (!taken.has(base)) return base
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`
    if (!taken.has(candidate)) return candidate
  }
}

function sameStageShape(a: Stage, b: { format: Stage['format']; config: Stage['config'] }): boolean {
  const ca = a.config
  const cb = b.config
  return (
    a.format === b.format &&
    ca.groups === cb.groups &&
    ca.bestOf === cb.bestOf &&
    (ca.finalBestOf ?? ca.bestOf) === (cb.finalBestOf ?? cb.bestOf) &&
    ca.advancePerGroup === cb.advancePerGroup &&
    !!ca.thirdPlaceMatch === !!cb.thirdPlaceMatch &&
    !!ca.grandFinalReset === !!cb.grandFinalReset &&
    !!ca.doubleRoundRobin === !!cb.doubleRoundRobin &&
    (ca.swissWins ?? 3) === (cb.swissWins ?? 3) &&
    (ca.swissLosses ?? 3) === (cb.swissLosses ?? 3)
  )
}

export function adminSaveTournament(env: ActionEnv, draft: TournamentDraft): Result<ID> {
  const me = needAdmin(env)
  if (!me.ok) return me
  const existing = draft.id ? env.w.tournaments[draft.id] : undefined
  if (draft.id && !existing) return err('Campeonato não encontrado.')
  if (existing?.status === 'finished') return err('Campeonatos finalizados não podem ser editados.')
  if (!env.w.seasons[draft.seasonId]) return err('Escolha uma temporada válida.')
  const targetStatus: TournamentStatus = existing
    ? draft.status && (draft.status === 'draft' || draft.status === 'registration') &&
      (existing.status === 'draft' || existing.status === 'registration')
      ? draft.status
      : existing.status
    : draft.status === 'registration'
      ? 'registration'
      : 'draft'
  const validation = validateTournamentDraft(draft, { publishing: targetStatus !== 'draft' })
  if (!validation.ok) {
    const stageError = validation.stagePlan.errors[0]?.message
    const first = validation.errors[0] as string
    return err(stageError && first.startsWith('Corrija os erros dos estágios') ? `${first} ${stageError}` : first)
  }
  if (
    existing &&
    targetStatus === 'draft' &&
    existing.status !== 'draft' &&
    Object.values(env.w.registrations).some((r) => r.tournamentId === existing.id && r.status !== 'withdrawn')
  ) {
    return err('Já há times inscritos: feche as inscrições em vez de voltar para rascunho.')
  }

  const at = nowIso(env)
  const tournamentId = existing?.id ?? env.ctx.ids('tn')
  const currentStages = existing ? tournamentStages(env.w, existing.id) : []
  const keptIds = new Set(draft.stages.map((s) => s.id).filter((x): x is ID => !!x))
  for (const s of currentStages) {
    if (s.status !== 'pending' && !keptIds.has(s.id)) {
      return err(`O estágio "${s.name}" já foi gerado e não pode ser removido.`)
    }
  }
  const stageIds: ID[] = []
  const nextStages: Stage[] = []
  for (let i = 0; i < draft.stages.length; i++) {
    const sd = draft.stages[i]
    if (!sd) continue
    const current = sd.id ? env.w.stages[sd.id] : undefined
    if (sd.id && (!current || current.tournamentId !== tournamentId)) return err('Estágio não encontrado neste campeonato.')
    if (current && current.status !== 'pending') {
      if (current.order !== i || !sameStageShape(current, sd)) {
        return err(`O estágio "${current.name}" já foi gerado: só o nome pode ser alterado.`)
      }
      nextStages.push({ ...current, name: sd.name.trim() || current.name })
      stageIds.push(current.id)
      continue
    }
    const stage: Stage = {
      id: current?.id ?? env.ctx.ids('st'),
      tournamentId,
      name: sd.name.trim() || `Estágio ${i + 1}`,
      order: i,
      format: sd.format,
      config: { ...sd.config },
      seeding: sd.seeding,
      status: 'pending',
      groups: [],
      participantIds: [],
      advancedIds: [],
    }
    if (sd.startsAt) stage.startsAt = sd.startsAt
    nextStages.push(stage)
    stageIds.push(stage.id)
  }
  for (const s of currentStages) if (!stageIds.includes(s.id)) delete env.w.stages[s.id]
  for (const s of nextStages) env.w.stages[s.id] = s

  const t: Tournament = {
    ...(existing ?? {
      createdBy: me.value.id,
      createdAt: at,
      placements: undefined,
      championTeamId: null,
    }),
    id: tournamentId,
    slug: existing && existing.name === draft.name.trim() ? existing.slug : uniqueSlug(env, draft.slug || draft.name, tournamentId),
    name: draft.name.trim(),
    description: draft.description.trim(),
    rules: draft.rules.trim(),
    seasonId: draft.seasonId,
    status: targetStatus,
    bannerColors: [...draft.bannerColors] as [string, string],
    tier: draft.tier,
    region: draft.region.trim() || 'Brasil',
    minTeams: draft.minTeams,
    maxTeams: draft.maxTeams,
    minRoster: draft.minRoster,
    maxRoster: draft.maxRoster,
    registrationOpensAt: draft.registrationOpensAt,
    registrationClosesAt: draft.registrationClosesAt,
    startsAt: draft.startsAt,
    checkInOpensMinutes: draft.checkInOpensMinutes,
    checkInClosesMinutes: draft.checkInClosesMinutes,
    reportConfirmMinutes: draft.reportConfirmMinutes,
    placementPoints: draft.placementPoints.map((p) => ({ ...p })),
    stageIds,
    updatedAt: at,
  } as Tournament
  const optional = ['tagline', 'bannerUrl', 'prize', 'prizePool', 'minGcLevel', 'endsAt', 'featured'] as const
  for (const key of optional) {
    const value = draft[key]
    if (value === undefined || value === '' || value === null) delete (t as Partial<Tournament>)[key]
    else (t as unknown as Record<string, unknown>)[key] = typeof value === 'string' ? value.trim() : value
  }
  if (t.placements === undefined) delete t.placements
  env.w.tournaments[tournamentId] = t
  if (t.status === 'registration' && existing?.status !== 'registration') notifyRegistrationOpen(env, t)
  audit(
    env,
    existing ? 'tournament.update' : 'tournament.create',
    'tournament',
    tournamentId,
    existing ? `Editou o campeonato ${t.name}.` : `Criou o campeonato ${t.name} (${STATUS_LABEL[t.status].toLowerCase()}).`,
  )
  return ok(tournamentId)
}

/** Avisa os capitães de que as inscrições abriram. */
function notifyRegistrationOpen(env: ActionEnv, t: Tournament): void {
  const captains = Object.values(env.w.teams)
    .filter((team) => !team.disbandedAt && !team.bannedAt)
    .map((team) => team.captainId)
  notifyUsers(env.w, env.ctx, captains, {
    type: 'system',
    title: `Inscrições abertas: ${t.name}`,
    body: `Inscreva seu time até ${formatMatchDate(t.registrationClosesAt)}.`,
    href: tournamentHref(t.id),
  })
}

const STATUS_TRANSITIONS: Record<TournamentStatus, TournamentStatus[]> = {
  draft: ['registration', 'cancelled'],
  registration: ['registration_closed', 'draft', 'cancelled'],
  registration_closed: ['registration', 'cancelled'],
  ongoing: ['cancelled'],
  finished: [],
  cancelled: ['draft'],
}

export function adminSetTournamentStatus(env: ActionEnv, tournamentId: ID, status: TournamentStatus): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (t.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de mudar o status.')
  if (t.status === status) return ok()
  if (status === 'ongoing') return err('Para iniciar o campeonato, gere o primeiro estágio.')
  if (status === 'finished') return err('Para encerrar o campeonato, use "Finalizar campeonato".')
  if (!STATUS_TRANSITIONS[t.status].includes(status)) {
    return err(`Não é possível mudar de "${STATUS_LABEL[t.status]}" para "${STATUS_LABEL[status]}".`)
  }
  if (status === 'registration') {
    const plan = validateStagePlanRange(tournamentStages(env.w, t.id), t.minTeams, t.maxTeams)
    if (!plan.ok) return err(`Corrija os estágios antes de abrir as inscrições: ${plan.errors[0]?.message ?? ''}`.trim())
  }
  if (status === 'draft' && Object.values(env.w.registrations).some((r) => r.tournamentId === t.id && r.status !== 'withdrawn')) {
    return err('Já há times inscritos: feche as inscrições em vez de voltar para rascunho.')
  }
  const at = nowIso(env)
  env.w.tournaments[tournamentId] = { ...t, status, updatedAt: at }
  const registeredTeams = Object.values(env.w.registrations)
    .filter((r) => r.tournamentId === t.id && (r.status === 'approved' || r.status === 'pending' || r.status === 'waitlist'))
    .map((r) => r.teamId)
  if (status === 'cancelled') {
    for (const m of Object.values(env.w.matches)) {
      if (m.tournamentId === t.id && !isSettled(m)) env.w.matches[m.id] = { ...m, status: 'cancelled' }
    }
    for (const teamId of registeredTeams) {
      notifyTeam(env.w, env.ctx, teamId, {
        type: 'system',
        title: 'Campeonato cancelado',
        body: `${t.name} foi cancelado pela organização.`,
        href: tournamentHref(t.id),
      })
    }
  }
  if (status === 'registration' && t.status === 'draft') notifyRegistrationOpen(env, t)
  if (status === 'registration_closed') {
    for (const teamId of registeredTeams) {
      notifyCaptain(env.w, env.ctx, teamId, {
        type: 'system',
        title: 'Inscrições encerradas',
        body: `As inscrições da ${t.name} foram encerradas. Fique de olho na chave.`,
        href: tournamentHref(t.id),
      })
    }
  }
  audit(env, 'tournament.status', 'tournament', t.id, `Mudou ${t.name} de "${STATUS_LABEL[t.status]}" para "${STATUS_LABEL[status]}".`)
  return ok()
}

export function adminDeleteTournament(env: ActionEnv, tournamentId: ID, reason: string): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (t.deletedAt) return err('Este campeonato já está arquivado.')
  const why = (reason ?? '').trim()
  if (why.length < 5) return err('Informe o motivo do arquivamento (pelo menos 5 caracteres).')
  if (why.length > 300) return err('O motivo pode ter até 300 caracteres.')
  // o destaque é mantido (as listas e a home ignoram campeonatos arquivados) para voltar ao reativar
  env.w.tournaments[tournamentId] = { ...t, deletedAt: nowIso(env), deletedBy: me.value.id, deletedReason: why }
  // campeonato anulado não conta para o Elo: desfaz as variações das partidas dele
  applyTournamentElo(env, tournamentId, -1)
  audit(env, 'tournament.delete', 'tournament', t.id, `Arquivou ${t.name}. Motivo: ${why}`)
  return ok()
}

/** Soma (`sign = 1`) ou desfaz (`sign = -1`) no Elo dos times as variações das partidas do campeonato. */
function applyTournamentElo(env: ActionEnv, tournamentId: ID, sign: 1 | -1): void {
  const deltas = new Map<ID, number>()
  for (const m of tournamentMatches(env.w, tournamentId)) {
    const d = m.result?.eloDelta
    if (!d || !m.teamAId || !m.teamBId) continue
    deltas.set(m.teamAId, (deltas.get(m.teamAId) ?? 0) + d.A)
    deltas.set(m.teamBId, (deltas.get(m.teamBId) ?? 0) + d.B)
  }
  for (const [teamId, delta] of deltas) {
    const team = env.w.teams[teamId]
    if (team && delta) env.w.teams[teamId] = { ...team, elo: team.elo + sign * delta }
  }
}

/**
 * Ao reativar um campeonato em andamento, os prazos que venceram enquanto ele estava arquivado (quando
 * ninguém podia fazer check-in nem responder) são reabertos: partidas com check-in vencido são
 * remarcadas e o prazo de confirmação de placar recomeça. Devolve quantas partidas mudaram.
 */
function reopenDeadlinesAfterArchive(env: ActionEnv, t: Tournament): number {
  if (t.status !== 'ongoing') return 0
  const now = env.ctx.now.getTime()
  const at = nowIso(env)
  let changed = 0
  for (const m of tournamentMatches(env.w, t.id)) {
    if ((m.status === 'scheduled' || m.status === 'checkin') && m.teamAId && m.teamBId && m.scheduledAt) {
      const closesAt = Date.parse(m.scheduledAt) - t.checkInClosesMinutes * MINUTE
      if (closesAt > now + 10 * MINUTE) continue
      const iso = toIso(earliestStart(env.w, m, env.ctx))
      const updated = appendEvent(
        { ...m, scheduledAt: iso, status: 'scheduled', checkIn: { A: null, B: null } },
        'rescheduled',
        `Campeonato reativado: partida remarcada para ${formatMatchDate(iso)}.`,
        at,
        { actorId: env.ctx.actorId ?? env.me?.id ?? 'system' },
      )
      env.w.matches[m.id] = updated
      for (const side of ['A', 'B'] as const) {
        const opponent = side === 'A' ? m.teamBId : m.teamAId
        notifyMatchSide(env.w, env.ctx, updated, side, {
          type: 'match_scheduled',
          title: 'Partida remarcada',
          body: `${t.name} voltou: vs ${teamLabel(env.w, opponent)} · ${formatMatchDate(iso)}`,
          href: matchHref(m.id),
        })
      }
      changed++
    } else if (m.status === 'awaiting_confirmation') {
      env.w.matches[m.id] = appendEvent(
        m,
        'rescheduled',
        `Campeonato reativado: o prazo de ${t.reportConfirmMinutes} min para confirmar o placar recomeça agora.`,
        at,
      )
      changed++
    }
  }
  return changed
}

export function adminRestoreTournament(env: ActionEnv, tournamentId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (!t.deletedAt) return err('Este campeonato não está arquivado.')
  const restored: Tournament = { ...t, deletedAt: null, deletedBy: null, deletedReason: null, updatedAt: nowIso(env) }
  env.w.tournaments[tournamentId] = restored
  applyTournamentElo(env, tournamentId, 1)
  const reopened = reopenDeadlinesAfterArchive(env, restored)
  audit(
    env,
    'tournament.restore',
    'tournament',
    t.id,
    `Reativou ${t.name} (volta como "${STATUS_LABEL[t.status]}").${reopened ? ` Prazos reabertos em ${plural(reopened, 'partida', 'partidas')}.` : ''}`,
  )
  return ok()
}

export function adminDuplicateTournament(env: ActionEnv, tournamentId: ID): Result<ID> {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  const id = env.ctx.ids('tn')
  const at = nowIso(env)
  const name = `${t.name} (cópia)`.slice(0, 60)
  const stageIds: ID[] = []
  for (const s of tournamentStages(env.w, t.id)) {
    const sid = env.ctx.ids('st')
    stageIds.push(sid)
    const copy: Stage = {
      id: sid,
      tournamentId: id,
      name: s.name,
      order: s.order,
      format: s.format,
      config: { ...s.config },
      seeding: s.seeding,
      status: 'pending',
      groups: [],
      participantIds: [],
      advancedIds: [],
    }
    env.w.stages[sid] = copy
  }
  const copy: Tournament = {
    ...t,
    id,
    slug: uniqueSlug(env, name),
    name,
    status: 'draft',
    stageIds,
    createdBy: me.value.id,
    createdAt: at,
    updatedAt: at,
    championTeamId: null,
    featured: false,
    deletedAt: null,
    deletedBy: null,
    deletedReason: null,
  }
  delete copy.placements
  delete copy.endsAt
  env.w.tournaments[id] = copy
  audit(env, 'tournament.duplicate', 'tournament', id, `Duplicou ${t.name} como rascunho.`)
  return ok(id)
}

export function adminSetRegistrationStatus(env: ActionEnv, registrationId: ID, status: RegistrationStatus): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const reg = env.w.registrations[registrationId]
  if (!reg) return err('Inscrição não encontrada.')
  const t = env.w.tournaments[reg.tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (reg.status === status) return ok()
  if (t.status === 'ongoing' || t.status === 'finished') return err('O campeonato já começou: as inscrições estão travadas.')
  const team = env.w.teams[reg.teamId]
  if (ACTIVE_REGISTRATION_STATUSES.has(status)) {
    if (!team || team.disbandedAt) return err('Este time foi dissolvido.')
    if (team.bannedAt) return err('Este time está suspenso.')
    const other = Object.values(env.w.registrations).find(
      (r) => r.id !== reg.id && r.tournamentId === t.id && r.teamId === reg.teamId && ACTIVE_REGISTRATION_STATUSES.has(r.status),
    )
    if (other) return err(`${team.name} já tem outra inscrição ativa neste campeonato.`)
  }
  if (status === 'approved' && team) {
    const approved = Object.values(env.w.registrations).filter(
      (r) => r.tournamentId === t.id && r.status === 'approved',
    ).length
    if (approved >= t.maxTeams) return err(`O limite de ${t.maxTeams} times aprovados já foi atingido.`)
  }
  env.w.registrations[registrationId] = { ...reg, status, ...(status !== 'approved' ? { seed: undefined } : {}) } as Registration
  if (status === 'approved') {
    notifyTeam(env.w, env.ctx, reg.teamId, {
      type: 'registration_approved',
      title: 'Inscrição aprovada',
      body: `${team?.name ?? 'Seu time'} está na ${t.name}.`,
      href: tournamentHref(t.id),
    })
  } else if (status === 'rejected') {
    notifyCaptain(env.w, env.ctx, reg.teamId, {
      type: 'registration_rejected',
      title: 'Inscrição recusada',
      body: `A inscrição do ${team?.name ?? 'seu time'} na ${t.name} não foi aprovada.`,
      href: tournamentHref(t.id),
    })
  }
  const verb: Record<RegistrationStatus, string> = {
    approved: 'Aprovou',
    rejected: 'Recusou',
    pending: 'Voltou para pendente',
    waitlist: 'Colocou em espera',
    withdrawn: 'Retirou',
  }
  audit(env, `registration.${status}`, 'tournament', t.id, `${verb[status]} a inscrição de ${team?.name ?? 'time'} na ${t.name}.`)
  return ok()
}

export function adminSetSeeds(env: ActionEnv, tournamentId: ID, orderedTeamIds: ID[]): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  const first = tournamentStages(env.w, t.id)[0]
  if (first && first.status !== 'pending') return err('O primeiro estágio já foi gerado: os seeds estão travados.')
  const approved = Object.values(env.w.registrations).filter((r) => r.tournamentId === t.id && r.status === 'approved')
  const byTeam = new Map(approved.map((r) => [r.teamId, r]))
  const unique = [...new Set(orderedTeamIds)]
  if (unique.some((id) => !byTeam.has(id))) return err('A lista de seeds só pode ter times com inscrição aprovada.')
  for (const r of approved) {
    const index = unique.indexOf(r.teamId)
    const next = { ...r } as Registration
    if (index >= 0) next.seed = index + 1
    else delete next.seed
    env.w.registrations[r.id] = next
  }
  audit(env, 'tournament.seeds', 'tournament', t.id, `Definiu os seeds de ${t.name} (${plural(unique.length, 'time', 'times')}).`)
  return ok()
}

export function adminGenerateStage(env: ActionEnv, stageId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const stage = env.w.stages[stageId]
  if (!stage) return err('Estágio não encontrado.')
  const t = env.w.tournaments[stage.tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  const isFirst = tournamentStages(env.w, t.id)[0]?.id === stageId
  if (isFirst && t.status !== 'registration_closed') {
    return err(
      t.status === 'registration' || t.status === 'draft'
        ? 'Feche as inscrições antes de gerar o primeiro estágio.'
        : 'Este campeonato não pode gerar o primeiro estágio agora.',
    )
  }
  const result = generateStage(env.w, stageId, env.ctx)
  if (!result.ok) return result
  const generated = env.w.stages[stageId] as Stage
  audit(
    env,
    'stage.generate',
    'stage',
    stageId,
    `Gerou ${generated.name} de ${t.name} com ${plural(generated.participantIds.length, 'time', 'times')}.`,
  )
  return ok()
}

export function adminAdvanceStage(env: ActionEnv, tournamentId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  const result = advanceTournament(env.w, tournamentId, env.ctx)
  if (!result.ok) return result
  if (result.value.kind === 'stage') {
    const s = env.w.stages[result.value.stageId] as Stage
    audit(env, 'stage.advance', 'stage', s.id, `Avançou ${t.name} para ${s.name} (${plural(s.participantIds.length, 'time', 'times')}).`)
  } else {
    audit(env, 'tournament.finish', 'tournament', t.id, `Finalizou ${t.name}. Campeão: ${teamName(env.w, result.value.championTeamId)}.`)
  }
  return ok()
}

export function adminFinishTournament(env: ActionEnv, tournamentId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const t = env.w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  const result = finishTournament(env.w, tournamentId, env.ctx)
  if (!result.ok) return result
  audit(env, 'tournament.finish', 'tournament', t.id, `Finalizou ${t.name}. Campeão: ${teamName(env.w, result.value.championTeamId)}.`)
  return ok()
}

/* ───────────────────────── Admin: partidas ───────────────────────── */

function resolveOpenDispute(env: ActionEnv, m: Match, resolution: { scoreA: number; scoreB: number; winnerId: ID | null; note: string }): void {
  if (!m.disputeId) return
  const d = env.w.disputes[m.disputeId]
  if (!d || d.status === 'resolved' || !env.me) return
  env.w.disputes[d.id] = {
    ...d,
    status: 'resolved',
    assignedAdminId: d.assignedAdminId ?? env.me.id,
    resolution: { ...resolution, resolvedBy: env.me.id, resolvedAt: nowIso(env) },
  }
}

function simulateOne(env: ActionEnv, matchId: ID, me: User): Result {
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  if (!m.teamAId || !m.teamBId) return err('Os dois times precisam estar definidos para simular.')
  if (m.status === 'disputed') return err('Resolva a disputa antes de simular esta partida.')
  if (isSettled(m) || needsAdminDecision(m)) return err('Esta partida já tem resultado.')
  const stage = env.w.stages[m.stageId]
  if (!stage || stage.status !== 'ongoing') return err('O estágio desta partida não está em andamento.')
  const rng = createRng(`${matchId}:${env.ctx.now.getTime()}:${Math.random()}`)
  const eloA = env.w.teams[m.teamAId]?.elo ?? ELO_INITIAL
  const eloB = env.w.teams[m.teamBId]?.elo ?? ELO_INITIAL
  const sim = simulateMatchResult(rng, m.bestOf, eloA, eloB)
  const at = nowIso(env)
  env.w.matches[matchId] = {
    ...m,
    checkIn: { A: m.checkIn.A ?? at, B: m.checkIn.B ?? at },
  }
  return finalizeMatch(
    env.w,
    matchId,
    {
      scoreA: sim.scoreA,
      scoreB: sim.scoreB,
      source: 'admin',
      decidedBy: me.id,
      matchUrl: sim.matchUrl,
      ...(sim.maps ? { maps: sim.maps } : {}),
      message: `Resultado simulado (demonstração): ${teamLabel(env.w, m.teamAId)} ${scoreText(sim.scoreA, sim.scoreB)} ${teamLabel(env.w, m.teamBId)}.`,
    },
    env.ctx,
  )
}

export function adminSimulateMatch(env: ActionEnv, matchId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  const result = simulateOne(env, matchId, me.value)
  if (!result.ok) return result
  const r = env.w.matches[matchId]?.result
  audit(
    env,
    'match.simulate',
    'match',
    matchId,
    `Simulou ${teamLabel(env.w, m.teamAId)} x ${teamLabel(env.w, m.teamBId)}${r ? ` (${scoreText(r.scoreA, r.scoreB)})` : ''}.`,
  )
  return ok()
}

/** Partidas jogáveis da rodada atual do estágio (sem disputa). */
export function playableRoundMatches(w: Database, stageId: ID): Match[] {
  const stage = w.stages[stageId]
  if (!stage) return []
  const playable = Object.values(w.matches).filter(
    (m) => m.stageId === stageId && !!m.teamAId && !!m.teamBId && !isSettled(m) && !needsAdminDecision(m) && m.status !== 'disputed',
  )
  if (!playable.length) return []
  if (stage.format === 'round_robin' || stage.format === 'swiss') {
    const minRound = Math.min(...playable.map((m) => m.round))
    return playable.filter((m) => m.round === minRound)
  }
  return playable
}

export function adminSimulateRound(env: ActionEnv, stageId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const stage = env.w.stages[stageId]
  if (!stage) return err('Estágio não encontrado.')
  if (stage.status !== 'ongoing') return err('Este estágio não está em andamento.')
  const targets = playableRoundMatches(env.w, stageId)
  if (!targets.length) {
    const disputed = Object.values(env.w.matches).some((m) => m.stageId === stageId && m.status === 'disputed')
    return err(disputed ? 'Só restam partidas em disputa: resolva-as primeiro.' : 'Não há partidas para simular neste estágio.')
  }
  for (const m of targets) {
    const current = env.w.matches[m.id]
    if (!current || isSettled(current)) continue
    const r = simulateOne(env, m.id, me.value)
    if (!r.ok) return r
  }
  audit(env, 'stage.simulate', 'stage', stageId, `Simulou ${plural(targets.length, 'partida', 'partidas')} de ${stage.name}.`)
  return ok()
}

export function adminSetMatchResult(env: ActionEnv, matchId: ID, input: AdminResultInput): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  if (!m.teamAId || !m.teamBId) return err('Os dois times precisam estar definidos.')
  if (input.winnerId == null) return err('Escolha o vencedor. Para eliminar os dois times, aplique W.O. duplo.')
  const score = validateScore(m.bestOf, input.scoreA, input.scoreB, { allowForfeit: true, ...(input.maps ? { maps: input.maps } : {}) })
  if (!score.ok) return err(score.error)
  const winnerBySide = score.winner === 'A' ? m.teamAId : m.teamBId
  if (input.winnerId !== winnerBySide) return err('O vencedor não corresponde ao placar.')
  const at = nowIso(env)
  const note = input.note?.trim()
  const wasDecided = isSettled(m)
  if (wasDecided) {
    env.w.matches[matchId] = appendEvent(m, 'admin_override', `Resultado corrigido pela organização.${note ? ` ${note}` : ''}`, at, {
      actorId: me.value.id,
    })
  }
  const line = `${teamLabel(env.w, m.teamAId)} ${scoreText(input.scoreA, input.scoreB)} ${teamLabel(env.w, m.teamBId)}`
  const url = m.reports.A?.matchUrl ?? m.reports.B?.matchUrl ?? m.result?.matchUrl
  const result = finalizeMatch(
    env.w,
    matchId,
    {
      scoreA: input.scoreA,
      scoreB: input.scoreB,
      winnerId: input.winnerId,
      source: 'admin',
      decidedBy: me.value.id,
      ...(input.maps?.length ? { maps: input.maps } : {}),
      ...(url ? { matchUrl: url } : {}),
      message: `Resultado definido pela organização: ${line}.${note ? ` ${note}` : ''}`,
    },
    env.ctx,
  )
  if (!result.ok) return result
  resolveOpenDispute(env, m, { scoreA: input.scoreA, scoreB: input.scoreB, winnerId: input.winnerId, note: note ?? 'Resultado definido pela organização.' })
  audit(env, 'match.set_result', 'match', matchId, `${wasDecided ? 'Corrigiu' : 'Definiu'} o resultado: ${line}.${note ? ` ${note}` : ''}`)
  return ok()
}

export function adminApplyWalkover(env: ActionEnv, matchId: ID, winnerTeamId: ID | null): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  if (!m.teamAId || !m.teamBId) return err('Os dois times precisam estar definidos.')
  if (winnerTeamId !== null && winnerTeamId !== m.teamAId && winnerTeamId !== m.teamBId) {
    return err('O vencedor precisa ser um dos times da partida.')
  }
  const winner: 'A' | 'B' | null = winnerTeamId === null ? null : winnerTeamId === m.teamAId ? 'A' : 'B'
  const score = walkoverScore(m.bestOf, winner)
  const message = winnerTeamId
    ? `W.O. aplicado pela organização: vitória de ${teamName(env.w, winnerTeamId)}.`
    : 'W.O. duplo aplicado pela organização: os dois times foram eliminados.'
  const result = finalizeMatch(
    env.w,
    matchId,
    { ...score, winnerId: winnerTeamId, source: 'walkover', decidedBy: me.value.id, message },
    env.ctx,
  )
  if (!result.ok) return result
  resolveOpenDispute(env, m, { ...score, winnerId: winnerTeamId, note: message })
  audit(env, 'match.walkover', 'match', matchId, message)
  return ok()
}

export function adminRescheduleMatch(env: ActionEnv, matchId: ID, isoDate: string): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const m = env.w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  const tournament = env.w.tournaments[m.tournamentId]
  if (tournament?.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de reagendar partidas.')
  if (tournament && tournament.status !== 'ongoing') return err('Este campeonato não está em andamento.')
  if (isSettled(m) || needsAdminDecision(m)) return err('Esta partida já terminou.')
  if (m.status === 'awaiting_confirmation' || m.status === 'disputed') {
    return err('Não é possível reagendar uma partida com placar informado.')
  }
  const when = Date.parse(isoDate)
  if (!Number.isFinite(when)) return err('Escolha uma data e um horário válidos.')
  if (when < env.ctx.now.getTime() + 5 * 60_000) return err('Escolha um horário no futuro.')
  const iso = toIso(when)
  const at = nowIso(env)
  const both = !!m.teamAId && !!m.teamBId
  const updated = appendEvent(
    {
      ...m,
      scheduledAt: iso,
      status: both ? 'scheduled' : 'pending',
      checkIn: { A: null, B: null },
    },
    'rescheduled',
    `Partida reagendada para ${formatMatchDate(iso)}.`,
    at,
    { actorId: me.value.id },
  )
  env.w.matches[matchId] = updated
  if (both) {
    for (const side of ['A', 'B'] as const) {
      const opponent = side === 'A' ? m.teamBId : m.teamAId
      notifyMatchSide(env.w, env.ctx, updated, side, {
        type: 'match_scheduled',
        title: 'Partida reagendada',
        body: `${tournament ? `${tournament.name} · ` : ''}vs ${teamLabel(env.w, opponent)} · ${formatMatchDate(iso)}`,
        href: matchHref(matchId),
      })
    }
  }
  audit(env, 'match.reschedule', 'match', matchId, `Reagendou ${teamLabel(env.w, m.teamAId)} x ${teamLabel(env.w, m.teamBId)} para ${formatMatchDate(iso)}.`)
  return ok()
}

export function adminResolveDispute(env: ActionEnv, disputeId: ID, input: AdminResultInput): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const d = env.w.disputes[disputeId]
  if (!d) return err('Disputa não encontrada.')
  if (d.status === 'resolved') return err('Esta disputa já foi resolvida.')
  const m = env.w.matches[d.matchId]
  if (!m || !m.teamAId || !m.teamBId) return err('Partida da disputa não encontrada.')
  if (input.winnerId == null) return err('Escolha o vencedor da partida.')
  const score = validateScore(m.bestOf, input.scoreA, input.scoreB, { allowForfeit: true, ...(input.maps ? { maps: input.maps } : {}) })
  if (!score.ok) return err(score.error)
  if ((score.winner === 'A' ? m.teamAId : m.teamBId) !== input.winnerId) return err('O vencedor não corresponde ao placar.')
  const note = (input.note ?? '').trim()
  if (note.length < 5) return err('Explique a decisão (pelo menos 5 caracteres). Os capitães vão ler.')
  const at = nowIso(env)
  const line = `${teamLabel(env.w, m.teamAId)} ${scoreText(input.scoreA, input.scoreB)} ${teamLabel(env.w, m.teamBId)}`
  const matching = [m.reports.A, m.reports.B].find((r) => r && r.scoreA === input.scoreA && r.scoreB === input.scoreB)
  const url = matching?.matchUrl ?? m.reports.A?.matchUrl ?? m.reports.B?.matchUrl
  const maps = input.maps?.length ? input.maps : matching?.maps
  env.w.matches[m.id] = appendEvent(m, 'dispute_resolved', `Disputa resolvida pela organização: ${line}. ${note}`, at, {
    actorId: me.value.id,
  })
  const result = finalizeMatch(
    env.w,
    m.id,
    {
      scoreA: input.scoreA,
      scoreB: input.scoreB,
      winnerId: input.winnerId,
      source: 'admin',
      decidedBy: me.value.id,
      notify: false,
      ...(url ? { matchUrl: url } : {}),
      ...(maps ? { maps } : {}),
    },
    env.ctx,
  )
  if (!result.ok) return result
  env.w.disputes[disputeId] = {
    ...d,
    status: 'resolved',
    assignedAdminId: d.assignedAdminId ?? me.value.id,
    resolution: { scoreA: input.scoreA, scoreB: input.scoreB, winnerId: input.winnerId, note, resolvedBy: me.value.id, resolvedAt: at },
  }
  const finished = env.w.matches[m.id] as Match
  for (const side of ['A', 'B'] as const) {
    notifyMatchSide(env.w, env.ctx, finished, side, {
      type: 'dispute_resolved',
      title: 'Disputa resolvida',
      body: `Resultado final: ${line}.`,
      href: matchHref(m.id),
    })
  }
  audit(env, 'dispute.resolve', 'dispute', disputeId, `Resolveu a disputa ${line}. ${note}`)
  return ok()
}

export function adminDisputeMessage(env: ActionEnv, disputeId: ID, body: string, internal: boolean): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const d = env.w.disputes[disputeId]
  if (!d) return err('Disputa não encontrada.')
  const text = body.trim()
  if (text.length < 2) return err('Escreva uma mensagem.')
  if (text.length > 1000) return err('A mensagem pode ter até 1000 caracteres.')
  const at = nowIso(env)
  const message = { id: env.ctx.ids('dm'), authorId: me.value.id, body: text, at, ...(internal ? { internal: true } : {}) }
  env.w.disputes[disputeId] = {
    ...d,
    status: d.status === 'open' ? 'in_review' : d.status,
    assignedAdminId: d.assignedAdminId ?? me.value.id,
    messages: [...d.messages, message],
  }
  const m = env.w.matches[d.matchId]
  if (!internal && m) {
    for (const teamId of [m.teamAId, m.teamBId]) {
      notifyCaptain(env.w, env.ctx, teamId, {
        type: 'system',
        title: 'Mensagem da organização',
        body: text.length > 140 ? `${text.slice(0, 137)}...` : text,
        href: matchHref(m.id),
      })
    }
  }
  audit(env, internal ? 'dispute.note' : 'dispute.message', 'dispute', disputeId, internal ? 'Adicionou nota interna na disputa.' : 'Enviou mensagem aos capitães na disputa.')
  return ok()
}

/* ───────────────────────── Admin: usuários e times ───────────────────────── */

export function adminSetUserRole(env: ActionEnv, userId: ID, role: UserRole): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const user = env.w.users[userId]
  if (!user) return err('Usuário não encontrado.')
  if (user.role === role) return ok()
  if (role !== 'admin' && user.role === 'admin') {
    const admins = Object.values(env.w.users).filter((u) => u.role === 'admin' && !u.bannedAt)
    if (admins.length <= 1) return err('É preciso manter pelo menos um administrador.')
  }
  env.w.users[userId] = { ...user, role }
  notifyUsers(env.w, env.ctx, [userId], {
    type: 'system',
    title: role === 'admin' ? 'Você agora é administrador' : 'Acesso de administrador removido',
    body: role === 'admin' ? 'Você tem acesso ao painel de administração.' : 'Sua conta voltou a ser de jogador.',
    href: role === 'admin' ? '/admin' : '/perfil',
  })
  audit(env, 'user.role', 'user', userId, `${role === 'admin' ? 'Promoveu' : 'Rebaixou'} ${user.nickname} ${role === 'admin' ? 'a administrador' : 'para jogador'}.`)
  return ok()
}

export function adminBanUser(env: ActionEnv, userId: ID, banned: boolean): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const user = env.w.users[userId]
  if (!user) return err('Usuário não encontrado.')
  if (userId === me.value.id) return err('Você não pode suspender a própria conta.')
  if (!!user.bannedAt === banned) return ok()
  env.w.users[userId] = { ...user, bannedAt: banned ? nowIso(env) : null }
  audit(env, banned ? 'user.ban' : 'user.unban', 'user', userId, `${banned ? 'Suspendeu' : 'Reativou'} a conta de ${user.nickname}.`)
  return ok()
}

export function adminBanTeam(env: ActionEnv, teamId: ID, banned: boolean): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const team = env.w.teams[teamId]
  if (!team) return err('Time não encontrado.')
  if (!!team.bannedAt === banned) return ok()
  env.w.teams[teamId] = { ...team, bannedAt: banned ? nowIso(env) : null }
  const dropped = banned ? dropTeamRegistrations(env, teamId, 'rejected') : []
  notifyTeam(env.w, env.ctx, teamId, {
    type: 'system',
    title: banned ? 'Time suspenso' : 'Suspensão encerrada',
    body: banned
      ? `${team.name} foi suspenso pela organização${dropped.length ? ' e saiu dos campeonatos que ainda não começaram' : ''}. Fale com o suporte para mais detalhes.`
      : `${team.name} pode voltar a se inscrever em campeonatos.`,
    href: '/suporte',
  })
  audit(
    env,
    banned ? 'team.ban' : 'team.unban',
    'team',
    teamId,
    `${banned ? 'Suspendeu' : 'Reativou'} o time ${team.name}.${dropped.length ? ` Inscrições recusadas: ${dropped.join(', ')}.` : ''}`,
  )
  return ok()
}

export function adminUpdateTeam(env: ActionEnv, teamId: ID, patch: AdminTeamPatch): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const team = env.w.teams[teamId]
  if (!team) return err('Time não encontrado.')
  const { elo, captainId, ...rest } = patch
  const fields = validateTeamFields(env, rest, teamId)
  if (!fields.ok) return fields
  const next: Team = { ...team, ...fields.value }
  if (fields.value.color) next.color = fields.value.color.toUpperCase()
  if (elo !== undefined) {
    if (!Number.isFinite(elo) || elo < 100 || elo > 4000) return err('O Elo precisa ficar entre 100 e 4000.')
    next.elo = Math.round(elo)
  }
  if (captainId !== undefined && captainId !== team.captainId) {
    if (!team.members.some((m) => m.userId === captainId)) return err('O capitão precisa ser alguém do elenco.')
    next.captainId = captainId
  }
  env.w.teams[teamId] = next
  audit(env, 'team.update', 'team', teamId, `Editou o time ${next.name}.`)
  return ok()
}

/** Dissolve o time (fica no histórico; membros ficam sem time). */
export function adminDisbandTeam(env: ActionEnv, teamId: ID): Result {
  const me = needAdmin(env)
  if (!me.ok) return me
  const team = env.w.teams[teamId]
  if (!team) return err('Time não encontrado.')
  if (team.disbandedAt) return err('Este time já foi dissolvido.')
  const locked = lockError(env, teamId)
  if (locked) return err(locked)
  for (const member of team.members) {
    const u = env.w.users[member.userId]
    if (u && u.teamId === teamId) env.w.users[u.id] = { ...u, teamId: null }
    closeMembership(env, member.userId, teamId)
  }
  notifyTeam(env.w, env.ctx, teamId, {
    type: 'system',
    title: 'Time dissolvido',
    body: `${team.name} foi dissolvido pela organização. O histórico do time continua público.`,
    href: `/times/${teamId}`,
  })
  env.w.teams[teamId] = { ...team, members: [], disbandedAt: nowIso(env) }
  const dropped = retireTeam(env, teamId)
  audit(
    env,
    'team.disband',
    'team',
    teamId,
    `Dissolveu o time ${team.name}.${dropped.length ? ` Inscrições retiradas: ${dropped.join(', ')}.` : ''}`,
  )
  return ok()
}
