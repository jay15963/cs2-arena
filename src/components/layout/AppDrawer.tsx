import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { LogIn, LogOut, Repeat, X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { ButtonLink } from '@/components/ui/Button'
import { GcChip } from '@/components/ui/Badge'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { EloBadge } from '@/components/shared/EloRing'
import { InstallMenuItem } from '@/components/shared/InstallPrompt'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useIsAdmin, useMyTeam } from '@/store/selectors'
import { visibleNav } from './nav'
import { NavGroups } from './NavList'
import { useNavBadges } from './useNavBadges'
import { useShell } from './shellContext'
import { installToast } from './installToast'

const footerItem =
  'flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-white/5 hover:text-fg active:bg-white/8'

function DrawerUserCard({ onNavigate }: { onNavigate: () => void }) {
  const user = useCurrentUser()
  const team = useMyTeam()
  if (!user) {
    return (
      <div className="pe-10">
        <p className="font-heading text-lg font-bold">Bem-vindo ao CS2 Arena</p>
        <p className="mt-1 text-sm text-fg-muted">Entre para inscrever seu time, fazer check-in e informar placares.</p>
        <ButtonLink to="/login" variant="primary" size="lg" icon={LogIn} block className="mt-4" onClick={onNavigate}>
          Entrar com Steam
        </ButtonLink>
      </div>
    )
  }
  return (
    <div className="flex items-start gap-3 pe-10">
      <PlayerAvatar user={user} size={48} captain={!!team && team.captainId === user.id} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-fg">{user.nickname}</p>
        {team ? (
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-fg-subtle">
            <TeamLogo team={team} size={16} />
            <span className="truncate">
              {team.tag} · {team.name}
            </span>
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-fg-subtle">Sem time</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {team && (
            <span className="inline-flex h-6 items-center rounded-full bg-brand/14 px-2 text-2xs text-brand-soft">
              <EloBadge elo={team.elo} size="sm" />
            </span>
          )}
          <GcChip level={user.gcLevel} />
        </div>
        <Link to="/perfil" viewTransition onClick={onNavigate} className="mt-2 inline-flex text-sm font-medium text-brand-soft hover:text-brand">
          Ver perfil
        </Link>
      </div>
    </div>
  )
}

/**
 * Drawer do hambúrguer (DESIGN §5.13) sobre `<dialog class="drawer">`: Esc, scrim, X, toque num item, arrastar
 * para a esquerda e o botão voltar do Android (uma entrada no histórico) fecham.
 */
export function AppDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const pushed = useRef(false)
  const [historyPushed, setHistoryPushed] = useState(false)
  const location = useLocation()
  const user = useCurrentUser()
  const team = useMyTeam()
  const isAdmin = useIsAdmin()
  const badges = useNavBadges()
  const shell = useShell()
  const toast = useApp((s) => s.toast)

  const groups = visibleNav(
    { loggedIn: !!user, isAdmin, teamId: team?.id ?? null, isCaptain: !!team && !!user && team.captainId === user.id },
    { hideBottomNavItems: true },
  )

  // abre/fecha o <dialog> conforme o estado
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      if (window.matchMedia('(pointer: coarse)').matches) {
        window.history.pushState({ ...(window.history.state as object | null), drawer: true }, '')
        pushed.current = true
        setHistoryPushed(true)
      }
    } else if (!open && d.open) {
      d.close()
    }
    if (!open) setHistoryPushed(false)
  }, [open])

  // botão voltar do Android fecha o drawer
  useEffect(() => {
    const onPop = () => {
      if (pushed.current) {
        pushed.current = false
        if (ref.current?.open) onClose()
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  /** Fecha por X, Esc ou scrim: desfaz a entrada extra do histórico. */
  const dismiss = useCallback(() => {
    onClose()
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    }
  }, [onClose])

  /** Toque num item: a navegação substitui a entrada extra (o voltar segue funcionando). */
  const onNavigate = useCallback(() => {
    pushed.current = false
    onClose()
  }, [onClose])

  // mudança de rota por fora (ex.: atalho) fecha o drawer
  const lastPath = useRef(location.pathname)
  useEffect(() => {
    if (lastPath.current !== location.pathname) {
      lastPath.current = location.pathname
      if (ref.current?.open) onClose()
    }
  }, [location.pathname, onClose])

  // arrastar para a esquerda
  const drag = useRef<{ x: number; t: number; dx: number; id: number } | null>(null)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return
    drag.current = { x: e.clientX, t: performance.now(), dx: 0, id: e.pointerId }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    const dialog = ref.current
    if (!d || !dialog || d.id !== e.pointerId) return
    d.dx = Math.min(0, e.clientX - d.x)
    if (d.dx < -6) {
      dialog.style.transition = 'none'
      dialog.style.translate = `${d.dx}px 0`
    }
  }
  const onPointerEnd = () => {
    const d = drag.current
    const dialog = ref.current
    drag.current = null
    if (!d || !dialog) return
    const width = dialog.offsetWidth || 1
    const velocity = Math.abs(d.dx) / Math.max(1, performance.now() - d.t)
    dialog.style.transition = ''
    dialog.style.translate = ''
    if (d.dx < -width * 0.3 || (d.dx < -24 && velocity > 0.5)) dismiss()
  }

  return (
    <dialog
      id="app-drawer"
      ref={ref}
      className="drawer"
      aria-labelledby="drawer-title"
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClose={() => {
        if (open) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div
        className="flex h-full flex-col"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{ touchAction: 'pan-y' }}
      >
        <h2 id="drawer-title" className="sr-only">
          Menu
        </h2>
        <header className="relative border-b border-line px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-4">
          <IconButton
            label="Fechar menu"
            icon={X}
            autoFocus
            onClick={dismiss}
            className="absolute top-[calc(env(safe-area-inset-top)+0.25rem)] right-2"
          />
          <DrawerUserCard onNavigate={onNavigate} />
        </header>
        <nav aria-label="Menu" className="flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          <NavGroups groups={groups} badges={badges} variant="drawer" onNavigate={onNavigate} replace={historyPushed} />
        </nav>
        <footer className="border-t border-line px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <InstallMenuItem onResult={(r) => installToast(r, toast)} />
          {user && (
            <>
              <button
                type="button"
                className={footerItem}
                onClick={() => {
                  dismiss()
                  shell.openSwitchAccount()
                }}
              >
                <Repeat className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                Trocar conta (demo)
              </button>
              <button
                type="button"
                className={`${footerItem} text-loss-fg hover:text-loss-fg`}
                onClick={() => {
                  onNavigate()
                  shell.logout()
                }}
              >
                <LogOut className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                Sair
              </button>
            </>
          )}
          <p className="px-3 pt-2 text-2xs text-fg-subtle">CS2 Arena · versão {__APP_VERSION__}</p>
        </footer>
      </div>
    </dialog>
  )
}
