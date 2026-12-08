import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Outlet, useNavigate } from 'react-router'
import { useApp } from '@/store/useApp'
import { useUnreadCount } from '@/store/selectors'
import { cn } from '@/lib/cn'
import { useLocalStorageState } from '@/lib/hooks/useLocalStorageState'
import { AppDrawer } from './AppDrawer'
import { BottomNav, Rail } from './BottomNav'
import { OfflinePill } from './OfflinePill'
import { useCurrentPageMeta } from './pageMeta'
import { ShellContext, type ShellApi } from './shellContext'
import { Sidebar } from './Sidebar'
import { SwitchAccountSheet } from './SwitchAccountSheet'
import { TopBar } from './TopBar'

const DEADLINES_EVERY_MS = 60_000

/** Prazos (check-in, W.O., auto-confirmação) ao abrir o app e a cada minuto (SPEC: `processDeadlines`). */
function useDeadlines() {
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'hidden') return
      useApp.getState().processDeadlines()
    }
    run()
    const id = window.setInterval(run, DEADLINES_EVERY_MS)
    document.addEventListener('visibilitychange', run)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', run)
    }
  }, [])
}

/** Badge no ícone do app instalado espelhando as não lidas (DESIGN §8.9). */
function useAppBadge(unread: number) {
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    if (!nav.setAppBadge || !nav.clearAppBadge) return
    const p = unread > 0 ? nav.setAppBadge(unread) : nav.clearAppBadge()
    p.catch(() => {
      /* sem permissão: ignora */
    })
  }, [unread])
}

/**
 * Esqueleto do app (DESIGN §3.5): sidebar (xl+), rail (md–xl e celular deitado), header/topbar, conteúdo,
 * bottom nav (< md), drawer e troca de conta. Toasts e o aviso de atualização ficam no `RootLayout`.
 */
export function AppShell() {
  const navigate = useNavigate()
  const logoutAction = useApp((s) => s.logout)
  const toast = useApp((s) => s.toast)
  const unread = useUnreadCount()
  const meta = useCurrentPageMeta()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [switchOpen, setSwitchOpen] = useState(false)
  const [sidebar, setSidebar] = useLocalStorageState<'expanded' | 'collapsed'>('cs2a:sidebar', 'expanded')
  const collapsed = sidebar === 'collapsed'

  useDeadlines()
  useAppBadge(unread)

  const toggleSidebar = useCallback(() => setSidebar((s) => (s === 'collapsed' ? 'expanded' : 'collapsed')), [setSidebar])

  // Ctrl/Cmd+B recolhe a sidebar (só onde ela existe)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b' || e.altKey || e.shiftKey) return
      if (!window.matchMedia('(min-width: 80rem)').matches) return
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      toggleSidebar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleSidebar])

  const logout = useCallback(() => {
    logoutAction()
    toast({ kind: 'info', title: 'Você saiu da sua conta' })
    navigate('/login', { replace: true })
  }, [logoutAction, toast, navigate])

  const api = useMemo<ShellApi>(
    () => ({
      openDrawer: () => setDrawerOpen(true),
      drawerOpen,
      openSwitchAccount: () => setSwitchOpen(true),
      logout,
      sidebarCollapsed: collapsed,
      toggleSidebar,
    }),
    [drawerOpen, logout, collapsed, toggleSidebar],
  )

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  // o link "Pular para o conteúdo" não pode mexer no hash (o hash é a rota)
  const skipToContent = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    const main = document.getElementById('conteudo')
    main?.focus()
    main?.scrollIntoView({ block: 'start' })
  }

  return (
    <ShellContext.Provider value={api}>
      <div data-sidebar={collapsed ? 'collapsed' : 'expanded'} className="group/shell min-h-dvh bg-bg text-fg">
        <a
          href="#conteudo"
          onClick={skipToContent}
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-(--z-progress) focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:font-semibold focus:text-brand-ink"
        >
          Pular para o conteúdo
        </a>
        <Sidebar />
        <Rail />
        <div
          className={cn(
            'transition-[padding] duration-200 md:pl-(--rail-w) xl:pl-(--sidebar-w) short:pl-(--rail-w)',
            collapsed && 'xl:pl-(--sidebar-w-collapsed)',
          )}
        >
          <TopBar />
          <OfflinePill />
          <main
            id="conteudo"
            tabIndex={-1}
            className={cn(
              '@container/main mx-auto w-full px-gutter pt-4 pb-nav-safe outline-none md:py-6 xl:py-8 short:pb-6',
              meta?.wide ? 'max-w-none' : 'max-w-[1440px] 3xl:max-w-[1600px]',
            )}
          >
            <Outlet />
          </main>
        </div>
        <BottomNav />
        <AppDrawer open={drawerOpen} onClose={closeDrawer} />
        <SwitchAccountSheet open={switchOpen} onClose={() => setSwitchOpen(false)} />
      </div>
    </ShellContext.Provider>
  )
}
