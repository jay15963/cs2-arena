import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowLeft, Bell, ChevronRight, LogIn, LogOut, Menu as MenuIcon, Repeat, Search, ShieldCheck, UserRound } from 'lucide-react'
import { IconButton, IconLink } from '@/components/ui/IconButton'
import { ButtonLink } from '@/components/ui/Button'
import { Menu } from '@/components/ui/Menu'
import { Kbd, modKeyLabel } from '@/components/ui/Kbd'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { AppIcon } from '@/components/shared/BrandMark'
import { useCurrentUser, useMyTeam, useUnreadCount } from '@/store/selectors'
import { cn } from '@/lib/cn'
import { useCurrentPageMeta } from './pageMeta'
import { resolveRouteMeta, routeCrumbs } from './nav'
import { useShell } from './shellContext'

/** Sino com o nº de não lidas (header e topbar). */
export function NotificationBell({ className }: { className?: string }) {
  const user = useCurrentUser()
  const unread = useUnreadCount()
  if (!user) return null
  const label = unread > 0 ? `Notificações, ${unread === 1 ? '1 não lida' : `${unread} não lidas`}` : 'Notificações'
  return <IconLink to="/notificacoes" label={label} icon={Bell} badge={unread} badgeRing="var(--color-bg)" className={className} />
}

/** Avatar do topbar (md+) com o menu Perfil · Trocar conta (demo) · Sair. Visitante: "Entrar". */
export function UserMenu({ className }: { className?: string }) {
  const user = useCurrentUser()
  const team = useMyTeam()
  const shell = useShell()
  if (!user) {
    return (
      <ButtonLink to="/login" variant="primary" size="sm" icon={LogIn} className={className}>
        Entrar
      </ButtonLink>
    )
  }
  return (
    <Menu
      label="Conta"
      title={`${user.nickname}${team ? ` · ${team.tag}` : ''}`}
      items={[
        { label: 'Perfil', icon: UserRound, to: '/perfil', description: team ? `${team.tag} · ${team.name}` : 'Sem time' },
        ...(user.role === 'admin' ? [{ label: 'Painel admin', icon: ShieldCheck, to: '/admin' }] : []),
        { label: 'Trocar conta (demo)', icon: Repeat, onSelect: shell.openSwitchAccount },
        { label: 'Sair', icon: LogOut, destructive: true, separatorBefore: true, onSelect: shell.logout },
      ]}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Conta de ${user.nickname}`}
          className={cn('flex size-11 items-center justify-center rounded-xl hover:bg-white/5 active:bg-white/8', className)}
        >
          <PlayerAvatar user={user} size={36} />
        </button>
      )}
    />
  )
}

/** Breadcrumb do md+ (o último item é a página atual). */
export function Breadcrumb({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const meta = useCurrentPageMeta()
  const crumbs = meta?.breadcrumb ?? routeCrumbs(pathname)
  if (!crumbs.length) return <div className={className} />
  const last = crumbs.length - 1
  return (
    <nav aria-label="Você está em" className={cn('min-w-0 items-center', className)}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm text-fg-subtle">
        {crumbs.map((c, i) => {
          const label = i === last && meta?.title ? meta.title : c.label
          return (
            <li key={`${c.to ?? c.label}-${i}`} className={cn('flex min-w-0 items-center gap-1.5', i < last && 'shrink-0 max-lg:hidden')}>
              {i > 0 && <ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-fg-faint', i === 1 && 'max-lg:hidden')} />}
              {i === last || !c.to ? (
                <span aria-current={i === last ? 'page' : undefined} className={cn('truncate', i === last && 'font-medium text-fg')}>
                  {label}
                </span>
              ) : (
                <Link to={c.to} viewTransition className="truncate hover:text-fg">
                  {label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Botão de busca do md+: leva ao diretório de times (a paleta global fica para depois). */
function SearchButton() {
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        navigate('/times', { viewTransition: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
  return (
    <>
      <IconLink to="/times" label="Buscar times e jogadores" icon={Search} className="max-md:hidden lg:hidden" />
      <Link
        to="/times"
        viewTransition
        className="hidden h-10 w-60 shrink-0 items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm text-fg-subtle ring-1 ring-line ring-inset transition-colors hover:text-fg-muted lg:flex xl:w-72"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">Buscar times, jogadores…</span>
        <Kbd>{modKeyLabel()} K</Kbd>
      </Link>
    </>
  )
}

/** Voltar: histórico quando houver; senão a rota-mãe (essencial no PWA do iOS, sem botão voltar). */
function useBack(parent: string | null) {
  const navigate = useNavigate()
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(parent ?? '/', { replace: true, viewTransition: true })
  }
}

/**
 * Header mobile / topbar de tablet e desktop (DESIGN §4.3): mesmo componente. Transparente em repouso e vidro ao
 * rolar; título e subtítulo no celular, breadcrumb e busca no md+.
 */
export function TopBar() {
  const { pathname } = useLocation()
  const meta = useCurrentPageMeta()
  const route = resolveRouteMeta(pathname)
  const shell = useShell()
  const headerRef = useRef<HTMLElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const [pastHero, setPastHero] = useState(false)

  const title = meta?.title ?? route.title
  const subtitle = meta?.subtitle
  const parent = typeof meta?.back === 'string' ? meta.back : route.parent
  const showBack = meta?.back === false ? false : !!meta?.back || !!route.parent
  const hero = !!meta?.hero
  const back = useBack(parent)

  // vidro ao rolar (a altura não muda: sem salto de layout)
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setScrolled(window.scrollY > 4))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // título que entra ao rolar nas páginas com herói
  useEffect(() => {
    setPastHero(false)
    if (!hero) return
    let io: IntersectionObserver | undefined
    const raf = requestAnimationFrame(() => {
      const target = document.querySelector('[data-page-hero]')
      if (!target) {
        setPastHero(true)
        return
      }
      const h = headerRef.current?.offsetHeight ?? 56
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry) setPastHero(!entry.isIntersecting && entry.boundingClientRect.top < h)
        },
        { rootMargin: `-${h}px 0px 0px 0px` },
      )
      io.observe(target)
    })
    return () => {
      cancelAnimationFrame(raf)
      io?.disconnect()
    }
  }, [hero, pathname])

  const TitleTag = hero ? 'p' : 'h1'
  const avatar = meta?.avatar ?? <AppIcon size={36} className="rounded-[22%]" />

  return (
    <header
      ref={headerRef}
      data-scrolled={scrolled}
      data-past-hero={pastHero}
      className="app-header group/header sticky top-0 z-(--z-header) pt-safe transition-[background-color,box-shadow] duration-200 data-[scrolled=true]:glass data-[scrolled=true]:shadow-[0_1px_0_var(--color-line)] md:glass md:border-b md:border-line md:data-[scrolled=true]:shadow-none"
    >
      <div className="flex h-14 items-center gap-2 px-3 md:h-16 md:gap-3 md:px-gutter">
        {showBack ? (
          <IconButton label="Voltar" icon={ArrowLeft} onClick={back} className="shrink-0" />
        ) : (
          <IconButton
            label="Abrir menu"
            icon={MenuIcon}
            aria-haspopup="dialog"
            aria-controls="app-drawer"
            aria-expanded={shell.drawerOpen}
            onClick={shell.openDrawer}
            className="shrink-0 md:hidden short:hidden"
          />
        )}
        <span className="shrink-0 max-[359px]:hidden md:hidden">{avatar}</span>
        <div className="min-w-0 flex-1 md:hidden">
          <TitleTag
            data-hero-title={hero}
            tabIndex={hero ? undefined : -1}
            className="truncate text-base leading-5 font-semibold text-fg outline-none transition-opacity duration-200 data-[hero-title=true]:opacity-0 group-data-[past-hero=true]/header:opacity-100"
          >
            {title}
          </TitleTag>
          {subtitle && <p className="truncate text-xs text-fg-subtle short:hidden">{subtitle}</p>}
        </div>
        <Breadcrumb className="hidden flex-1 md:flex" />
        <SearchButton />
        <NotificationBell className="shrink-0" />
        <UserMenu className="shrink-0 max-md:hidden" />
        <VisitorEnter />
      </div>
    </header>
  )
}

/** Visitante no celular: "Entrar" compacto no lugar do sino (só ícone abaixo de 400px, para o título não truncar). */
function VisitorEnter() {
  const user = useCurrentUser()
  if (user) return null
  return (
    <>
      <IconLink to="/login" label="Entrar" icon={LogIn} variant="brand" className="shrink-0 min-[400px]:hidden" />
      <ButtonLink to="/login" variant="primary" size="sm" icon={LogIn} className="shrink-0 max-[400px]:hidden md:hidden">
        Entrar
      </ButtonLink>
    </>
  )
}

