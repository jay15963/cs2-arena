import { Link, useLocation } from 'react-router'
import { ChevronsUpDown, LogIn, LogOut, PanelLeftClose, PanelLeftOpen, Repeat, ShieldCheck, Swords, UserRound } from 'lucide-react'
import { CountBadge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Menu } from '@/components/ui/Menu'
import { Tooltip } from '@/components/ui/Tooltip'
import { BrandLink } from '@/components/shared/BrandMark'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { InstallMenuItem } from '@/components/shared/InstallPrompt'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useIsAdmin, useMyTeam } from '@/store/selectors'
import { cn } from '@/lib/cn'
import { visibleNav } from './nav'
import { NavGroups } from './NavList'
import { useCenterTarget } from './useCenterTarget'
import { useNavBadges } from './useNavBadges'
import { useShell } from './shellContext'
import { installToast } from './installToast'

/** CTA "Minha partida" (mesmo destino e estados do botão central). */
function MatchCta({ collapsed }: { collapsed: boolean }) {
  const t = useCenterTarget()
  const { pathname } = useLocation()
  const active = pathname.startsWith('/partidas/') || pathname === '/minhas-partidas'
  const link = (
    <Link
      to={t.to}
      viewTransition
      aria-label={t.label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex h-11 items-center gap-2 rounded-xl bg-brand-gradient px-3 text-sm font-semibold text-brand-ink shadow-fab transition-transform duration-100 active:scale-[0.98]',
        collapsed && 'size-11 justify-center px-0',
      )}
    >
      <Swords className="size-5 shrink-0" strokeWidth={2.25} aria-hidden />
      {!collapsed && <span className="min-w-0 flex-1 truncate">Minha partida</span>}
      {!collapsed && t.pending === 0 && t.hint && <span className="shrink-0 font-score text-sm">{t.hint}</span>}
      {t.pending > 0 && (
        <CountBadge n={t.pending} ring="var(--color-surface-1)" className={collapsed ? 'absolute -top-1.5 -right-1.5' : 'shrink-0'} />
      )}
      {t.live && <span aria-hidden className="absolute -top-1 -left-1 size-3 rounded-full bg-live ring-2 ring-surface-1" />}
    </Link>
  )
  return (
    <div className={cn('relative mx-3 mt-2', collapsed && 'mx-auto size-11')}>
      {t.checkinOpen && <span aria-hidden className="checkin-ring absolute -inset-1 rounded-[0.9rem]" />}
      {collapsed ? (
        <Tooltip content="Minha partida" placement="right">
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </div>
  )
}

function UserCard({ collapsed }: { collapsed: boolean }) {
  const user = useCurrentUser()
  const team = useMyTeam()
  const shell = useShell()
  if (!user) {
    return collapsed ? (
      <Tooltip content="Entrar">
        <Link to="/login" aria-label="Entrar" className="mx-auto grid size-11 place-items-center rounded-xl bg-brand text-brand-ink">
          <LogIn className="size-5" aria-hidden />
        </Link>
      </Tooltip>
    ) : (
      <ButtonLink to="/login" variant="primary" block icon={LogIn}>
        Entrar com Steam
      </ButtonLink>
    )
  }
  return (
    <Menu
      label="Conta"
      title={user.nickname}
      align="start"
      items={[
        { label: 'Perfil', icon: UserRound, to: '/perfil' },
        ...(user.role === 'admin' ? [{ label: 'Painel admin', icon: ShieldCheck, to: '/admin' }] : []),
        { label: 'Trocar conta (demo)', icon: Repeat, onSelect: shell.openSwitchAccount },
        { label: 'Sair', icon: LogOut, destructive: true, separatorBefore: true, onSelect: shell.logout },
      ]}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Conta de ${user.nickname}`}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/5 active:bg-white/8',
            collapsed && 'justify-center',
          )}
        >
          <PlayerAvatar user={user} size={36} captain={!!team && team.captainId === user.id} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-fg">{user.nickname}</span>
                <span className="block truncate text-xs text-fg-subtle">{team ? `${team.tag} · ${team.name}` : 'Sem time'}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-fg-subtle" aria-hidden />
            </>
          )}
        </button>
      )}
    />
  )
}

/** Sidebar fixa (xl+), recolhível para 72px com Ctrl/Cmd+B (DESIGN §3.4 e §4.4). */
export function Sidebar() {
  const shell = useShell()
  const collapsed = shell.sidebarCollapsed
  const user = useCurrentUser()
  const team = useMyTeam()
  const isAdmin = useIsAdmin()
  const badges = useNavBadges()
  const toast = useApp((s) => s.toast)
  const groups = visibleNav({
    loggedIn: !!user,
    isAdmin,
    teamId: team?.id ?? null,
    isCaptain: !!team && !!user && team.captainId === user.id,
  })

  return (
    <aside
      aria-label="Barra lateral"
      className={cn(
        'app-sidebar fixed inset-y-0 left-0 z-(--z-nav) hidden flex-col border-r border-line bg-surface-1 pl-safe transition-[width] duration-200 ease-standard xl:flex',
        collapsed ? 'w-(--sidebar-w-collapsed)' : 'w-(--sidebar-w)',
      )}
    >
      <div className={cn('flex h-16 shrink-0 items-center px-4', collapsed && 'justify-center px-0')}>
        <BrandLink collapsed={collapsed} />
      </div>
      <MatchCta collapsed={collapsed} />
      <nav aria-label="Seções" className={cn('mt-2 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 scrollbar-none', collapsed && 'px-2')}>
        <NavGroups groups={groups} badges={badges} variant="sidebar" collapsed={collapsed} />
      </nav>
      <div className={cn('grid shrink-0 gap-1 border-t border-line p-3', collapsed && 'px-2')}>
        <UserCard collapsed={collapsed} />
        <InstallMenuItem collapsed={collapsed} onResult={(r) => installToast(r, toast)} className="h-10" />
        <Tooltip content={collapsed ? 'Expandir (Ctrl+B)' : 'Recolher (Ctrl+B)'}>
          <button
            type="button"
            onClick={shell.toggleSidebar}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            aria-keyshortcuts="Control+B Meta+B"
            className={cn(
              'flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-subtle transition-colors hover:bg-white/5 hover:text-fg',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-5" strokeWidth={1.75} aria-hidden /> : <PanelLeftClose className="size-5" strokeWidth={1.75} aria-hidden />}
            {!collapsed && <span>Recolher</span>}
          </button>
        </Tooltip>
      </div>
    </aside>
  )
}
