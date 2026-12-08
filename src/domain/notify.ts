/**
 * Notificações geradas pelo motor/store (textos padrão do DESIGN §10.5) e formatação mínima de
 * datas para os textos (pt-BR, no fuso do aparelho — o mesmo de `src/lib/format.ts`, DESIGN §10.3,
 * para que notificação e interface mostrem o mesmo horário).
 */
import { MAX_NOTIFICATIONS_PER_USER } from './constants'
import { matchRosterIds, teamMemberIds } from './db'
import type { EngineContext } from './engine/context'
import type { Database, ID, ISODate, Match, Notification, NotificationType } from './types'

/** Fuso de referência dos campeonatos (citado nas regras como "Horário de Brasília"); a exibição usa o do aparelho. */
export const REFERENCE_TIME_ZONE = 'America/Sao_Paulo'

const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
const dayMonthFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** "Sáb, 14/12 · 20:00" */
export function formatMatchDate(iso: ISODate | null | undefined): string {
  if (!iso) return 'horário a definir'
  const d = new Date(iso)
  const weekday = weekdayFmt.format(d).replace('.', '')
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dayMonthFmt.format(d)} · ${timeFmt.format(d)}`
}

/** "19:55" */
export function formatClock(iso: ISODate | Date): string {
  return timeFmt.format(typeof iso === 'string' ? new Date(iso) : iso)
}

/** "13–9" (meia-risca, sem espaços). */
export function scoreText(a: number, b: number): string {
  return `${a}–${b}`
}

export interface NotificationInput {
  type: NotificationType
  title: string
  body: string
  href?: string
}

/** Cria notificações (uma por usuário, sem repetir) e poda o excesso por usuário. */
export function notifyUsers(w: Database, ctx: EngineContext, userIds: Iterable<ID>, input: NotificationInput): void {
  if (!ctx.notify) return
  const createdAt = ctx.now.toISOString()
  const targets = new Set<ID>()
  for (const id of userIds) if (id && w.users[id]) targets.add(id)
  if (!targets.size) return
  for (const userId of targets) {
    const id = ctx.ids('n')
    const n: Notification = { id, userId, type: input.type, title: input.title, body: input.body, createdAt, readAt: null }
    if (input.href) n.href = input.href
    w.notifications[id] = n
  }
  pruneNotifications(w, targets)
}

function pruneNotifications(w: Database, userIds: Set<ID>): void {
  const perUser = new Map<ID, Notification[]>()
  for (const n of Object.values(w.notifications)) {
    if (!userIds.has(n.userId)) continue
    const list = perUser.get(n.userId) ?? []
    list.push(n)
    perUser.set(n.userId, list)
  }
  for (const list of perUser.values()) {
    if (list.length <= MAX_NOTIFICATIONS_PER_USER) continue
    // remove primeiro as lidas mais antigas; depois as mais antigas
    const sorted = [...list].sort((a, b) => {
      const readA = a.readAt ? 0 : 1
      const readB = b.readAt ? 0 : 1
      return readA - readB || a.createdAt.localeCompare(b.createdAt)
    })
    for (const n of sorted.slice(0, list.length - MAX_NOTIFICATIONS_PER_USER)) delete w.notifications[n.id]
  }
}

export function notifyTeam(w: Database, ctx: EngineContext, teamId: ID | null | undefined, input: NotificationInput): void {
  if (!teamId) return
  notifyUsers(w, ctx, teamMemberIds(w.teams[teamId]), input)
}

export function notifyCaptain(w: Database, ctx: EngineContext, teamId: ID | null | undefined, input: NotificationInput): void {
  if (!teamId) return
  const captain = w.teams[teamId]?.captainId
  if (captain) notifyUsers(w, ctx, [captain], input)
}

/** Elenco do lado da partida (inscritos + membros atuais). */
export function notifyMatchSide(w: Database, ctx: EngineContext, match: Match, side: 'A' | 'B', input: NotificationInput): void {
  notifyUsers(w, ctx, matchRosterIds(w, match, side), input)
}

export function adminUserIds(w: Pick<Database, 'users'>): ID[] {
  return Object.values(w.users)
    .filter((u) => u.role === 'admin' && !u.bannedAt)
    .map((u) => u.id)
}

export function notifyAdmins(w: Database, ctx: EngineContext, input: NotificationInput): void {
  notifyUsers(
    w,
    ctx,
    adminUserIds(w).filter((id) => id !== ctx.actorId),
    input,
  )
}

export function matchHref(matchId: ID): string {
  return `/partidas/${matchId}`
}

export function tournamentHref(tournamentId: ID): string {
  return `/campeonatos/${tournamentId}`
}
