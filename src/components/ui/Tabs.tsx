import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { scrollBehavior } from '@/lib/hooks/useReducedMotion'
import { CountBadge } from './Badge'

export interface TabItem<V extends string = string> {
  value: V
  label: ReactNode
  /** Contagem no rótulo ("Partidas 12"). */
  count?: number
  /** Badge vermelho (pendências). */
  badge?: number
  disabled?: boolean
}

const tabBtn =
  'relative h-11 shrink-0 snap-start px-3 font-heading text-sm font-semibold tracking-[0.04em] whitespace-nowrap text-fg-subtle ' +
  'transition-colors duration-150 hover:text-fg active:text-fg focus-visible:outline-offset-[-2px] ' +
  'aria-selected:text-fg aria-[current=page]:text-fg disabled:opacity-40 inline-flex items-center gap-1.5'

/** Barra que fixa as abas abaixo do header (bleed + vidro). */
function StickyBar({ sticky, className, children }: { sticky: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'bleed-x border-b border-line',
        sticky && 'sticky top-(--header-total) z-(--z-sticky) bg-bg/85 backdrop-blur-md',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Indicador de 2px animado só com transform (DESIGN §5.7). */
function useIndicator(containerRef: RefObject<HTMLElement | null>, selector: string, deps: unknown[]) {
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 })
  const first = useRef(true)
  const measure = useCallback(() => {
    const root = containerRef.current
    const el = root?.querySelector<HTMLElement>(selector)
    if (!root || !el) {
      setStyle({ opacity: 0 })
      return
    }
    setStyle({
      opacity: 1,
      transform: `translateX(${el.offsetLeft}px) scaleX(${el.offsetWidth / 100})`,
      transition: first.current ? 'none' : undefined,
    })
    first.current = false
    // a aba ativa sempre visível
    const left = el.offsetLeft - root.clientWidth / 2 + el.offsetWidth / 2
    if (root.scrollWidth > root.clientWidth) root.scrollTo({ left, behavior: scrollBehavior() })
  }, [containerRef, selector])
  useLayoutEffect(() => measure(), [measure, ...deps]) // deps: aba ativa / rota mudou
  useLayoutEffect(() => {
    const root = containerRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measure())
    ro.observe(root)
    return () => ro.disconnect()
  }, [containerRef, measure])
  return style
}

function Indicator({ style }: { style: CSSProperties }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-[100px] origin-left rounded-full bg-brand transition-transform duration-[280ms] ease-out-expo motion-reduce:transition-none forced-colors:bg-[Highlight]"
      style={style}
    />
  )
}

function TabLabel({ label, count, badge }: Pick<TabItem, 'label' | 'count' | 'badge'>) {
  return (
    <>
      {label}
      {count != null && <span className="ms-0.5 font-sans text-[13px] font-medium tracking-normal text-fg-subtle tabular-nums">{formatNumber(count)}</span>}
      {badge != null && badge > 0 && <CountBadge n={badge} ring="var(--color-bg)" />}
    </>
  )
}

export interface TabsProps<V extends string> {
  items: TabItem<V>[]
  value: V
  onChange: (value: V) => void
  /** Nome acessível do tablist (ex.: "Seções do campeonato"). */
  label: string
  /** Prefixo dos ids (`{idPrefix}-tab-{value}` / `{idPrefix}-panel-{value}`). */
  idPrefix: string
  /** Fixa abaixo do header (padrão: true). */
  sticky?: boolean
  className?: string
}

/**
 * Abas em memória: tablist/tab com roving tabindex, ←/→ ativam, Home/End vão às pontas.
 * Use `TabPanel` com o mesmo `idPrefix` para o conteúdo.
 */
export function Tabs<V extends string>({ items, value, onChange, label, idPrefix, sticky = true, className }: TabsProps<V>) {
  const listRef = useRef<HTMLDivElement>(null)
  const style = useIndicator(listRef, '[aria-selected="true"]', [value, items.length])
  const enabled = items.filter((i) => !i.disabled)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = enabled.findIndex((i) => i.value === value)
    let next: TabItem<V> | undefined
    if (e.key === 'ArrowRight') next = enabled[(idx + 1) % enabled.length]
    else if (e.key === 'ArrowLeft') next = enabled[(idx - 1 + enabled.length) % enabled.length]
    else if (e.key === 'Home') next = enabled[0]
    else if (e.key === 'End') next = enabled[enabled.length - 1]
    if (!next) return
    e.preventDefault()
    onChange(next.value)
    requestAnimationFrame(() => document.getElementById(`${idPrefix}-tab-${next.value}`)?.focus())
  }

  return (
    <StickyBar sticky={sticky} className={className}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="fade-x relative flex gap-1 overflow-x-auto px-gutter scrollbar-none"
      >
        {items.map((item) => {
          const selected = item.value === value
          return (
            <button
              key={item.value}
              id={`${idPrefix}-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel-${item.value}`}
              tabIndex={selected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => onChange(item.value)}
              className={tabBtn}
            >
              <TabLabel label={item.label} count={item.count} badge={item.badge} />
            </button>
          )
        })}
        <Indicator style={style} />
      </div>
    </StickyBar>
  )
}

export function TabPanel({
  idPrefix,
  value,
  active,
  className,
  children,
}: {
  idPrefix: string
  value: string
  active: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${value}`}
      aria-labelledby={`${idPrefix}-tab-${value}`}
      hidden={!active}
      tabIndex={0}
      className={cn('outline-none focus-visible:outline-2 focus-visible:outline-offset-4', className)}
    >
      {active ? children : null}
    </div>
  )
}

export interface NavTabItem {
  to: string
  label: ReactNode
  end?: boolean
  count?: number
  badge?: number
}

/** Abas que são rotas (sub-rotas ou `?aba=`): `<nav>` com NavLink e `aria-current="page"` (DESIGN §5.7). */
export function NavTabs({ items, label, sticky = true, className }: { items: NavTabItem[]; label: string; sticky?: boolean; className?: string }) {
  const listRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const style = useIndicator(listRef, '[aria-current="page"]', [location.pathname, location.search, items.length])
  return (
    <StickyBar sticky={sticky} className={className}>
      <nav aria-label={label}>
        <div ref={listRef} className="fade-x relative flex gap-1 overflow-x-auto px-gutter scrollbar-none">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} viewTransition className={tabBtn}>
              <TabLabel label={item.label} count={item.count} badge={item.badge} />
            </NavLink>
          ))}
          <Indicator style={style} />
        </div>
      </nav>
    </StickyBar>
  )
}
