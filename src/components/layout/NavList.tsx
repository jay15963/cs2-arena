import { NavLink } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { CountBadge, NewDot } from '@/components/ui/Badge'
import { Tooltip } from '@/components/ui/Tooltip'
import { cn } from '@/lib/cn'
import { useLocalStorageState } from '@/lib/hooks/useLocalStorageState'
import type { NavGroup, NavItem } from './nav'
import { badgeA11y, type NavBadges } from './useNavBadges'

const itemBase =
  'group/item relative flex items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-white/5 hover:text-fg active:bg-white/8 ' +
  'aria-[current=page]:bg-brand/10 aria-[current=page]:text-fg ' +
  'aria-[current=page]:before:absolute aria-[current=page]:before:top-1/2 aria-[current=page]:before:left-0 aria-[current=page]:before:-translate-y-1/2 aria-[current=page]:before:rounded-r-full aria-[current=page]:before:bg-brand'

const variants = {
  sidebar: 'h-10 aria-[current=page]:before:h-5 aria-[current=page]:before:w-[3px]',
  drawer: 'h-12 aria-[current=page]:before:h-6 aria-[current=page]:before:w-1',
}

function ItemBadge({ item, badges, collapsed }: { item: NavItem; badges: NavBadges; collapsed?: boolean }) {
  if (!item.badge) return null
  const n = badges[item.badge]
  if (n <= 0) return null
  if (item.badge === 'ticketReplies' || collapsed) {
    return <NewDot className={collapsed ? 'absolute top-2 right-3' : 'ms-auto'} />
  }
  return <CountBadge n={n} className="ms-auto" />
}

export function NavItemLink({
  item,
  badges,
  variant,
  collapsed,
  onNavigate,
  replace,
}: {
  item: NavItem
  badges: NavBadges
  variant: 'sidebar' | 'drawer'
  collapsed?: boolean
  onNavigate?: () => void
  /** Substitui a entrada do histórico (o drawer empilhou uma para o botão voltar do Android). */
  replace?: boolean
}) {
  const Icon = item.icon
  const n = item.badge ? badges[item.badge] : 0
  const extra = item.badge && n > 0 ? badgeA11y(item.badge, n) : ''
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      viewTransition
      replace={replace}
      onClick={onNavigate}
      aria-label={extra ? `${item.label}, ${extra}` : undefined}
      className={cn(itemBase, variants[variant], collapsed && 'justify-center px-0')}
    >
      <Icon
        className="size-5 shrink-0 group-aria-[current=page]/item:text-brand"
        strokeWidth={1.75}
        aria-hidden
      />
      <span className={cn('min-w-0 flex-1 truncate', collapsed && 'sr-only')}>{item.label}</span>
      <ItemBadge item={item} badges={badges} collapsed={collapsed} />
    </NavLink>
  )
  return collapsed ? (
    <Tooltip content={item.label} placement="right">
      {link}
    </Tooltip>
  ) : (
    link
  )
}

/** Lista de grupos (sidebar e drawer). O grupo Admin é um `<details>` com o estado salvo. */
export function NavGroups({
  groups,
  badges,
  variant,
  collapsed,
  onNavigate,
  replace,
}: {
  groups: NavGroup[]
  badges: NavBadges
  variant: 'sidebar' | 'drawer'
  collapsed?: boolean
  onNavigate?: () => void
  replace?: boolean
}) {
  const [adminOpen, setAdminOpen] = useLocalStorageState('cs2a:nav-admin-open', true)
  return (
    <>
      {groups.map((g, gi) => {
        const items = (
          <ul className="grid gap-0.5">
            {g.items.map((item) => (
              <li key={item.id}>
                <NavItemLink item={item} badges={badges} variant={variant} collapsed={collapsed} onNavigate={onNavigate} replace={replace} />
              </li>
            ))}
          </ul>
        )
        const heading = collapsed ? (
          gi > 0 ? <div aria-hidden className="mx-3 my-3 h-px bg-line" /> : null
        ) : null
        if (g.role === 'admin' && !collapsed) {
          return (
            <details
              key={g.id}
              open={adminOpen}
              onToggle={(e) => setAdminOpen(e.currentTarget.open)}
              className="group/details"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 pt-5 pb-2 text-overline text-fg-subtle uppercase hover:text-fg-muted [&::-webkit-details-marker]:hidden">
                {g.label}
                <ChevronDown aria-hidden className="size-4 transition-transform duration-200 group-open/details:rotate-180" />
              </summary>
              {items}
            </details>
          )
        }
        return (
          <div key={g.id} role="group" aria-label={g.label}>
            {heading}
            {!collapsed && <p className="px-3 pt-5 pb-2 text-overline text-fg-subtle uppercase" aria-hidden>{g.label}</p>}
            {items}
          </div>
        )
      })}
    </>
  )
}
