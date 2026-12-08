import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CircleCheck, CircleX, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useApp, type Toast as StoreToast, type ToastKind } from '@/store/useApp'
import { cn } from '@/lib/cn'
import { IconButton } from './IconButton'

const KIND: Record<ToastKind, { icon: LucideIcon; bar: string; text: string; duration: number }> = {
  success: { icon: CircleCheck, bar: 'before:bg-success', text: 'text-success-fg', duration: 4000 },
  info: { icon: Info, bar: 'before:bg-info', text: 'text-info-fg', duration: 4000 },
  warning: { icon: TriangleAlert, bar: 'before:bg-pending', text: 'text-pending-fg', duration: 6000 },
  error: { icon: CircleX, bar: 'before:bg-loss', text: 'text-loss-fg', duration: 8000 },
}

function ToastItem({ toast, onDismiss }: { toast: StoreToast; onDismiss: (id: string) => void }) {
  const meta = KIND[toast.kind] ?? KIND.info
  const Icon = meta.icon
  const action = toast.action
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const [dx, setDx] = useState(0)
  const remaining = useRef(meta.duration)
  const startedAt = useRef(0)
  const drag = useRef<{ x: number; id: number } | null>(null)

  const close = useCallback(() => {
    setLeaving(true)
    setTimeout(() => onDismiss(toast.id), 160)
  }, [onDismiss, toast.id])

  // Temporizador que pausa com hover, foco e aba oculta (DESIGN §5.15)
  useEffect(() => {
    const hidden = () => document.visibilityState === 'hidden'
    if (paused || leaving || hidden()) return
    startedAt.current = Date.now()
    const t = setTimeout(close, remaining.current)
    return () => {
      clearTimeout(t)
      remaining.current = Math.max(800, remaining.current - (Date.now() - startedAt.current))
    }
  }, [paused, leaving, close])

  useEffect(() => {
    const onVis = () => setPaused(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button, a')) return
    drag.current = { x: e.clientX, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    setPaused(true)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current) setDx(e.clientX - drag.current.x)
  }
  const onPointerEnd = () => {
    if (!drag.current) return
    drag.current = null
    if (Math.abs(dx) > 80) close()
    else {
      setDx(0)
      setPaused(false)
    }
  }

  return (
    <div
      // o container já é a região aria-live polite; só o erro é assertivo (DESIGN §7: toast de erro = alert)
      role={toast.kind === 'error' ? 'alert' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      style={dx ? { translate: `${dx}px 0`, opacity: Math.max(0.2, 1 - Math.abs(dx) / 200), transition: 'none' } : undefined}
      className={cn(
        'pointer-events-auto relative flex touch-pan-y items-start gap-3 overflow-hidden rounded-2xl bg-surface-3 p-3 pl-4 shadow-raised animate-fade-up',
        'before:absolute before:inset-y-0 before:left-0 before:w-[3px] forced-colors:border',
        'transition-[opacity,scale,translate] duration-150 ease-accel',
        meta.bar,
        leaving && 'scale-[0.98] opacity-0',
      )}
    >
      <Icon className={cn('mt-0.5 size-5 shrink-0', meta.text)} aria-hidden />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-sm font-semibold text-fg">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-[13px] text-fg-muted">{toast.description}</p>}
        {action &&
          (action.href ? (
            <Link to={action.href} onClick={close} className="mt-1.5 inline-flex text-sm font-semibold text-brand-soft hover:underline">
              {action.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                action.onClick?.()
                close()
              }}
              className="mt-1.5 inline-flex text-sm font-semibold text-brand-soft hover:underline"
            >
              {action.label}
            </button>
          ))}
      </div>
      <IconButton label="Dispensar aviso" icon={X} size="sm" onClick={close} className="-my-0.5 -mr-1" />
    </div>
  )
}

/**
 * Região de toasts (DESIGN §5.15): lê `toasts` do store e chama `dismissToast`. Máximo 3, o mais novo embaixo
 * (perto do polegar). Fica acima da bottom nav e do CTA fixo (classe `.toast-region`). `children` são avisos
 * persistentes (ex.: nova versão do PWA) empilhados acima dos toasts, na mesma pilha, sem se sobrepor a eles.
 */
export function Toaster({ children }: { children?: ReactNode }) {
  const toasts = useApp((s) => s.toasts)
  const dismissToast = useApp((s) => s.dismissToast)
  const visible = toasts.slice(-3)
  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="toast-region pointer-events-none fixed inset-x-3 z-(--z-toast) flex flex-col gap-2 md:inset-x-auto md:right-6 md:w-96"
    >
      {children}
      {visible.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={dismissToast} />
      ))}
    </div>
  )
}
