import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CrosshairWatermark } from './LogoGlyph'

export interface EmptyStateProps {
  icon: LucideIcon
  title: ReactNode
  description?: ReactNode
  /** Botões (CTA primário `md` e um secundário opcional). */
  actions?: ReactNode
  /**
   * `default`: bloco centralizado · `inline`: dentro de card (md: em linha) ·
   * `page`: página inteira (404, sem time) com a mira a 6% atrás.
   */
  variant?: 'default' | 'inline' | 'page'
  /** O estado convida a uma ação: ícone em âmbar com halo. */
  invite?: boolean
  /** Nível do título (padrão h2 em página, p nos demais). */
  titleAs?: 'h1' | 'h2' | 'h3' | 'p'
  className?: string
}

/** Estado vazio (DESIGN §5.16): sóbrio, sem ilustração. */
export function EmptyState({ icon: Icon, title, description, actions, variant = 'default', invite, titleAs, className }: EmptyStateProps) {
  const Title = titleAs ?? (variant === 'page' ? 'h2' : 'p')
  const inline = variant === 'inline'
  return (
    <div
      className={cn(
        'relative flex flex-col items-center text-center',
        inline ? 'px-4 py-8 md:flex-row md:gap-4 md:text-left' : 'px-6 py-12',
        variant === 'page' && 'isolate min-h-[min(60svh,32rem)] justify-center overflow-hidden',
        className,
      )}
    >
      {variant === 'page' && <CrosshairWatermark size={280} className="top-1/2 left-1/2 -z-10 -translate-x-1/2 -translate-y-1/2" />}
      <div className="relative grid shrink-0 place-items-center">
        {(invite || variant === 'page') && (
          <span
            aria-hidden
            className="absolute size-32 rounded-full bg-[radial-gradient(closest-side,rgb(255_178_26/0.12),transparent)]"
          />
        )}
        <span className="relative grid size-14 place-items-center rounded-2xl bg-white/5 ring-1 ring-line ring-inset">
          <Icon className={cn('size-6', invite ? 'text-brand' : 'text-fg-subtle')} strokeWidth={1.75} aria-hidden />
        </span>
      </div>
      <div className={cn('min-w-0', inline && 'md:flex-1')}>
        <Title className={cn('mt-4 text-base font-semibold text-fg', inline && 'md:mt-0')}>{title}</Title>
        {description && (
          <p className={cn('mx-auto mt-1 max-w-[36ch] text-sm text-fg-muted', inline && 'md:mx-0 md:max-w-prose')}>{description}</p>
        )}
      </div>
      {actions && (
        <div className={cn('mt-5 flex flex-wrap items-center justify-center gap-2', inline && 'md:mt-0 md:justify-end')}>{actions}</div>
      )}
    </div>
  )
}
