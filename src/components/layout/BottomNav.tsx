import type { CSSProperties } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { CircleUserRound, House, Medal, Menu as MenuIcon, Swords, Trophy, type LucideIcon } from 'lucide-react'
import { CountBadge } from '@/components/ui/Badge'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { useCurrentUser } from '@/store/selectors'
import { useCenterTarget } from './useCenterTarget'
import { badgeA11y, useNavBadges } from './useNavBadges'
import { useShell } from './shellContext'

const itemCls =
  'group flex h-full flex-col items-center justify-end gap-1 pb-2 text-2xs leading-none font-medium text-fg-subtle transition-transform duration-100 active:scale-95 motion-reduce:active:scale-100 aria-[current=page]:font-semibold aria-[current=page]:text-brand'

/** Pílula atrás do ícone: anima scale-x sem deformar o ícone. */
function Pill() {
  return (
    <span
      aria-hidden
      className="absolute inset-0 scale-x-50 rounded-full bg-brand/14 opacity-0 transition-[transform,opacity] duration-200 ease-standard group-aria-[current=page]:scale-x-100 group-aria-[current=page]:opacity-100"
    />
  )
}

function TabItem({ to, label, icon: Icon, end }: { to: string; label: string; icon: LucideIcon; end?: boolean }) {
  return (
    <NavLink to={to} end={end} viewTransition className={itemCls}>
      {({ isActive }) => (
        <>
          <span className="relative grid h-8 w-14 place-items-center">
            <Pill />
            <Icon className="relative size-6" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
          </span>
          {label}
        </>
      )}
    </NavLink>
  )
}

function useIsActive(prefixes: string[], exact: string[] = []) {
  const { pathname } = useLocation()
  return exact.includes(pathname) || prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** Botão central "Partida" (DESIGN §4.2): círculo elevado de 56px, anel girando no check-in, badge de pendências. */
export function CenterMatchButton() {
  const t = useCenterTarget()
  const active = useIsActive(['/partidas'], ['/minhas-partidas'])
  return (
    <Link
      to={t.to}
      viewTransition
      aria-label={t.label}
      aria-current={active ? 'page' : undefined}
      className="group relative flex h-full flex-col items-center justify-end pb-2 text-2xs leading-none font-semibold text-brand"
    >
      {/* anel de 2px: 6px maior que o círculo, com o recorte de 4px do ring-bg por cima */}
      {t.checkinOpen && <span aria-hidden className="checkin-ring absolute -top-[1.625rem] left-1/2 size-[4.25rem] -translate-x-1/2 rounded-full" />}
      <span className="absolute -top-5 left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full bg-brand-gradient text-brand-ink shadow-fab ring-4 ring-bg transition-transform duration-100 group-active:scale-[0.94] motion-reduce:group-active:scale-100">
        <Swords className="size-7" strokeWidth={2.25} aria-hidden />
        {t.pending > 0 && (
          <CountBadge n={t.pending} className="absolute -top-1 -right-1" style={{ '--badge-ring': 'var(--color-bg)' } as CSSProperties} />
        )}
        {t.live && <span aria-hidden className="absolute -top-0.5 -left-0.5 size-3 rounded-full bg-live ring-2 ring-bg" />}
      </span>
      Partida
      <span aria-hidden className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-brand opacity-0 group-aria-[current=page]:opacity-100" />
    </Link>
  )
}

/** Perfil na barra: avatar de 24px (logado) com anel quando ativo, badge de convites. */
function ProfileItem() {
  const user = useCurrentUser()
  const badges = useNavBadges()
  const active = useIsActive(['/perfil', ...(user ? [`/jogadores/${user.id}`] : [])])
  if (!user) {
    return (
      <Link to="/login" viewTransition className={itemCls}>
        <span className="relative grid h-8 w-14 place-items-center">
          <CircleUserRound className="relative size-6" strokeWidth={1.75} aria-hidden />
        </span>
        Entrar
      </Link>
    )
  }
  const extra = badgeA11y('invites', badges.invites)
  return (
    <Link to="/perfil" viewTransition aria-current={active ? 'page' : undefined} aria-label={extra ? `Perfil, ${extra}` : undefined} className={itemCls}>
      <span className="relative grid h-8 w-14 place-items-center">
        <PlayerAvatar user={user} size={24} ring={active} />
        <CountBadge n={badges.invites} className="absolute -top-1 right-2" style={{ '--badge-ring': 'var(--color-surface-1)' } as CSSProperties} />
      </span>
      Perfil
    </Link>
  )
}

/** Bottom nav (< md): 4 destinos + o botão central, rótulos na mesma linha de base. */
export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="bottom-nav glass fixed inset-x-0 bottom-0 z-(--z-nav) border-t border-line pb-safe transition-transform duration-200 md:hidden short:hidden"
    >
      <ul className="mx-auto grid h-(--nav-h) max-w-lg grid-cols-5">
        <li>
          <TabItem to="/" label="Início" icon={House} end />
        </li>
        <li>
          <TabItem to="/campeonatos" label="Torneios" icon={Trophy} />
        </li>
        <li className="relative">
          <CenterMatchButton />
        </li>
        <li>
          <TabItem to="/ranking" label="Ranking" icon={Medal} />
        </li>
        <li>
          <ProfileItem />
        </li>
      </ul>
    </nav>
  )
}

/* ───────── Rail (768–1279px e celular deitado) ───────── */

const railItem =
  'group relative flex min-h-16 w-full flex-col items-center justify-center gap-1 text-2xs font-medium text-fg-subtle transition-colors hover:text-fg aria-[current=page]:font-semibold aria-[current=page]:text-brand short:min-h-12'

function RailItem({ to, label, icon: Icon, end }: { to: string; label: string; icon: LucideIcon; end?: boolean }) {
  return (
    <NavLink to={to} end={end} viewTransition className={railItem}>
      {({ isActive }) => (
        <>
          <span className="relative grid h-8 w-14 place-items-center">
            <Pill />
            <Icon className="relative size-6" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
          </span>
          <span className="short:sr-only">{label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Rail de 80px (DESIGN §3.3): hambúrguer, FAB Partida, Início, Torneios, Ranking e Perfil no rodapé. */
export function Rail() {
  const shell = useShell()
  const t = useCenterTarget()
  const user = useCurrentUser()
  const badges = useNavBadges()
  const matchActive = useIsActive(['/partidas'], ['/minhas-partidas'])
  const profileActive = useIsActive(['/perfil', ...(user ? [`/jogadores/${user.id}`] : [])])
  const profileExtra = badgeA11y('invites', badges.invites)
  return (
    <nav
      aria-label="Navegação principal"
      className="app-rail fixed inset-y-0 left-0 z-(--z-nav) hidden w-(--rail-w) flex-col items-center gap-1 overflow-y-auto border-r border-line bg-surface-1 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pl-safe scrollbar-none md:flex xl:hidden short:flex"
    >
      <button
        type="button"
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        aria-controls="app-drawer"
        aria-expanded={shell.drawerOpen}
        onClick={shell.openDrawer}
        className="grid size-12 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-white/5 hover:text-fg active:bg-white/8 short:size-11"
      >
        <MenuIcon className="size-[22px]" aria-hidden />
      </button>

      <Link
        to={t.to}
        viewTransition
        aria-label={t.label}
        aria-current={matchActive ? 'page' : undefined}
        className="group mt-2 flex shrink-0 flex-col items-center gap-1 text-2xs font-semibold text-brand"
      >
        <span className="relative">
          {t.checkinOpen && <span aria-hidden className="checkin-ring absolute -inset-1 rounded-[1.15rem]" />}
          <span className="relative grid size-14 place-items-center rounded-2xl bg-brand-gradient text-brand-ink shadow-fab transition-transform duration-100 group-active:scale-95 short:size-12">
            <Swords className="size-6" strokeWidth={2.25} aria-hidden />
            {t.pending > 0 && <CountBadge n={t.pending} className="absolute -top-1.5 -right-1.5" />}
            {t.live && <span aria-hidden className="absolute -top-1 -left-1 size-3 rounded-full bg-live ring-2 ring-surface-1" />}
          </span>
        </span>
        <span className="short:sr-only">Partida</span>
      </Link>

      <div aria-hidden className="my-2 h-px w-8 shrink-0 bg-line" />

      <RailItem to="/" label="Início" icon={House} end />
      <RailItem to="/campeonatos" label="Torneios" icon={Trophy} />
      <RailItem to="/ranking" label="Ranking" icon={Medal} />

      <div className="flex-1" />

      {user ? (
        <Link
          to="/perfil"
          viewTransition
          aria-current={profileActive ? 'page' : undefined}
          aria-label={profileExtra ? `Perfil, ${profileExtra}` : undefined}
          className={railItem}
        >
          <span className="relative">
            <PlayerAvatar user={user} size={32} ring={profileActive} />
            <CountBadge n={badges.invites} className="absolute -top-1 -right-2" />
          </span>
          <span className="short:sr-only">Perfil</span>
        </Link>
      ) : (
        <Link to="/login" viewTransition className={railItem}>
          <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
          <span className="short:sr-only">Entrar</span>
        </Link>
      )}
    </nav>
  )
}
