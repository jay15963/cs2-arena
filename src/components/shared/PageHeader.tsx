import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight, ShieldCheck } from 'lucide-react'
import { StatusPill } from '@/components/ui/StatusPill'
import { usePageMeta, type PageMeta } from '@/components/layout/pageMeta'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'

export interface PageHeaderProps extends Omit<PageMeta, 'title' | 'subtitle' | 'hero'> {
  title: string
  /** Descrição abaixo do `<h1>` no md+ (e subtítulo do header mobile quando for texto). */
  description?: ReactNode
  /** Subtítulo do header mobile, se diferente da descrição. */
  subtitle?: string
  /** Ações à direita (no máximo um primário). */
  actions?: ReactNode
  /** Chip "Admin" (toda página do painel admin). */
  admin?: boolean
  className?: string
}

/**
 * Cabeçalho de página sem herói (DESIGN §5.25). No md+ mostra o `<h1>` com a barra de acento e as ações; no
 * mobile o título vai para o header do app (registrado via `usePageMeta`), então este bloco some e as ações
 * descem para uma linha própria.
 */
export function PageHeader({ title, description, subtitle, actions, admin, className, back, avatar, breadcrumb }: PageHeaderProps) {
  usePageMeta({
    title,
    subtitle: subtitle ?? (typeof description === 'string' ? description : undefined),
    back,
    avatar,
    breadcrumb,
  })
  return (
    <>
      <header
        className={cn('relative isolate hidden flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-6 md:flex', className)}
      >
        <div aria-hidden className="pointer-events-none absolute -inset-x-(--gutter) -top-8 -z-10 h-56 bg-ambient" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="page-title" tabIndex={-1} className="accent-bar font-heading text-h1 outline-none">
              {title}
            </h1>
            {admin && <StatusPill label="Admin" tone="admin" icon={ShieldCheck} />}
          </div>
          {description && <div className="mt-1 max-w-prose text-sm text-fg-muted">{description}</div>}
        </div>
        {actions && <div className="flex shrink-0 basis-full flex-wrap gap-2 lg:basis-auto">{actions}</div>}
      </header>
      {actions && <div className="mb-4 flex flex-wrap gap-2 md:hidden">{actions}</div>}
    </>
  )
}

/** Título de bloco (Suas partidas, Agenda, Top 5…) com "Ver tudo ›" opcional. */
export function SectionHeader({
  title,
  id,
  count,
  to,
  linkLabel = 'Ver tudo',
  action,
  as: Heading = 'h2',
  className,
}: {
  title: ReactNode
  /** Para `aria-labelledby` da seção. */
  id?: string
  count?: number
  to?: string
  linkLabel?: string
  /** Ação própria à direita (substitui o link). */
  action?: ReactNode
  as?: 'h2' | 'h3'
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <Heading id={id} className="accent-bar min-w-0 truncate font-heading text-lg font-bold tracking-[0.02em] md:text-xl">
        {title}
        {count != null && count > 0 && <span className="ms-2 font-score text-base text-fg-subtle">{formatNumber(count)}</span>}
      </Heading>
      {action ??
        (to && (
          <Link
            to={to}
            viewTransition
            className="relative inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-brand-soft after:absolute after:-inset-x-2 after:-inset-y-3 hover:text-brand"
          >
            {linkLabel}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ))}
    </div>
  )
}
