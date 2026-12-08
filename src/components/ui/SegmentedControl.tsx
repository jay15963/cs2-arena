import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SegmentOption<V extends string> {
  value: V
  label: ReactNode
  icon?: LucideIcon
  /** Nome acessível quando o rótulo for só ícone. */
  ariaLabel?: string
}

export interface SegmentedControlProps<V extends string> {
  options: SegmentOption<V>[]
  value: V
  onChange: (value: V) => void
  /** Nome acessível do grupo. */
  label: string
  /** Largura total (mobile): segmentos dividem o espaço. */
  block?: boolean
  className?: string
}

/**
 * Controle segmentado (DESIGN §5.7): radiogroup com ←/→. Rola na horizontal se não couber.
 * O container de 44px inteiro é clicável no touch (cada segmento estende a área com `after`).
 */
export function SegmentedControl<V extends string>({ options, value, onChange, label, block, className }: SegmentedControlProps<V>) {
  const ref = useRef<HTMLDivElement>(null)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = options.findIndex((o) => o.value === value)
    let next: SegmentOption<V> | undefined
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = options[(idx + 1) % options.length]
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = options[(idx - 1 + options.length) % options.length]
    else if (e.key === 'Home') next = options[0]
    else if (e.key === 'End') next = options[options.length - 1]
    if (!next) return
    e.preventDefault()
    onChange(next.value)
    const i = options.indexOf(next)
    requestAnimationFrame(() => ref.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[i]?.focus())
  }

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'relative h-11 max-w-full gap-0.5 overflow-x-auto rounded-xl bg-surface-2 p-1 ring-1 ring-line ring-inset scrollbar-none pointer-fine:h-10',
        block ? 'flex w-full' : 'inline-flex',
        className,
      )}
    >
      {options.map((o) => {
        const checked = o.value === value
        const Icon = o.icon
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={o.ariaLabel}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex h-9 min-w-16 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold whitespace-nowrap text-fg-subtle',
              'transition-colors duration-150 hover:text-fg active:text-fg pointer-fine:h-8 after:absolute after:-inset-1 focus-visible:outline-offset-0',
              'aria-checked:bg-surface-4 aria-checked:text-brand-soft aria-checked:shadow-[0_1px_0_rgb(255_255_255/0.06)_inset] forced-colors:aria-checked:outline forced-colors:aria-checked:outline-2',
              block && 'flex-1',
            )}
          >
            {Icon && <Icon className="size-4" strokeWidth={checked ? 2.25 : 1.75} aria-hidden />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
