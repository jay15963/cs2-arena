import { useState, type CSSProperties } from 'react'
import type { Team } from '@/domain/types'
import { cn } from '@/lib/cn'
import { readableTextOn, teamColor } from '@/lib/color'

/** O mínimo para desenhar um logo (aceita `Team` inteiro ou um resumo). */
export type TeamLogoTeam = Pick<Team, 'name' | 'tag' | 'color'> & Partial<Pick<Team, 'id' | 'logoUrl'>>

export interface TeamLogoProps {
  /** `null`/ausente = vaga a definir (tracejado com "?"). */
  team?: TeamLogoTeam | null
  /** px: 16 · 20 · 24 · 32 · 40 · 56 · 72 · 96 (DESIGN §5.5). */
  size?: number
  /**
   * Nome acessível. Padrão: decorativo (o nome do time aparece ao lado).
   * `true` = "Logo do {nome}"; string = texto próprio.
   */
  label?: boolean | string
  /** Placeholder quando não há time: `tbd` ("?") ou `bye` (folga). */
  placeholder?: 'tbd' | 'bye'
  /** Recorte circular (carrossel de partidas). */
  round?: boolean
  /** Anel de destaque (o seu time no header). */
  ring?: boolean
  className?: string
}

const FONT_FACTOR: Record<number, number> = { 1: 0.5, 2: 0.46, 3: 0.38, 4: 0.3, 5: 0.25 }

/** Texto do logo gerado: a tag em caixa alta; abaixo de 24px, só os 2 primeiros caracteres. */
function logoText(tag: string, size: number) {
  const clean = tag.trim().toUpperCase() || '?'
  return size < 24 ? clean.slice(0, 2) : clean.slice(0, 5)
}

/**
 * Logo de time (DESIGN §5.5): squircle `rounded-[22%]`. Com `logoUrl`, a imagem (cai para o gerado se falhar);
 * sem imagem, o logo gerado com a tag sobre o gradiente da cor do time, em branco ou quase-preto (o de maior contraste).
 */
export function TeamLogo({ team, size = 40, label, placeholder = 'tbd', round, ring, className }: TeamLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const shape = round ? 'rounded-full' : 'rounded-[22%]'
  const box: CSSProperties = { width: size, height: size }

  if (!team) {
    return (
      <span
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label ? (typeof label === 'string' ? label : placeholder === 'bye' ? 'Folga' : 'A definir') : undefined}
        className={cn(
          'inline-grid shrink-0 place-items-center border border-dashed border-white/20 bg-white/[0.02] font-score text-fg-faint select-none',
          shape,
          className,
        )}
        style={{ ...box, fontSize: Math.max(8, size * 0.42) }}
      >
        {size >= 20 ? (placeholder === 'bye' ? '–' : '?') : null}
      </span>
    )
  }

  const name = typeof label === 'string' ? label : `Logo do ${team.name}`
  const a11y = label
    ? ({ role: 'img', 'aria-label': name } as const)
    : ({ 'aria-hidden': true } as const)
  const src = team.logoUrl && team.logoUrl !== failedSrc ? team.logoUrl : null
  const ringCls = ring && 'ring-2 ring-brand/40 ring-offset-0'

  if (src) {
    return (
      <span {...a11y} className={cn('relative inline-block shrink-0 overflow-hidden bg-surface-3', shape, ringCls, className)} style={box}>
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="size-full object-cover"
        />
        <span aria-hidden className={cn('pointer-events-none absolute inset-0 ring-1 ring-white/10 ring-inset', shape)} />
      </span>
    )
  }

  const color = teamColor(team.color, team.tag || team.name)
  const text = logoText(team.tag || team.name, size)
  const factor = FONT_FACTOR[Math.min(5, Math.max(1, text.length))] ?? 0.3
  return (
    <span
      {...a11y}
      className={cn(
        'relative inline-grid shrink-0 place-items-center overflow-hidden font-heading leading-none font-extrabold uppercase select-none',
        shape,
        ringCls,
        className,
      )}
      style={{
        ...box,
        background: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 55%, #000))`,
        boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.25)',
        color: readableTextOn(color),
        fontSize: Math.max(6, size * factor),
        fontStretch: '75%',
        letterSpacing: '-0.02em',
      }}
    >
      <span className="translate-y-[0.03em]">{text}</span>
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 ring-1 ring-white/10 ring-inset', shape)} />
    </span>
  )
}
