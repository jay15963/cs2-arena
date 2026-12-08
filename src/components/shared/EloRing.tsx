import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'

/** Faixas de Elo (DESIGN §2.5). O anel é preenchido pelo progresso dentro da faixa. */
export const ELO_TIERS = [
  { tier: 1, min: 0, max: 900, color: 'var(--color-tier-1)', text: 'text-fg-muted' },
  { tier: 2, min: 900, max: 1050, color: 'var(--color-tier-2)', text: 'text-win-fg' },
  { tier: 3, min: 1050, max: 1200, color: 'var(--color-tier-3)', text: 'text-tier-3' },
  { tier: 4, min: 1200, max: 1350, color: 'var(--color-tier-4)', text: 'text-dispute-fg' },
  { tier: 5, min: 1350, max: 1500, color: 'var(--color-tier-5)', text: 'text-live-fg' },
] as const

export type EloTier = (typeof ELO_TIERS)[number] & { progress: number }

export function eloTier(elo: number): EloTier {
  const t = [...ELO_TIERS].reverse().find((x) => elo >= x.min) ?? ELO_TIERS[0]
  // faixa 1 começa em 750 para o anel não ficar sempre vazio; faixa 5 enche até 1500
  const floor = t.tier === 1 ? 750 : t.min
  const progress = Math.min(1, Math.max(0.04, (elo - floor) / (t.max - floor)))
  return { ...t, progress }
}

export interface EloRingProps {
  elo: number
  /** Tamanho do conteúdo (logo); o anel mede `size + 8`. */
  size?: number
  children: ReactNode
  className?: string
}

/** Anel de nível em volta do logo (o "level ring" da FACEIT adaptado). O número fica ao lado, nunca dentro. */
export function EloRing({ elo, size = 40, children, className }: EloRingProps) {
  const t = eloTier(elo)
  const outer = size + 8
  const stroke = 2.5
  const r = (outer - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: outer, height: outer }}
      title={`Elo ${formatNumber(elo)} · faixa ${t.tier} de 5`}
    >
      <svg aria-hidden width={outer} height={outer} viewBox={`0 0 ${outer} ${outer}`} className="absolute inset-0 -rotate-90">
        <circle cx={outer / 2} cy={outer / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth={stroke} />
        <circle
          cx={outer / 2}
          cy={outer / 2}
          r={r}
          fill="none"
          stroke={t.color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * t.progress} ${c}`}
        />
      </svg>
      {children}
    </span>
  )
}

/** Elo em número com o ponto da faixa ("● 1.120"). */
export function EloBadge({ elo, delta, size = 'md', className }: { elo: number; delta?: number; size?: 'sm' | 'md'; className?: string }) {
  const t = eloTier(elo)
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 font-score tabular-nums', size === 'sm' ? 'text-[13px]' : 'text-score-sm', className)}
      title={`Elo ${formatNumber(elo)} · faixa ${t.tier} de 5`}
    >
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
      <span className="sr-only">Elo </span>
      {formatNumber(elo)}
      {delta != null && delta !== 0 && (
        <span className={cn('text-2xs', delta > 0 ? 'text-win-fg' : 'text-loss-fg')}>
          <span aria-hidden>{delta > 0 ? '▲' : '▼'}</span>
          <span className="sr-only">{delta > 0 ? ' subiu ' : ' caiu '}</span>
          {Math.abs(delta)}
        </span>
      )}
    </span>
  )
}
