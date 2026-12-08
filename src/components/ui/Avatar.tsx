import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { avatarColors, hueFromString } from '@/lib/color'
import { initials } from '@/lib/format'

export interface AvatarProps {
  /** Texto de onde saem as iniciais (nick). */
  name: string
  /** Matiz 0–360 do avatar gerado (padrão: derivado do nome). */
  hue?: number
  src?: string | null
  /** px: 16 · 20 · 24 · 32 · 40 · 56 · 72 · 96 (DESIGN §5.5). */
  size?: number
  /** Texto alternativo; vazio = decorativo (o nome aparece ao lado). */
  alt?: string
  /** Anel de destaque (seu perfil ativo). */
  ring?: boolean
  className?: string
  children?: ReactNode
}

/** Avatar circular de jogador: imagem ou iniciais sobre `hsl(hue 45% 26%)` (≥ 5,9:1). */
export function Avatar({ name, hue, src, size = 40, alt = '', ring, className, children }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const colors = avatarColors(hue ?? hueFromString(name))
  const showImg = !!src && !failed
  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn(
        'relative inline-grid shrink-0 place-items-center rounded-full font-semibold select-none',
        ring && 'ring-2 ring-brand ring-offset-2 ring-offset-surface-1',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(8, size * 0.4), ...(showImg ? {} : colors) }}
    >
      {showImg ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full rounded-full bg-surface-3 object-cover"
        />
      ) : (
        <span className="leading-none">{initials(name)}</span>
      )}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-white/10 ring-inset" />
      {children}
    </span>
  )
}

/** Pilha de avatares (`-space-x-2`) com excedente "+N". */
export function AvatarStack({
  items,
  max = 5,
  size = 24,
  className,
  label,
}: {
  items: { key: string; node: ReactNode }[]
  max?: number
  size?: number
  className?: string
  /** Nome acessível do conjunto ("Elenco: kvn, brz, …"). */
  label?: string
}) {
  const shown = items.slice(0, max)
  const extra = items.length - shown.length
  return (
    <span role={label ? 'img' : undefined} aria-label={label} className={cn('flex -space-x-2', className)}>
      {shown.map((i) => (
        <span key={i.key} className="relative rounded-full ring-2 ring-surface-2">
          {i.node}
        </span>
      ))}
      {extra > 0 && (
        <span
          aria-hidden
          className="relative grid place-items-center rounded-full bg-surface-4 text-2xs font-semibold text-fg-muted ring-2 ring-surface-2"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </span>
  )
}
