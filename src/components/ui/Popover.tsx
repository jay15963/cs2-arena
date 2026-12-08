import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from 'react'
import { cn } from '@/lib/cn'

export const supportsPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype

/** `right`: ao lado do gatilho (itens empilhados, como a sidebar recolhida), virando para a esquerda sem espaço. */
export type Placement = 'bottom' | 'top' | 'right'
export type Align = 'start' | 'end' | 'center'

/** Posiciona um painel `position: fixed` junto ao gatilho, virando para o outro lado quando falta espaço. */
export function placePanel(panel: HTMLElement, anchor: HTMLElement, { placement = 'bottom', align = 'start', offset = 6 }: { placement?: Placement; align?: Align; offset?: number } = {}) {
  const r = anchor.getBoundingClientRect()
  const pw = panel.offsetWidth
  const ph = panel.offsetHeight
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  const margin = 8
  if (placement === 'right') {
    let left = r.right + offset
    if (left + pw > vw - margin && r.left - pw - offset > margin) left = r.left - pw - offset
    const top = r.top + r.height / 2 - ph / 2
    panel.style.left = `${Math.round(Math.min(Math.max(margin, left), vw - pw - margin))}px`
    panel.style.top = `${Math.round(Math.min(Math.max(margin, top), vh - ph - margin))}px`
    return
  }
  let top = placement === 'bottom' ? r.bottom + offset : r.top - ph - offset
  if (placement === 'bottom' && top + ph > vh - margin && r.top - ph - offset > margin) top = r.top - ph - offset
  if (placement === 'top' && top < margin && r.bottom + offset + ph < vh - margin) top = r.bottom + offset
  let left = align === 'start' ? r.left : align === 'end' ? r.right - pw : r.left + r.width / 2 - pw / 2
  left = Math.min(Math.max(margin, left), vw - pw - margin)
  top = Math.min(Math.max(margin, top), vh - ph - margin)
  panel.style.left = `${Math.round(left)}px`
  panel.style.top = `${Math.round(top)}px`
}

export interface PopoverTriggerProps {
  ref: RefCallback<HTMLElement>
  onClick: () => void
  /** Lembra se o painel estava aberto no início do toque/clique no gatilho (ver `toggle`). */
  onPointerDown?: () => void
  'aria-expanded': boolean
  'aria-controls'?: string
  'aria-haspopup': 'dialog' | 'menu'
}

export interface PopoverProps {
  /** Renderiza o gatilho recebendo ref/handlers/aria. */
  trigger: (props: PopoverTriggerProps) => ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  /** Nome acessível do painel. */
  label: string
  align?: Align
  placement?: Placement
  role?: 'dialog' | 'menu'
  className?: string
  /** Chamado ao abrir (ex.: focar o primeiro item). */
  onOpen?: (panel: HTMLElement) => void
  onOpenChange?: (open: boolean) => void
}

/**
 * Popover ancorado (DESIGN §5.26): usa o `popover="auto"` nativo (top layer, Esc e clique fora) e cai para um
 * painel fixo com os mesmos fechamentos onde a API não existe. O foco volta ao gatilho ao fechar.
 */
export function Popover({ trigger, children, label, align = 'start', placement = 'bottom', role = 'dialog', className, onOpen, onOpenChange }: PopoverProps) {
  const id = `pop-${useId().replace(/:/g, '')}`
  const anchorRef = useRef<HTMLElement | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  /** O painel estava aberto quando o ponteiro desceu no gatilho? */
  const openAtPress = useRef(false)

  const setOpenState = useCallback(
    (v: boolean) => {
      setOpen(v)
      onOpenChange?.(v)
    },
    [onOpenChange],
  )

  const close = useCallback(() => {
    const p = panelRef.current
    if (supportsPopover && p?.matches(':popover-open')) p.hidePopover()
    else setOpenState(false)
  }, [setOpenState])

  const onTriggerPointerDown = () => {
    const p = panelRef.current
    openAtPress.current = !!p && (supportsPopover ? p.matches(':popover-open') : open)
  }

  const toggle = () => {
    const p = panelRef.current
    const wasOpen = openAtPress.current
    openAtPress.current = false
    if (!p) return
    if (supportsPopover) {
      // O light dismiss do `popover="auto"` já fecha o painel no clique do gatilho (que fica fora dele) antes do
      // `click`: sem isto, o toggle o reabriria e o gatilho nunca fecharia o popover.
      if (p.matches(':popover-open')) p.hidePopover()
      else if (!wasOpen) p.showPopover()
    } else setOpenState(!open)
  }

  // eventos nativos do popover
  useEffect(() => {
    const p = panelRef.current
    if (!p || !supportsPopover) return
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === 'open'
      setOpenState(isOpen)
      if (!isOpen && anchorRef.current && (document.activeElement === document.body || p.contains(document.activeElement))) {
        anchorRef.current.focus({ preventScroll: true })
      }
    }
    p.addEventListener('toggle', onToggle)
    return () => p.removeEventListener('toggle', onToggle)
  }, [setOpenState])

  // posicionamento e foco inicial
  useEffect(() => {
    const p = panelRef.current
    const a = anchorRef.current
    if (!open || !p || !a) return
    placePanel(p, a, { placement, align })
    onOpen?.(p)
    const reposition = () => placePanel(p, a, { placement, align })
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open, placement, align, onOpen])

  // fallback sem popover nativo: Esc e clique fora
  useEffect(() => {
    if (supportsPopover || !open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenState(false)
        anchorRef.current?.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panelRef.current?.contains(t) && !anchorRef.current?.contains(t)) setOpenState(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, setOpenState])

  return (
    <>
      {trigger({
        ref: (el) => {
          anchorRef.current = el
        },
        onClick: toggle,
        onPointerDown: onTriggerPointerDown,
        'aria-expanded': open,
        'aria-controls': id,
        'aria-haspopup': role,
      })}
      <div
        ref={panelRef}
        id={id}
        popover={supportsPopover ? 'auto' : undefined}
        role={role}
        aria-label={label}
        hidden={!supportsPopover && !open ? true : undefined}
        className={cn(
          'popover-panel z-(--z-tooltip) min-w-48 rounded-xl bg-surface-4 p-1 shadow-raised forced-colors:border',
          !supportsPopover && 'fixed',
          className,
        )}
      >
        {typeof children === 'function' ? children(close) : children}
      </div>
    </>
  )
}
