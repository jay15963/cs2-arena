import { NavLink, Outlet } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { CountBadge } from '@/components/ui/Badge'
import { NavTabs } from '@/components/ui/Tabs'
import { StatusPill } from '@/components/ui/StatusPill'
import { adminNav } from './nav'
import { badgeA11y, useNavBadges } from './useNavBadges'

/**
 * Subnavegação do admin (DESIGN §4.6): abas roláveis sticky abaixo do header até lg; a partir de lg, lista
 * vertical sticky de 14rem ao lado do conteúdo. O guard de acesso (`RequireAdmin`) fica na rota-mãe.
 */
export function AdminShell() {
  const badges = useNavBadges()
  return (
    <div className="lg:flex lg:items-start lg:gap-8">
      {/* Sem wrapper: o sticky das abas precisa da coluna inteira (com o conteúdo) como pai para grudar. */}
      <NavTabs
        label="Seções do admin"
        className="-mt-4 mb-4 md:-mt-6 lg:hidden"
        items={adminNav.map((i) => ({
          to: i.to,
          end: i.end,
          label: i.label,
          badge: i.badge ? badges[i.badge] : undefined,
        }))}
      />

      <aside className="sticky top-[calc(var(--header-total)+1.5rem)] hidden w-56 shrink-0 lg:block">
        <div className="mb-3 flex items-center justify-between gap-2 px-3">
          <span className="text-overline text-fg-subtle uppercase">Administração</span>
          <StatusPill label="Admin" tone="admin" icon={ShieldCheck} />
        </div>
        <nav aria-label="Seções do admin">
          <ul className="grid gap-0.5">
            {adminNav.map((item) => {
              const Icon = item.icon
              const n = item.badge ? badges[item.badge] : 0
              const extra = item.badge && n > 0 ? badgeA11y(item.badge, n) : ''
              return (
                <li key={item.id}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    viewTransition
                    aria-label={extra ? `${item.label}, ${extra}` : undefined}
                    className="group/item relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-white/5 hover:text-fg aria-[current=page]:bg-brand/10 aria-[current=page]:text-fg aria-[current=page]:before:absolute aria-[current=page]:before:top-1/2 aria-[current=page]:before:left-0 aria-[current=page]:before:h-5 aria-[current=page]:before:w-[3px] aria-[current=page]:before:-translate-y-1/2 aria-[current=page]:before:rounded-r-full aria-[current=page]:before:bg-brand"
                  >
                    <Icon className="size-5 shrink-0 group-aria-[current=page]/item:text-brand" strokeWidth={1.75} aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    <CountBadge n={n} className="ms-auto" />
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  )
}
