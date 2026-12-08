import { useApp } from '@/store/useApp'
import { useCurrentUser, useIsAdmin, useMyPendingActions, useMyTeam, useUnreadCount } from '@/store/selectors'
import type { NavBadgeKey } from './nav'

export type NavBadges = Record<NavBadgeKey, number>

/**
 * Números dos badges da navegação (DESIGN §4.7). Cada contagem é um seletor que devolve número, então a
 * navegação só re-renderiza quando o número muda.
 */
export function useNavBadges(): NavBadges {
  const user = useCurrentUser()
  const team = useMyTeam()
  const isAdmin = useIsAdmin()
  const unread = useUnreadCount()
  const pending = useMyPendingActions()
  const userId = user?.id ?? null
  const captainTeamId = team && user && team.captainId === user.id ? team.id : null

  const invites = useApp((s) => {
    if (!userId) return 0
    let n = 0
    for (const i of Object.values(s.db.invites)) if (i.userId === userId && i.status === 'pending') n++
    return n
  })
  const joinRequests = useApp((s) => {
    if (!captainTeamId) return 0
    let n = 0
    for (const r of Object.values(s.db.joinRequests)) if (r.teamId === captainTeamId && r.status === 'pending') n++
    return n
  })
  const ticketReplies = useApp((s) => {
    if (!userId) return 0
    let n = 0
    for (const t of Object.values(s.db.tickets)) if (t.userId === userId && t.status === 'answered') n++
    return n
  })
  const openDisputes = useApp((s) => {
    if (!isAdmin) return 0
    let n = 0
    for (const d of Object.values(s.db.disputes)) if (d.status !== 'resolved') n++
    return n
  })
  const pendingRegistrations = useApp((s) => {
    if (!isAdmin) return 0
    let n = 0
    for (const r of Object.values(s.db.registrations)) if (r.status === 'pending') n++
    return n
  })

  return {
    pendingActions: pending.length,
    unread,
    // Perfil: convites recebidos + pedidos de entrada no time (se capitão)
    invites: invites + joinRequests,
    joinRequests,
    ticketReplies,
    adminQueue: openDisputes + pendingRegistrations,
    openDisputes,
  }
}

/** Texto do badge para o nome acessível ("2 convites", "3 não lidas"). */
export function badgeA11y(key: NavBadgeKey, n: number): string {
  if (n <= 0) return ''
  const one = n === 1
  switch (key) {
    case 'pendingActions':
      return one ? '1 pendência' : `${n} pendências`
    case 'unread':
      return one ? '1 não lida' : `${n} não lidas`
    case 'invites':
      return one ? '1 convite ou pedido' : `${n} convites ou pedidos`
    case 'joinRequests':
      return one ? '1 pedido de entrada' : `${n} pedidos de entrada`
    case 'ticketReplies':
      return one ? '1 resposta nova' : `${n} respostas novas`
    case 'adminQueue':
      return one ? '1 item na fila' : `${n} itens na fila`
    case 'openDisputes':
      return one ? '1 disputa aberta' : `${n} disputas abertas`
  }
}
