import type { ComponentPropsWithRef, ElementType, ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'

/* DESIGN §5.2 — o card é montado em partes para as molduras (frame-*) não serem apagadas pela cascata. */
export const cardShape = 'relative rounded-2xl'
export const cardPad = {
  base: 'p-4 lg:p-5',
  framed: 'p-[15px] lg:p-[19px]', // frame-* tem 1px de borda transparente
  none: '',
} as const
export const cardFill = 'bg-surface-2 bg-linear-to-b from-white/[0.035] to-transparent to-40% shadow-card'

export const cardVariants = {
  base: cardFill,
  /** Sua próxima partida, pendência, campeão atual. */
  highlight: 'frame-brand shadow-glow',
  /** Partida acontecendo agora, final em andamento. */
  live: 'frame-live shadow-live',
  /** Campeão no Hall da Fama, 1º do ranking. */
  gold: 'frame-gold',
} as const
export type CardVariant = keyof typeof cardVariants | 'inner'

const interactiveCls =
  'spotlight transition-[translate,scale,box-shadow,background-color] duration-200 ease-out pointer-fine:hover:-translate-y-0.5 active:scale-[0.99] motion-reduce:translate-none motion-reduce:scale-none'

export function cardClasses(
  { variant = 'base', padding = 'auto', interactive = false }: { variant?: CardVariant; padding?: 'auto' | 'none'; interactive?: boolean },
  className?: string,
) {
  if (variant === 'inner') {
    return cn('relative rounded-xl bg-surface-3', padding === 'none' ? '' : 'p-3', className)
  }
  const framed = variant !== 'base'
  return cn(
    cardShape,
    padding === 'none' ? cardPad.none : framed ? cardPad.framed : cardPad.base,
    cardVariants[variant],
    'forced-colors:border forced-colors:border-[CanvasText]',
    interactive && interactiveCls,
    interactive && !framed && 'pointer-fine:hover:shadow-card-hover',
    className,
  )
}

type CardProps<T extends ElementType> = {
  as?: T
  variant?: CardVariant
  /** `none`: heróis com banner/listas que começam no topo (o padding vai nos blocos internos). */
  padding?: 'auto' | 'none'
  /** Card que é um link (use com stretched link: `CardLink` no título). */
  interactive?: boolean
  className?: string
  children?: ReactNode
} & Omit<ComponentPropsWithRef<T>, 'as' | 'className' | 'children'>

export function Card<T extends ElementType = 'div'>({ as, variant, padding, interactive, className, children, ...rest }: CardProps<T>) {
  const Comp: ElementType = as ?? 'div'
  return (
    <Comp className={cardClasses({ variant, padding, interactive }, className)} {...rest}>
      {children}
    </Comp>
  )
}

/** Cabeçalho de card: título (h3 ou overline) + ação "Ver tudo". */
export function CardHeader({
  title,
  overline = false,
  action,
  className,
  as: Heading = 'h3',
  id,
}: {
  title: ReactNode
  /** Usa o estilo overline (seções de dados). */
  overline?: boolean
  action?: ReactNode
  className?: string
  as?: 'h2' | 'h3' | 'h4' | 'p'
  id?: string
}) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <Heading id={id} className={overline ? 'text-overline text-fg-subtle uppercase' : 'text-h3 text-fg'}>
        {title}
      </Heading>
      {action}
    </div>
  )
}

/** Link "Ver tudo ›" com alvo estendido. */
export function SeeAllLink({ to, children = 'Ver tudo', className, label }: { to: string; children?: ReactNode; className?: string; label?: string }) {
  return (
    <Link
      to={to}
      viewTransition
      aria-label={label}
      className={cn(
        'relative inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-brand-soft hover:underline after:absolute after:-inset-2',
        className,
      )}
    >
      {children}
      <ChevronRight className="size-4" aria-hidden />
    </Link>
  )
}

/**
 * Stretched link (DESIGN §5.6): o card inteiro leva ao destino; botões internos usam `relative z-10`.
 * Coloque dentro de um Card `interactive`.
 */
export function CardLink({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode } & Omit<ComponentPropsWithRef<typeof Link>, 'to' | 'className' | 'children'>) {
  return (
    <Link
      to={to}
      viewTransition
      className={cn('outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:outline-brand focus-visible:after:outline-offset-2', className)}
      {...rest}
    >
      {children}
    </Link>
  )
}

/** Lista com divisórias que encosta nas bordas do card (`-mx`). */
export function CardList({ framed = false, className, children }: { framed?: boolean; className?: string; children: ReactNode }) {
  return (
    <ul className={cn('divide-y divide-line', framed ? '-mx-[15px] lg:-mx-[19px]' : '-mx-4 lg:-mx-5', className)}>{children}</ul>
  )
}

/** Linha de lista dentro do card (`px` que compensa o `-mx` da CardList). */
export function CardListItem({ className, children }: { className?: string; children: ReactNode }) {
  return <li className={cn('px-4 py-3 lg:px-5', className)}>{children}</li>
}
