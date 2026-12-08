import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CountBadge } from './Badge'

const base =
  'relative inline-grid shrink-0 place-items-center rounded-xl transition-[background-color,color,transform] duration-150 ' +
  'active:scale-[0.94] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-40 ' +
  'aria-disabled:pointer-events-none aria-disabled:opacity-40'

const variants = {
  ghost: 'text-fg-muted hover:bg-white/5 hover:text-fg active:bg-white/8',
  solid: 'bg-white/6 text-fg ring-1 ring-inset ring-line hover:bg-white/10 active:bg-white/12',
  brand: 'bg-brand/14 text-brand-soft ring-1 ring-inset ring-brand/30 hover:bg-brand/20',
  danger: 'text-loss-fg hover:bg-loss/10 active:bg-loss/14',
} as const

const sizes = {
  /** 44px — padrão (alvo de toque). */
  md: 'size-11',
  /** 36px visual com área de toque estendida a 44px. */
  sm: 'size-9 after:absolute after:-inset-1',
} as const

export interface IconButtonStyle {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export function iconButtonClasses({ variant = 'ghost', size = 'md' }: IconButtonStyle = {}, className?: string) {
  return cn(base, sizes[size], variants[variant], className)
}

interface IconContentProps {
  icon?: LucideIcon
  size?: keyof typeof sizes
  loading?: boolean
  badge?: number
  badgeRing?: string
  children?: ReactNode
}

function IconContent({ icon: Icon, size = 'md', loading, badge, badgeRing, children }: IconContentProps) {
  const cls = size === 'sm' ? 'size-[18px]' : 'size-[22px]'
  return (
    <>
      {loading ? (
        <LoaderCircle className={cn(cls, 'animate-spin motion-reduce:animate-none')} aria-hidden />
      ) : Icon ? (
        <Icon className={cls} strokeWidth={1.75} aria-hidden />
      ) : (
        children
      )}
      {badge != null && badge > 0 && <CountBadge n={badge} className="absolute -right-0.5 -top-0.5" ring={badgeRing} />}
    </>
  )
}

export interface IconButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'aria-label'>, IconButtonStyle {
  /** Nome acessível obrigatório (pt-BR). */
  label: string
  icon?: LucideIcon
  loading?: boolean
  /** Contagem no canto (o número também deve estar no `label`). */
  badge?: number
  /** Cor do anel do badge (superfície de baixo). */
  badgeRing?: string
}

export function IconButton({
  label,
  icon,
  variant,
  size = 'md',
  loading,
  badge,
  badgeRing,
  className,
  children,
  type = 'button',
  disabled,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={iconButtonClasses({ variant, size }, className)}
      {...rest}
    >
      <IconContent icon={icon} size={size} loading={loading} badge={badge} badgeRing={badgeRing}>
        {children}
      </IconContent>
    </button>
  )
}

export interface IconLinkProps extends Omit<LinkProps, 'aria-label'>, IconButtonStyle {
  label: string
  icon?: LucideIcon
  badge?: number
  badgeRing?: string
}

export function IconLink({ label, icon, variant, size = 'md', badge, badgeRing, className, children, ...rest }: IconLinkProps) {
  return (
    <Link aria-label={label} className={iconButtonClasses({ variant, size }, className)} viewTransition {...rest}>
      <IconContent icon={icon} size={size} badge={badge} badgeRing={badgeRing}>
        {children}
      </IconContent>
    </Link>
  )
}
