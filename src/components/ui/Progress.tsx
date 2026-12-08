import { cn } from '@/lib/cn'
import { toneBg, type Tone } from '@/lib/tones'

export interface ProgressProps {
  value: number
  max?: number
  /** Nome acessível ("Vagas preenchidas"). */
  label: string
  /** Texto do valor para leitores de tela ("12 de 16 times"). */
  valueText?: string
  tone?: Tone
  size?: 'sm' | 'md'
  className?: string
}

/** Barra de progresso (vagas, etapas do wizard). */
export function Progress({ value, max = 100, label, valueText, tone = 'brand', size = 'md', className }: ProgressProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      className={cn('w-full overflow-hidden rounded-full bg-white/8 forced-colors:border', size === 'sm' ? 'h-1' : 'h-1.5', className)}
    >
      <div className={cn('h-full rounded-full', toneBg[tone])} style={{ width: `${pct}%` }} />
    </div>
  )
}
