import { Fragment, useCallback, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useMediaQuery } from '@/lib/hooks/useMediaQuery'
import { Popover, supportsPopover, type Align, type PopoverTriggerProps } from './Popover'
import { ResponsiveSheet } from './ResponsiveSheet'

export interface MenuItem {
  label: string
  icon?: LucideIcon
  /** Ação ao escolher. */
  onSelect?: () => void
  /** Rota interna (navega ao escolher). */
  to?: string
  /** Link externo (nova aba). */
  href?: string
  description?: string
  destructive?: boolean
  disabled?: boolean
  /** Separador antes deste item (ações destrutivas ficam separadas). */
  separatorBefore?: boolean
}

export interface MenuProps {
  items: MenuItem[]
  /** Nome acessível do menu ("Ações do time"). */
  label: string
  /** Título no topo do action sheet (touch): "FNX · Fenix Gaming". */
  title?: ReactNode
  trigger: (props: PopoverTriggerProps) => ReactNode
  align?: Align
  className?: string
}

const desktopItem =
  'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-fg-muted outline-none hover:bg-white/6 hover:text-fg focus-visible:bg-white/8 focus-visible:text-fg focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40'
const sheetItem =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] text-fg active:bg-white/8 hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-offset-[-2px]'

/**
 * Menu de ações (DESIGN §5.26): popover ancorado no desktop com ponteiro fino; action sheet (`ResponsiveSheet sm`)
 * no touch ou abaixo de md. ↑/↓, Home/End navegam; Esc fecha e devolve o foco ao gatilho.
 */
export function Menu({ items, label, title, trigger, align = 'end', className }: MenuProps) {
  const anchored = useMediaQuery('(min-width: 48rem) and (hover: hover) and (pointer: fine)') && supportsPopover
  const [sheetOpen, setSheetOpen] = useState(false)
  const navigate = useNavigate()

  const run = useCallback(
    (item: MenuItem) => {
      if (item.disabled) return
      if (item.to) navigate(item.to, { viewTransition: true })
      else if (item.href) window.open(item.href, '_blank', 'noopener,noreferrer')
      item.onSelect?.()
    },
    [navigate],
  )

  const focusFirst = useCallback((panel: HTMLElement) => {
    panel.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus()
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])'))
    const idx = list.indexOf(document.activeElement as HTMLButtonElement)
    let next: HTMLButtonElement | undefined
    if (e.key === 'ArrowDown') next = list[(idx + 1) % list.length]
    else if (e.key === 'ArrowUp') next = list[(idx - 1 + list.length) % list.length]
    else if (e.key === 'Home') next = list[0]
    else if (e.key === 'End') next = list[list.length - 1]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }

  const renderItems = (close: () => void, variant: 'desktop' | 'sheet') =>
    items.map((item, i) => {
      const Icon = item.icon
      return (
        <Fragment key={`${item.label}-${i}`}>
          {item.separatorBefore && i > 0 && <div role="separator" className="my-1 h-px bg-line" />}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              close()
              run(item)
            }}
            className={cn(variant === 'desktop' ? desktopItem : sheetItem, item.destructive && 'text-loss-fg hover:text-loss-fg')}
          >
            {Icon && <Icon className={cn('shrink-0', variant === 'desktop' ? 'size-4' : 'size-5')} strokeWidth={1.75} aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{item.label}</span>
              {item.description && <span className="block truncate text-xs text-fg-subtle">{item.description}</span>}
            </span>
          </button>
        </Fragment>
      )
    })

  if (anchored) {
    return (
      <Popover trigger={trigger} label={label} role="menu" align={align} onOpen={focusFirst} className={className}>
        {(close) => <div onKeyDown={onKeyDown}>{renderItems(close, 'desktop')}</div>}
      </Popover>
    )
  }

  return (
    <>
      {trigger({
        ref: () => {},
        onClick: () => setSheetOpen(true),
        'aria-expanded': sheetOpen,
        'aria-controls': undefined,
        'aria-haspopup': 'menu',
      })}
      <ResponsiveSheet open={sheetOpen} onClose={() => setSheetOpen(false)} size="sm" title={title ?? label}>
        <div role="menu" aria-label={label} onKeyDown={onKeyDown} className="-mx-2 grid gap-0.5 pb-2">
          {renderItems(() => setSheetOpen(false), 'sheet')}
        </div>
      </ResponsiveSheet>
    </>
  )
}
