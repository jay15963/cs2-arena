import { Link } from 'react-router'
import { LogoGlyph } from '@/components/ui/LogoGlyph'
import { cn } from '@/lib/cn'

/** Lockup da marca: glifo + "CS2 ARENA" (sidebar, login, splash). `collapsed` mostra só o glifo. */
export function BrandMark({
  size = 32,
  collapsed,
  className,
  textClassName,
}: {
  size?: number
  collapsed?: boolean
  className?: string
  textClassName?: string
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      <LogoGlyph size={size} />
      <span
        className={cn(
          'truncate font-heading text-lg leading-none font-bold tracking-[0.02em] text-fg',
          collapsed && 'sr-only',
          textClassName,
        )}
      >
        CS2 <span className="text-brand">Arena</span>
      </span>
    </span>
  )
}

/** Marca como link para o Início. */
export function BrandLink({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      viewTransition
      aria-label="CS2 Arena, ir para o início"
      className={cn('inline-flex min-w-0 items-center rounded-xl outline-offset-4', className)}
    >
      <BrandMark collapsed={collapsed} />
    </Link>
  )
}

/** Ícone do app (squircle âmbar escuro) usado no card de instalação e no header. */
export function AppIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-grid shrink-0 place-items-center rounded-xl bg-bg ring-1 ring-white/10 ring-inset', className)}
      style={{ width: size, height: size }}
    >
      <LogoGlyph size={Math.round(size * 0.68)} />
    </span>
  )
}
