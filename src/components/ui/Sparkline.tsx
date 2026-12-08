import { useId } from 'react'
import { cn } from '@/lib/cn'

export interface SparklineProps {
  data: number[]
  /** Altura em px (a largura é fluida, 100%). */
  height?: number
  className?: string
  /** Cor do traço (CSS). Padrão: âmbar da marca. */
  color?: string
}

/** Sparkline SVG própria (DESIGN §5.21): traço âmbar, área em gradiente 25% → 0% e ponto no último valor. Decorativa. */
export function Sparkline({ data, height = 32, className, color = 'var(--color-brand)' }: SparklineProps) {
  const id = useId().replace(/:/g, '')
  if (data.length < 2) return null
  const w = 100
  const h = height
  const pad = 3
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w
    const y = pad + (1 - (v - min) / span) * (h - pad * 2)
    return [x, y] as const
  })
  const line = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const area = `0,${h} ${line} ${w},${h}`
  const last = pts[pts.length - 1]!
  return (
    <div aria-hidden className={cn('relative w-full', className)} style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block size-full overflow-visible">
        <defs>
          <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.25" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill={`url(#sp-${id})`} />
        <polyline
          points={line}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      {/* ponto do último valor em HTML: o SVG estica na horizontal e deformaria um <circle> */}
      <span
        className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ left: `${last[0]}%`, top: last[1], background: color }}
      />
    </div>
  )
}
