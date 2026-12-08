import { cloneElement, useEffect, useId, useRef, useState, type FocusEvent, type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { useMediaQuery, MQ } from '@/lib/hooks/useMediaQuery'
import { placePanel, supportsPopover, type Placement } from './Popover'

type TriggerProps = HTMLAttributes<HTMLElement>

export interface TooltipProps {
  content: ReactNode
  children: ReactElement<TriggerProps>
  placement?: Placement
  className?: string
}

/**
 * Tooltip (DESIGN §5.26): só com ponteiro fino e só como complemento — a informação precisa existir em texto.
 * Entra em 300ms, sai na hora. Usa `popover="manual"` (top layer, funciona dentro de dialogs).
 */
export function Tooltip({ content, children, placement = 'top', className }: TooltipProps) {
  const fine = useMediaQuery(MQ.pointerFine)
  const id = `tt-${useId().replace(/:/g, '')}`
  const tipRef = useRef<HTMLSpanElement>(null)
  const anchor = useRef<HTMLElement | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const tip = tipRef.current
    if (!tip || !anchor.current) return
    if (open) {
      if (supportsPopover && !tip.matches(':popover-open')) tip.showPopover()
      placePanel(tip, anchor.current, { placement, align: 'center', offset: 8 })
    } else if (supportsPopover && tip.matches(':popover-open')) {
      tip.hidePopover()
    }
  }, [open, placement])

  useEffect(() => () => clearTimeout(timer.current), [])

  if (!fine) return children

  const show = (el: HTMLElement) => {
    anchor.current = el
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(true), 300)
  }
  const hide = () => {
    clearTimeout(timer.current)
    setOpen(false)
  }
  const p = children.props
  const describedBy = [p['aria-describedby'], id].filter(Boolean).join(' ')

  return (
    <>
      {cloneElement(children, {
        'aria-describedby': describedBy,
        onMouseEnter: (e: MouseEvent<HTMLElement>) => {
          p.onMouseEnter?.(e)
          show(e.currentTarget)
        },
        onMouseLeave: (e: MouseEvent<HTMLElement>) => {
          p.onMouseLeave?.(e)
          hide()
        },
        onFocus: (e: FocusEvent<HTMLElement>) => {
          p.onFocus?.(e)
          if (e.currentTarget.matches(':focus-visible')) show(e.currentTarget)
        },
        onBlur: (e: FocusEvent<HTMLElement>) => {
          p.onBlur?.(e)
          hide()
        },
      })}
      <span
        ref={tipRef}
        id={id}
        role="tooltip"
        popover={supportsPopover ? 'manual' : undefined}
        hidden={!supportsPopover && !open ? true : undefined}
        className={cn(
          'popover-panel z-(--z-tooltip) max-w-64 rounded-lg bg-surface-4 px-2 py-1 text-xs text-fg shadow-raised forced-colors:border',
          !supportsPopover && 'fixed',
          className,
        )}
      >
        {content}
      </span>
    </>
  )
}
