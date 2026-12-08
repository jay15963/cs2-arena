import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/* DESIGN §5.1 — o peso da fonte fica no tamanho (sem duas classes do mesmo grupo). */
export const buttonBase =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap ' +
  'transition-[background-color,box-shadow,color,transform,opacity] duration-150 ease-standard active:scale-[0.97] ' +
  'disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none aria-disabled:pointer-events-none aria-disabled:opacity-40 ' +
  'aria-busy:cursor-progress motion-reduce:active:scale-100 forced-colors:border forced-colors:border-[ButtonText]'

export const buttonVariant = {
  primary: 'bg-brand text-brand-ink shadow-cta hover:bg-brand-hover active:bg-brand-press focus-visible:outline-fg',
  secondary: 'bg-white/6 text-fg ring-1 ring-inset ring-line-strong hover:bg-white/10 active:bg-white/12',
  ghost: 'text-fg-muted hover:bg-white/5 hover:text-fg active:bg-white/8',
  outline: 'text-brand-soft ring-1 ring-inset ring-brand/50 hover:bg-brand/10 active:bg-brand/14',
  success: 'bg-win text-win-ink hover:brightness-110 focus-visible:outline-fg',
  danger: 'bg-danger text-white hover:bg-danger-hover',
  'danger-outline': 'text-loss-fg ring-1 ring-inset ring-loss/50 hover:bg-loss/10 active:bg-loss/14',
  link: 'text-brand-soft underline-offset-4 hover:underline',
} as const
export type ButtonVariant = keyof typeof buttonVariant

export const buttonSize = {
  sm: 'h-9 px-3 text-[13px] font-semibold rounded-lg after:absolute after:-inset-1',
  md: 'h-11 px-4 text-sm font-semibold rounded-xl',
  lg: 'h-12 px-5 text-[15px] font-semibold rounded-xl',
  xl: 'h-14 px-6 rounded-2xl font-heading text-base font-bold tracking-[0.04em]',
} as const
export type ButtonSize = keyof typeof buttonSize

/** Brilho do CTA `xl` primário (só com ponteiro fino). */
const shine =
  'pointer-fine:before:absolute pointer-fine:before:inset-0 pointer-fine:before:rounded-[inherit] ' +
  'pointer-fine:before:bg-[linear-gradient(45deg,transparent_25%,rgb(255_255_255/0.45)_50%,transparent_75%)] ' +
  'pointer-fine:before:bg-[length:250%_250%] pointer-fine:before:bg-[position:200%_0] pointer-fine:before:bg-no-repeat ' +
  'pointer-fine:hover:before:bg-[position:-100%_0] pointer-fine:hover:before:transition-[background-position] ' +
  'pointer-fine:hover:before:duration-[1500ms] motion-reduce:before:hidden overflow-hidden'

export interface ButtonStyleProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Largura total. */
  block?: boolean
}

export function buttonClasses({ variant = 'secondary', size = 'md', block }: ButtonStyleProps = {}, className?: string) {
  return cn(
    buttonBase,
    variant === 'link' ? 'h-auto rounded-md px-0 text-sm font-semibold' : buttonSize[size],
    buttonVariant[variant],
    variant === 'primary' && size === 'xl' && shine,
    block && 'w-full',
    className,
  )
}

interface ContentProps {
  icon?: LucideIcon
  iconRight?: LucideIcon
  loading?: boolean
  size?: ButtonSize
  children?: ReactNode
}

function ButtonContent({ icon: Icon, iconRight: IconRight, loading, size = 'md', children }: ContentProps) {
  const iconCls = size === 'xl' ? 'size-5' : size === 'sm' ? 'size-4' : 'size-[18px]'
  return (
    <>
      {loading ? (
        <LoaderCircle className={cn(iconCls, 'shrink-0 animate-spin motion-reduce:animate-none')} aria-hidden />
      ) : Icon ? (
        <Icon className={cn(iconCls, 'shrink-0')} strokeWidth={size === 'xl' ? 2.25 : 2} aria-hidden />
      ) : null}
      {children != null && <span className={cn('relative min-w-0 truncate', loading && 'opacity-80')}>{children}</span>}
      {IconRight && !loading && <IconRight className={cn(iconCls, 'shrink-0')} aria-hidden />}
    </>
  )
}

export interface ButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'children'>, ButtonStyleProps {
  icon?: LucideIcon
  iconRight?: LucideIcon
  /** Mostra spinner, marca `aria-busy` e desabilita (a largura não muda). */
  loading?: boolean
  children?: ReactNode
}

export function Button({
  variant = 'secondary',
  size = 'md',
  block,
  icon,
  iconRight,
  loading,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, block }, className)}
      {...rest}
    >
      <ButtonContent icon={icon} iconRight={iconRight} loading={loading} size={size}>
        {children}
      </ButtonContent>
    </button>
  )
}

export interface ButtonLinkProps extends Omit<LinkProps, 'children'>, ButtonStyleProps {
  icon?: LucideIcon
  iconRight?: LucideIcon
  children?: ReactNode
}

/** Link interno com visual de botão (hash routing via `<Link>`). */
export function ButtonLink({ variant = 'secondary', size = 'md', block, icon, iconRight, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, block }, className)} viewTransition {...rest}>
      <ButtonContent icon={icon} iconRight={iconRight} size={size}>
        {children}
      </ButtonContent>
    </Link>
  )
}

export interface ButtonAnchorProps extends Omit<ComponentPropsWithRef<'a'>, 'children'>, ButtonStyleProps {
  icon?: LucideIcon
  iconRight?: LucideIcon
  children?: ReactNode
}

/** Link externo (GamersClub etc.) com visual de botão: abre em nova aba. */
export function ButtonAnchor({ variant = 'secondary', size = 'md', block, icon, iconRight, className, children, ...rest }: ButtonAnchorProps) {
  return (
    <a target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant, size, block }, className)} {...rest}>
      <ButtonContent icon={icon} iconRight={iconRight} size={size}>
        {children}
      </ButtonContent>
    </a>
  )
}

/** Grupo de botões: no mobile empilha (primário por último, perto do polegar); md+ alinha à direita. */
export function ButtonGroup({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('grid gap-2 md:flex md:flex-wrap md:items-center md:justify-end', className)}>{children}</div>
}
