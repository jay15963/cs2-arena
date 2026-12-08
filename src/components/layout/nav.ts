/**
 * Árvore única de navegação (DESIGN §4.4): drawer (< xl), sidebar (xl+), rail e bottom nav leem daqui.
 * Também concentra os metadados de rota (título padrão, rota-mãe do Voltar e breadcrumb).
 */
import {
  Bell,
  ClipboardList,
  Crown,
  Gavel,
  History,
  House,
  LayoutDashboard,
  LifeBuoy,
  Medal,
  Plus,
  ScrollText,
  Server,
  Shield,
  Swords,
  Trophy,
  UserCog,
  UserSearch,
  Users,
  UsersRound,
  CircleUserRound,
  type LucideIcon,
} from 'lucide-react'
import { generatePath, matchPath } from 'react-router'

/** Fonte de cada badge (DESIGN §4.7). */
export type NavBadgeKey = 'pendingActions' | 'unread' | 'invites' | 'joinRequests' | 'ticketReplies' | 'adminQueue' | 'openDisputes'

export interface NavItem {
  id: string
  label: string
  /** Rota; `:myTeamId` é trocado pelo time do usuário. */
  to: string
  icon: LucideIcon
  /** Ativo só na rota exata. */
  end?: boolean
  /** Já visível na bottom nav e no rail (o drawer esconde). */
  inBottomNav?: boolean
  /** Só para quem está logado. */
  auth?: boolean
  /** Condição de time. */
  requires?: 'team' | 'captain' | 'noTeam'
  badge?: NavBadgeKey
}

export interface NavGroup {
  id: string
  label: string
  items: NavItem[]
  auth?: boolean
  role?: 'admin'
}

export const navGroups: NavGroup[] = [
  {
    id: 'principal',
    label: 'Principal',
    items: [
      { id: 'inicio', label: 'Início', to: '/', icon: House, end: true, inBottomNav: true },
      { id: 'campeonatos', label: 'Campeonatos', to: '/campeonatos', icon: Trophy, inBottomNav: true },
      { id: 'partidas', label: 'Minhas partidas', to: '/minhas-partidas', icon: Swords, badge: 'pendingActions', auth: true },
      { id: 'ranking', label: 'Ranking', to: '/ranking', icon: Medal, inBottomNav: true },
    ],
  },
  {
    id: 'comunidade',
    label: 'Comunidade',
    items: [
      { id: 'times', label: 'Times', to: '/times', icon: Users, end: true },
      { id: 'free-agents', label: 'Free agents', to: '/free-agents', icon: UserSearch },
      { id: 'hall', label: 'Hall da Fama', to: '/hall-da-fama', icon: Crown },
      { id: 'historico', label: 'Histórico', to: '/historico', icon: History },
    ],
  },
  {
    id: 'meu-time',
    label: 'Meu time',
    auth: true,
    items: [
      { id: 'meu-time', label: 'Página do time', to: '/times/:myTeamId', icon: Shield, requires: 'team', end: true },
      { id: 'elenco', label: 'Gerenciar elenco', to: '/times/:myTeamId/gerenciar', icon: UserCog, requires: 'captain', badge: 'joinRequests' },
      { id: 'criar-time', label: 'Criar time', to: '/times/novo', icon: Plus, requires: 'noTeam' },
    ],
  },
  {
    id: 'conta',
    label: 'Conta',
    items: [
      { id: 'perfil', label: 'Perfil', to: '/perfil', icon: CircleUserRound, inBottomNav: true, auth: true, badge: 'invites' },
      { id: 'notificacoes', label: 'Notificações', to: '/notificacoes', icon: Bell, auth: true, badge: 'unread' },
      { id: 'suporte', label: 'Suporte', to: '/suporte', icon: LifeBuoy, auth: true, badge: 'ticketReplies' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    role: 'admin',
    items: [
      { id: 'admin', label: 'Painel admin', to: '/admin', icon: LayoutDashboard, badge: 'adminQueue', end: true },
      { id: 'disputas', label: 'Disputas', to: '/admin/disputas', icon: Gavel, badge: 'openDisputes' },
    ],
  },
]

/** Subnavegação do admin (DESIGN §4.6), na ordem das abas. */
export const adminNav: (NavItem & { badge?: NavBadgeKey })[] = [
  { id: 'painel', label: 'Painel', to: '/admin', icon: LayoutDashboard, end: true, badge: 'adminQueue' },
  { id: 'campeonatos', label: 'Campeonatos', to: '/admin/campeonatos', icon: Trophy },
  { id: 'partidas', label: 'Partidas', to: '/admin/partidas', icon: Swords },
  { id: 'disputas', label: 'Disputas', to: '/admin/disputas', icon: Gavel, badge: 'openDisputes' },
  { id: 'times', label: 'Times', to: '/admin/times', icon: UsersRound },
  { id: 'usuarios', label: 'Usuários', to: '/admin/usuarios', icon: ClipboardList },
  { id: 'suporte', label: 'Suporte', to: '/admin/suporte', icon: LifeBuoy },
  { id: 'auditoria', label: 'Auditoria', to: '/admin/auditoria', icon: ScrollText },
  { id: 'sistema', label: 'Sistema', to: '/admin/sistema', icon: Server },
]

/** Contexto do usuário para filtrar a árvore. */
export interface NavContext {
  loggedIn: boolean
  isAdmin: boolean
  teamId: string | null
  isCaptain: boolean
}

/** Grupos e itens visíveis para o usuário, com `:myTeamId` resolvido. */
export function visibleNav(ctx: NavContext, { hideBottomNavItems = false } = {}): NavGroup[] {
  return navGroups
    .filter((g) => (!g.auth || ctx.loggedIn) && (!g.role || ctx.isAdmin))
    .map((g) => ({
      ...g,
      items: g.items
        .filter((i) => !(hideBottomNavItems && i.inBottomNav))
        .filter((i) => !i.auth || ctx.loggedIn)
        .filter((i) => {
          if (i.requires === 'team') return !!ctx.teamId
          if (i.requires === 'captain') return !!ctx.teamId && ctx.isCaptain
          if (i.requires === 'noTeam') return ctx.loggedIn && !ctx.teamId
          return true
        })
        .map((i) => (ctx.teamId ? { ...i, to: i.to.replace(':myTeamId', ctx.teamId) } : i)),
    }))
    .filter((g) => g.items.length > 0)
}

/* ───────── Metadados de rota ───────── */

export interface RouteMeta {
  pattern: string
  title: string
  /** Rota-mãe do Voltar (padrão com os mesmos parâmetros). Ausente = destino de topo (hambúrguer). */
  parent?: string
}

/** Do mais específico para o mais genérico (o primeiro que casar vence). */
export const routeMeta: RouteMeta[] = [
  { pattern: '/', title: 'Início' },
  { pattern: '/login', title: 'Entrar' },
  { pattern: '/notificacoes', title: 'Notificações' },
  { pattern: '/perfil', title: 'Perfil' },
  { pattern: '/campeonatos', title: 'Campeonatos' },
  { pattern: '/campeonatos/:id/inscricao', title: 'Inscrição', parent: '/campeonatos/:id' },
  { pattern: '/campeonatos/:id', title: 'Campeonato', parent: '/campeonatos' },
  { pattern: '/partidas/:id', title: 'Partida', parent: '/minhas-partidas' },
  { pattern: '/minhas-partidas', title: 'Minhas partidas' },
  { pattern: '/times', title: 'Times' },
  { pattern: '/times/novo', title: 'Criar time', parent: '/times' },
  { pattern: '/times/:id/gerenciar', title: 'Gerenciar elenco', parent: '/times/:id' },
  { pattern: '/times/:id', title: 'Time', parent: '/times' },
  { pattern: '/jogadores/:id', title: 'Jogador', parent: '/times' },
  { pattern: '/free-agents', title: 'Free agents' },
  { pattern: '/ranking', title: 'Ranking' },
  { pattern: '/hall-da-fama', title: 'Hall da Fama' },
  { pattern: '/historico', title: 'Histórico' },
  { pattern: '/suporte', title: 'Suporte' },
  { pattern: '/admin', title: 'Painel admin' },
  { pattern: '/admin/campeonatos', title: 'Campeonatos' },
  { pattern: '/admin/campeonatos/novo', title: 'Novo campeonato', parent: '/admin/campeonatos' },
  { pattern: '/admin/campeonatos/:id/editar', title: 'Editar campeonato', parent: '/admin/campeonatos/:id' },
  { pattern: '/admin/campeonatos/:id', title: 'Gerenciar campeonato', parent: '/admin/campeonatos' },
  { pattern: '/admin/disputas/:id', title: 'Disputa', parent: '/admin/disputas' },
  { pattern: '/admin/disputas', title: 'Disputas' },
  { pattern: '/admin/partidas', title: 'Partidas' },
  { pattern: '/admin/times', title: 'Times' },
  { pattern: '/admin/usuarios', title: 'Usuários' },
  { pattern: '/admin/suporte', title: 'Suporte' },
  { pattern: '/admin/auditoria', title: 'Auditoria' },
  { pattern: '/admin/sistema', title: 'Sistema' },
  { pattern: '/dev/ui', title: 'Kit de interface' },
]

export interface ResolvedRouteMeta {
  title: string
  /** Rota-mãe concreta (parâmetros preenchidos), se for página de detalhe. */
  parent: string | null
  admin: boolean
}

function resolveOne(pathname: string): { meta: RouteMeta; params: Record<string, string | undefined> } | null {
  for (const meta of routeMeta) {
    const m = matchPath({ path: meta.pattern, end: true }, pathname)
    if (m) return { meta, params: m.params }
  }
  return null
}

function fillPattern(pattern: string, params: Record<string, string | undefined>): string | null {
  try {
    return generatePath(pattern, params as Record<string, string>)
  } catch {
    return null
  }
}

/** Título padrão e rota-mãe de um caminho (usado quando a página ainda não registrou `usePageMeta`). */
export function resolveRouteMeta(pathname: string): ResolvedRouteMeta {
  const hit = resolveOne(pathname)
  const admin = pathname === '/admin' || pathname.startsWith('/admin/')
  if (!hit) return { title: 'Página não encontrada', parent: null, admin }
  return {
    title: hit.meta.title,
    parent: hit.meta.parent ? fillPattern(hit.meta.parent, hit.params) : null,
    admin,
  }
}

/** Breadcrumb derivado das rotas-mãe: "Campeonatos / Campeonato / Inscrição". */
export function routeCrumbs(pathname: string): { label: string; to: string }[] {
  const crumbs: { label: string; to: string }[] = []
  let current: string | null = pathname
  let guard = 0
  while (current && guard++ < 6) {
    const hit = resolveOne(current)
    if (!hit) break
    crumbs.unshift({ label: hit.meta.title, to: current })
    current = hit.meta.parent ? fillPattern(hit.meta.parent, hit.params) : null
  }
  if (pathname.startsWith('/admin/') && crumbs[0]?.to !== '/admin') crumbs.unshift({ label: 'Admin', to: '/admin' })
  return crumbs
}
