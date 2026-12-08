import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { prefersReducedMotion } from '@/lib/hooks/useReducedMotion'
import { Tag } from './Badge'
import { Sparkline } from './Sparkline'

/** Contagem até o valor em 600ms ao entrar no viewport (direto com movimento reduzido). */
function useCountUp(target: number, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(enabled && !prefersReducedMotion() ? 0 : target)
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) {
      setValue(target)
      return
    }
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setValue(target)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        io.disconnect()
        const start = performance.now()
        const from = 0
        const tick = (t: number) => {
          const p = Math.min(1, (t - start) / 600)
          const eased = 1 - (1 - p) ** 3
          setValue(Math.round(from + (target - from) * eased))
          if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [target, enabled])
  return [ref, value] as const
}

export interface StatCardProps {
  label: string
  /** Número (animado e formatado) ou texto pronto ("14V 6D"). */
  value: number | string
  /** Formatação do número (padrão: milhar pt-BR). */
  format?: (n: number) => string
  icon?: LucideIcon
  /** Variação: positivo = melhora (verde). Use `invert` quando menor é melhor (posição). */
  delta?: number | null
  deltaLabel?: string
  invert?: boolean
  /** Nota ao lado do delta ("vs. snapshot anterior"). */
  note?: ReactNode
  /** Série para a sparkline (opcional). */
  trend?: number[]
  /** Liga a contagem animada (padrão: true para números). */
  animate?: boolean
  className?: string
}

/** KPI (DESIGN §5.21): overline + ícone, valor `font-score text-stat`, delta e sparkline. */
export function StatCard({ label, value, format = formatNumber, icon: Icon, delta, deltaLabel, invert, note, trend, animate = true, className }: StatCardProps) {
  const numeric = typeof value === 'number'
  const [ref, shown] = useCountUp(numeric ? value : 0, numeric && animate)
  const good = delta != null && delta !== 0 ? (invert ? delta < 0 : delta > 0) : null
  return (
    <div ref={ref} className={cn('@container/card relative rounded-2xl bg-surface-2 p-4 shadow-card forced-colors:border', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-overline text-fg-subtle uppercase">{label}</p>
        {Icon && (
          <span className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-xl bg-white/5 text-fg-muted ring-1 ring-line ring-inset">
            <Icon className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 font-score text-stat text-fg @[220px]/card:text-4xl">
        <span className="sr-only">{numeric ? format(value) : value}</span>
        <span aria-hidden>{numeric ? format(shown) : value}</span>
      </p>
      {(delta != null || note) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {delta != null && (
            <Tag
              size="sm"
              tone={good == null ? 'neutral' : good ? 'win' : 'loss'}
              icon={delta === 0 ? Minus : (invert ? delta < 0 : delta > 0) ? TrendingUp : TrendingDown}
            >
              {deltaLabel ?? (delta === 0 ? '–' : `${delta > 0 ? '▲' : '▼'} ${formatNumber(Math.abs(delta))}`)}
            </Tag>
          )}
          {note && <span className="text-xs text-fg-subtle">{note}</span>}
        </div>
      )}
      {trend && trend.length > 1 && <Sparkline data={trend} className="mt-3" />}
    </div>
  )
}

/** Grade de KPIs responsiva ao container `main` (2 → 4 colunas). */
export function StatGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('grid grid-cols-2 gap-3 @3xl/main:grid-cols-4 md:gap-4', className)}>{children}</div>
}
