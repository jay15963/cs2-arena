import { useId } from 'react'
import { cn } from '@/lib/cn'

/**
 * Glifo do logo (monograma "A" com a mira), o mesmo de `public/logo.svg` (DESIGN §8.4).
 * `tone="brand"`: gradiente âmbar · `tone="current"`: herda a cor (marca-d'água, sobre âmbar).
 */
export function LogoGlyph({
  size = 32,
  tone = 'brand',
  className,
  title,
}: {
  size?: number | string
  tone?: 'brand' | 'current'
  className?: string
  /** Sem `title` o glifo é decorativo (`aria-hidden`). */
  title?: string
}) {
  const id = useId().replace(/:/g, '')
  const fill = tone === 'brand' ? `url(#lg-${id})` : 'currentColor'
  const ring = tone === 'brand' ? '#FFB21A' : 'currentColor'
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {tone === 'brand' && (
        <defs>
          <linearGradient id={`lg-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFC247" />
            <stop offset="1" stopColor="#FF9A1F" />
          </linearGradient>
        </defs>
      )}
      <g fill={fill}>
        <path d="M210 48h92l160 416h-90L256 158 140 464H50z" />
        <rect x="174" y="344" width="58" height="16" rx="2" />
        <rect x="280" y="344" width="58" height="16" rx="2" />
        <rect x="248" y="282" width="16" height="46" rx="2" />
        <rect x="248" y="376" width="16" height="46" rx="2" />
        <circle cx="256" cy="352" r="10" />
      </g>
      <circle cx="256" cy="352" r="50" fill="none" stroke={ring} strokeWidth="16" />
    </svg>
  )
}

/** Mira gigante a 6% como marca-d'água (heróis, login, EmptyState de página). Posicione com `className`. */
export function CrosshairWatermark({ className, size = 240 }: { className?: string; size?: number }) {
  return <LogoGlyph size={size} tone="current" className={cn('pointer-events-none absolute text-fg opacity-[0.06] select-none', className)} />
}
