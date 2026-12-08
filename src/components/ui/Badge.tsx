import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react'
import { Trophy, type LucideIcon } from 'lucide-react'
import type { StageFormat } from '@/domain/types'
import { cn } from '@/lib/cn'
import { tone as toneCls, type Tone } from '@/lib/tones'
import { formatNumber, formatOrdinal, formatPlacementRange } from '@/lib/format'
import { bestOfLabel, bestOfLongLabel, stageFormatIcon, stageFormatLabel, gcLevelLabel } from '@/lib/labels'

/* ───────── Tag (DESIGN §5.3) ───────── */

export interface TagProps extends ComponentPropsWithRef<'span'> {
  tone?: Tone
  icon?: LucideIcon
  size?: 'md' | 'sm'
}

/** Etiqueta em escrita normal (sem caixa alta): calendário, formatos, metadados. */
export function Tag({ tone = 'neutral', icon: Icon, size = 'md', className, children, ...rest }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-md text-2xs font-semibold whitespace-nowrap forced-colors:outline forced-colors:outline-1',
        size === 'sm' ? 'h-5 px-1.5' : 'h-6 px-2',
        toneCls[tone],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="size-3 shrink-0" strokeWidth={2} aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  )
}

/* ───────── CountBadge ───────── */

export interface CountBadgeProps {
  n: number
  max?: number
  /** Cor do anel (superfície de baixo). Padrão: surface-1. */
  ring?: string
  className?: string
  style?: CSSProperties
}

/** Badge numérico vermelho (`danger`, texto branco 4,8:1). O número também precisa estar no nome acessível do pai. */
export function CountBadge({ n, max = 99, ring, className, style }: CountBadgeProps) {
  if (n <= 0) return null
  return (
    <span
      key={n}
      aria-hidden
      style={{ '--badge-ring': ring ?? 'var(--color-surface-1)', ...style } as CSSProperties}
      className={cn(
        'pointer-events-none grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-3xs leading-none font-bold text-white tabular-nums ring-2 ring-(--badge-ring) animate-badge-pop',
        className,
      )}
    >
      {n > max ? `${max}+` : n}
    </span>
  )
}

/** Ponto "novo" sem número. */
export function NewDot({ className, ring }: { className?: string; ring?: string }) {
  return (
    <span
      aria-hidden
      style={{ '--badge-ring': ring ?? 'var(--color-surface-1)' } as CSSProperties}
      className={cn('size-2 rounded-full bg-danger ring-2 ring-(--badge-ring)', className)}
    />
  )
}

/* ───────── LiveDot ───────── */

/** Ponto "ao vivo" com ping (estático com movimento reduzido). */
export function LiveDot({ className, tone = 'live' }: { className?: string; tone?: 'live' | 'current' }) {
  return (
    <span aria-hidden className={cn('relative inline-flex size-1.5 shrink-0', className)}>
      <span className={cn('absolute inset-0 rounded-full animate-live-ping motion-reduce:hidden', tone === 'live' ? 'bg-live' : 'bg-current')} />
      <span className={cn('relative size-1.5 rounded-full', tone === 'live' ? 'bg-live' : 'bg-current')} />
    </span>
  )
}

/* ───────── FilterChip ───────── */

export interface FilterChipProps extends Omit<ComponentPropsWithRef<'button'>, 'children'> {
  pressed: boolean
  count?: number
  icon?: LucideIcon
  children: ReactNode
}

export function FilterChip({ pressed, count, icon: Icon, className, children, type = 'button', ...rest }: FilterChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(
        'relative inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-full bg-surface-2 px-4 text-[13px] font-medium whitespace-nowrap text-fg-muted ring-1 ring-line ring-inset',
        'transition-colors duration-150 hover:text-fg active:bg-surface-3 after:absolute after:inset-x-0 after:-inset-y-1',
        'aria-pressed:bg-brand/14 aria-pressed:text-brand-soft aria-pressed:ring-brand/40 forced-colors:aria-pressed:outline forced-colors:aria-pressed:outline-2',
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="size-4" strokeWidth={1.75} aria-hidden />}
      {children}
      {count != null && (
        <span className={cn('ms-0.5 tabular-nums', pressed ? 'text-brand-soft/80' : 'text-fg-subtle')}>{formatNumber(count)}</span>
      )}
    </button>
  )
}

/** Trilho horizontal rolável de chips (sangra até a borda, com fade). */
export function ChipRail({ className, children, label }: { className?: string; children: ReactNode; label?: string }) {
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      className={cn('fade-x bleed-x scroll-px-gutter relative flex snap-x gap-2 overflow-x-auto overscroll-x-contain px-gutter py-1 scrollbar-none', className)}
    >
      {children}
    </div>
  )
}

/* ───────── Chips de dados ───────── */

/** "MD1", "MD3", "MD5" com `<abbr>` explicando. */
export function MdChip({ bestOf, className }: { bestOf: number; className?: string }) {
  return (
    <abbr
      title={bestOfLongLabel(bestOf)}
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-sm bg-white/6 px-1.5 text-3xs font-bold tracking-[0.04em] text-fg-muted no-underline',
        className,
      )}
    >
      {bestOfLabel(bestOf)}
    </abbr>
  )
}

/** Chip neutro "GC 14" (sem as cores da GamersClub). */
export function GcChip({ level, min, className }: { level: number; min?: boolean; className?: string }) {
  return (
    <span
      title={min ? `Nível GamersClub ${level} ou mais` : `Nível GamersClub ${level}`}
      className={cn('inline-flex h-6 shrink-0 items-center rounded-md px-2 font-score text-[13px]', toneCls.neutral, className)}
    >
      {gcLevelLabel(level)}
      {min ? '+' : ''}
    </span>
  )
}

/** Chip de formato de estágio: neutro com ícone (cor nunca, para não brigar com status). */
export function FormatChip({ format, size = 'md', className }: { format: StageFormat; size?: 'md' | 'sm'; className?: string }) {
  return (
    <Tag tone="neutral" icon={stageFormatIcon[format]} size={size} className={className}>
      {stageFormatLabel[format]}
    </Tag>
  )
}

/** Chip "Você" / "Seu time". */
export function YouChip({ children = 'Você', className }: { children?: ReactNode; className?: string }) {
  return (
    <Tag tone="brand" size="sm" className={className}>
      {children}
    </Tag>
  )
}

/* ───────── Pílula de colocação ───────── */

const placeStyle: Record<1 | 2 | 3, string> = {
  1: 'bg-gold text-gold-ink',
  2: 'bg-silver text-silver-ink',
  3: 'bg-bronze text-bronze-ink',
}

/** Ouro/prata/bronze com troféu; abaixo do 3º, só texto ("5º–8º"). */
export function PlacementPill({ place, to, className }: { place: number; to?: number; className?: string }) {
  const label = to && to !== place ? formatPlacementRange(place, to) : formatOrdinal(place)
  if (place <= 3) {
    const p = Math.max(1, place) as 1 | 2 | 3
    return (
      <span
        className={cn(
          'inline-flex h-6 w-[65px] shrink-0 items-center justify-center gap-1 rounded-sm text-2xs font-bold tabular-nums forced-colors:outline forced-colors:outline-1',
          placeStyle[p],
          className,
        )}
      >
        <Trophy className="size-3" strokeWidth={2.25} aria-hidden />
        {label}
      </span>
    )
  }
  return <span className={cn('inline-flex h-6 min-w-[65px] items-center justify-center text-2xs font-semibold tabular-nums text-fg-subtle', className)}>{label}</span>
}
