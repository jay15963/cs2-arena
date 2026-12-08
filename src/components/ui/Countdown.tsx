import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { countdownParts, formatCountdown, formatCountdownAccessible, toDate } from '@/lib/format'
import { useNow } from '@/lib/hooks/useNow'

export interface CountdownProps {
  /** Prazo (ISO, Date ou ms). */
  to: string | number | Date
  variant?: 'inline' | 'block' | 'ring'
  /** Texto antes do tempo no `inline` ("Check-in fecha em"). */
  label?: string
  /** Rótulo quando o prazo passa. */
  endedLabel?: string
  /** `ring`: duração total da janela (ms) para o arco. Padrão: 60 min. */
  totalMs?: number
  /** Texto do marco final anunciado ao leitor de tela ("Check-in encerrado"). */
  endedAnnouncement?: string
  /** Chamado uma vez quando o prazo passa. */
  onEnd?: () => void
  className?: string
}

const MILESTONES = [10 * 60_000, 5 * 60_000, 60_000]

function urgencyClass(remaining: number) {
  if (remaining <= 0) return 'text-fg-subtle'
  if (remaining <= 2 * 60_000) return 'text-live-fg animate-urgent motion-reduce:animate-none'
  if (remaining <= 10 * 60_000) return 'text-brand'
  return 'text-fg'
}

/** Texto compacto para o centro do anel de 44px. */
function ringText(remaining: number) {
  if (remaining <= 0) return '0'
  const p = countdownParts(remaining)
  if (p.days) return `${p.days}d`
  if (p.hours) return `${p.hours}h`
  if (p.minutes) return `${p.minutes}m`
  return `${p.seconds}s`
}

/**
 * Contagem regressiva (DESIGN §5.12). Usa o relógio único (`useNow`). `role="timer"` com `aria-live="off"`;
 * uma região separada anuncia só os marcos (10 min, 5 min, 1 min e encerrado).
 */
export function Countdown({
  to,
  variant = 'inline',
  label,
  endedLabel = 'Encerrado',
  totalMs = 60 * 60_000,
  endedAnnouncement,
  onEnd,
  className,
}: CountdownProps) {
  const now = useNow(1000)
  const target = toDate(to).getTime()
  const remaining = Math.max(0, target - now)
  const [announcement, setAnnouncement] = useState('')
  const prev = useRef(remaining)
  const ended = useRef(remaining <= 0)

  useEffect(() => {
    const before = prev.current
    prev.current = remaining
    for (const m of MILESTONES) {
      if (before > m && remaining <= m && remaining > 0) {
        setAnnouncement(`Faltam ${formatCountdownAccessible(m)}`)
      }
    }
    if (remaining <= 0 && !ended.current) {
      ended.current = true
      setAnnouncement(endedAnnouncement ?? endedLabel)
      onEnd?.()
    }
  }, [remaining, endedAnnouncement, endedLabel, onEnd])

  const live = (
    <span className="sr-only" aria-live="polite">
      {announcement}
    </span>
  )
  const accessible = remaining > 0 ? `${label ? `${label} ` : ''}${formatCountdownAccessible(remaining)}` : endedLabel

  if (variant === 'block') {
    const p = countdownParts(remaining)
    const cells = (p.days > 0 ? [[p.days, 'Dias']] : []).concat([
      [p.hours, 'H'],
      [p.minutes, 'Min'],
      [p.seconds, 'S'],
    ]) as [number, string][]
    return (
      <div className={className}>
        <div
          role="timer"
          aria-live="off"
          aria-label={accessible}
          className={cn(
            'grid divide-x divide-line rounded-2xl bg-surface-2 shadow-card forced-colors:border',
            cells.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
          )}
        >
          {cells.map(([n, l]) => (
            <div key={l} className="px-1 py-3 text-center">
              <div className={cn('font-score text-score-lg', remaining <= 0 ? 'text-fg-subtle' : 'text-fg')}>{String(n).padStart(2, '0')}</div>
              <div className="mt-1 text-2xs font-semibold tracking-[0.12em] text-fg-subtle uppercase">{l}</div>
            </div>
          ))}
        </div>
        {live}
      </div>
    )
  }

  if (variant === 'ring') {
    const size = 44
    const stroke = 3
    const r = (size - stroke) / 2
    const c = 2 * Math.PI * r
    const progress = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0
    return (
      <span className={cn('relative inline-grid size-11 shrink-0 place-items-center', className)} role="timer" aria-live="off" aria-label={accessible}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-pending)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
          />
        </svg>
        <span aria-hidden className={cn('relative font-score text-xs', urgencyClass(remaining))}>
          {ringText(remaining)}
        </span>
        {live}
      </span>
    )
  }

  return (
    <span className={cn('inline-flex items-baseline gap-1', className)}>
      {label && remaining > 0 && <span>{label}</span>}
      <span role="timer" aria-live="off" aria-label={accessible} className={cn('font-score text-[15px]', urgencyClass(remaining))}>
        {formatCountdown(remaining, endedLabel)}
      </span>
      {live}
    </span>
  )
}
