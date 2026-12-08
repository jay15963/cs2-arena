import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { CircleAlert, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { tone as toneCls, type Tone } from '@/lib/tones'
import { useMediaQuery, MQ } from '@/lib/hooks/useMediaQuery'
import { Button } from './Button'
import { IconButton } from './IconButton'

export type SheetSize = 'sm' | 'md' | 'lg' | 'xl'
const SHEET_MAX: Record<SheetSize, string> = { sm: '24rem', md: '30rem', lg: '40rem', xl: '50rem' }

export interface ResponsiveSheetProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** sm 24rem (confirmações) · md 30rem (formulários curtos) · lg 40rem · xl 50rem. */
  size?: SheetSize
  children?: ReactNode
  /** Rodapé fixo com ações (mobile: empilhado, primário por último). */
  footer?: ReactNode
  /** Formulário com alterações: Esc/scrim/X pedem "Descartar alterações?". */
  dirty?: boolean
  /** Ícone em squircle no topo (confirmações destrutivas). */
  icon?: LucideIcon
  iconTone?: Tone
  /** Tela cheia no mobile (chave, comparativos). */
  fullScreenMobile?: boolean
  /** Envolve corpo + rodapé num `<form>` (o submit pode ficar no rodapé). */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void
  /** Esconde o X (ex.: fluxo que exige decisão). */
  hideClose?: boolean
  className?: string
  bodyClassName?: string
}

/**
 * Modal/bottom sheet único (DESIGN §5.14) sobre `<dialog class="sheet">`: bottom sheet abaixo de 768px e modal
 * centralizado acima. `showModal()` dá top layer, foco preso e resto inerte; Esc, scrim e X fecham; arrastar a alça
 * fecha no mobile. Erros ficam dentro do sheet (use `SheetError`), nunca em toast.
 *
 * Foco inicial: marque o elemento com `data-autofocus` (o `autoFocus` do React roda antes do `showModal()`, com o
 * dialog ainda fechado, e é ignorado).
 */
export function ResponsiveSheet({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
  dirty = false,
  icon: Icon,
  iconTone = 'loss',
  fullScreenMobile = false,
  onSubmit,
  hideClose = false,
  className,
  bodyClassName,
}: ResponsiveSheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  /** Onde o foco estava ao abrir o "Descartar alterações?" (volta para lá em "Continuar editando"). */
  const editFocus = useRef<HTMLElement | null>(null)
  const [mounted, setMounted] = useState(open)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const isDesktop = useMediaQuery(MQ.md)
  const titleId = useId()
  const descId = useId()

  const requestClose = useCallback(() => {
    if (dirty) {
      editFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setConfirmDiscard(true)
    } else onClose()
  }, [dirty, onClose])

  const resumeEditing = useCallback(() => {
    setConfirmDiscard(false)
    const el = editFocus.current
    editFocus.current = null
    requestAnimationFrame(() => {
      if (el?.isConnected) el.focus({ preventScroll: true })
      else ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
    })
  }, [])

  // Sincroniza a prop `open` com o <dialog>
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      setMounted(true)
      setConfirmDiscard(false)
      if (!d.open) {
        restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        d.style.translate = ''
        d.showModal()
        d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
      }
      return
    }
    if (d.open) d.close()
    const t = setTimeout(() => setMounted(false), 360) // deixa a animação de saída terminar
    const el = restoreFocus.current
    if (el?.isConnected) requestAnimationFrame(() => el.focus({ preventScroll: true }))
    return () => clearTimeout(t)
  }, [open])

  // Esc (cancel) e fechamentos nativos
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onEscape = () => {
      if (confirmDiscard) resumeEditing()
      else requestClose()
    }
    const onCancel = (e: Event) => {
      e.preventDefault()
      onEscape()
    }
    // Com alterações, o Esc é tratado no keydown: um `cancel` recusado seguido de outro Esc sem interação do
    // usuário é pulado pelo navegador (proteção do close watcher), que fecharia o dialog direto.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
      if (!dirty && !confirmDiscard) return
      if (hasOpenPopover()) return // o Esc fecha primeiro o popover aberto (menu, select)
      e.preventDefault()
      onEscape()
    }
    const onNativeClose = () => {
      if (!open) return
      if (dirty) {
        // fechou por fora do nosso fluxo com alterações pendentes: reabre e pergunta
        d.showModal()
        setConfirmDiscard(true)
        return
      }
      onClose()
    }
    d.addEventListener('cancel', onCancel)
    d.addEventListener('keydown', onKeyDown)
    d.addEventListener('close', onNativeClose)
    return () => {
      d.removeEventListener('cancel', onCancel)
      d.removeEventListener('keydown', onKeyDown)
      d.removeEventListener('close', onNativeClose)
    }
  }, [open, dirty, onClose, requestClose, resumeEditing, confirmDiscard])

  /* ───── Arrastar para fechar (só mobile) ───── */
  const drag = useRef<{ y: number; t: number; dy: number; active: boolean } | null>(null)
  const onDragStart = (e: ReactPointerEvent<HTMLElement>) => {
    if (isDesktop || e.pointerType === 'mouse') return
    if ((bodyRef.current?.scrollTop ?? 0) > 0) return
    if ((e.target as HTMLElement).closest('button, a, input, textarea, select')) return
    drag.current = { y: e.clientY, t: performance.now(), dy: 0, active: true }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onDragMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = drag.current
    const d = ref.current
    if (!s?.active || !d) return
    s.dy = Math.max(0, e.clientY - s.y)
    d.style.transition = 'none'
    d.style.translate = `0 ${s.dy}px`
  }
  const onDragEnd = () => {
    const s = drag.current
    const d = ref.current
    drag.current = null
    if (!s || !d) return
    const velocity = s.dy / Math.max(1, performance.now() - s.t)
    d.style.transition = ''
    if (s.dy > d.offsetHeight * 0.25 || velocity > 0.5) {
      d.style.translate = ''
      requestClose()
    } else {
      d.style.translate = ''
    }
  }

  const style = { '--sheet-max': SHEET_MAX[size] } as CSSProperties
  const showContent = open || mounted

  const header = (
    <header
      className="flex shrink-0 touch-none items-start gap-3 px-5 pt-4 pb-3"
      onPointerDown={onDragStart}
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
      onPointerCancel={onDragEnd}
    >
      <div className="min-w-0 flex-1">
        {Icon && (
          <span className={cn('mb-3 grid size-12 place-items-center rounded-2xl', toneCls[iconTone])}>
            <Icon className="size-6" strokeWidth={1.75} aria-hidden />
          </span>
        )}
        <h2 id={titleId} className="text-h3 text-fg">
          {confirmDiscard ? 'Descartar alterações?' : title}
        </h2>
        {(confirmDiscard || description) && (
          <div id={descId} className="mt-0.5 text-sm text-fg-muted">
            {confirmDiscard ? 'O que você preencheu neste formulário será perdido.' : description}
          </div>
        )}
      </div>
      {!hideClose && !confirmDiscard && (
        <IconButton label="Fechar" icon={X} onClick={requestClose} className="-mt-1 -mr-2" />
      )}
    </header>
  )

  const body = (
    <div ref={bodyRef} className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4', bodyClassName)}>
      {showContent ? children : null}
    </div>
  )

  const footerEl = footer ? (
    <footer className="grid shrink-0 gap-2 border-t border-line bg-surface-3 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:flex md:flex-wrap md:justify-end md:pb-4">
      {footer}
    </footer>
  ) : null

  const discard = (
    <footer className="grid shrink-0 gap-2 px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:flex md:justify-end md:pb-4">
      <Button variant="ghost" onClick={resumeEditing} autoFocus>
        Continuar editando
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          setConfirmDiscard(false)
          onClose()
        }}
      >
        Descartar
      </Button>
    </footer>
  )

  const inner = (
    <>
      <div
        aria-hidden
        className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 touch-none rounded-full bg-white/20 md:hidden"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
      />
      {header}
      {/* O formulário continua montado (só escondido) durante o "Descartar alterações?": nada do que foi
          preenchido se perde em "Continuar editando". */}
      {onSubmit ? (
        <form onSubmit={onSubmit} noValidate hidden={confirmDiscard} className="flex min-h-0 flex-1 flex-col">
          {body}
          {footerEl}
        </form>
      ) : (
        <div hidden={confirmDiscard} className="flex min-h-0 flex-1 flex-col">
          {body}
          {footerEl}
        </div>
      )}
      {confirmDiscard && discard}
    </>
  )

  return (
    <dialog
      ref={ref}
      className={cn(
        'sheet',
        fullScreenMobile && 'max-md:h-dvh max-md:max-h-dvh max-md:rounded-none',
        className,
      )}
      style={style}
      aria-labelledby={titleId}
      aria-describedby={description || confirmDiscard ? descId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose() // toque no scrim
      }}
    >
      <div className={cn('flex flex-col', fullScreenMobile ? 'h-full max-h-[inherit]' : 'max-h-[inherit]')}>{inner}</div>
    </dialog>
  )
}

/** Há um popover nativo aberto (menu, select)? O Esc deve fechar ele, não o sheet. */
function hasOpenPopover(): boolean {
  try {
    return !!document.querySelector(':popover-open')
  } catch {
    return false // navegador sem :popover-open
  }
}

/** Erro dentro do sheet/formulário (`role="alert"`). */
export function SheetError({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null
  return (
    <p role="alert" className={cn('flex items-start gap-1.5 text-[13px] text-loss-fg', className)}>
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
