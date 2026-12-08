import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { useMediaQuery, MQ } from '@/lib/hooks/useMediaQuery'
import { Button } from './Button'

export interface DataColumn<T> {
  id: string
  header: ReactNode
  /** Texto completo de cabeçalhos abreviados (`<abbr title>`): "Vitórias" para "V". */
  headerTitle?: string
  cell: (row: T, index: number) => ReactNode
  align?: 'left' | 'right' | 'center'
  /** 1: sempre · 2: some abaixo de @2xl (672px) · 3: some abaixo de @4xl (896px). */
  priority?: 1 | 2 | 3
  /** Papel na versão em cards (< md). */
  mobile?: 'primary' | 'trailing' | 'secondary' | 'hidden'
  /** Habilita ordenação. */
  sortValue?: (row: T) => string | number
  /** Célula vira `<th scope="row">` (nome do time). */
  rowHeader?: boolean
  /** Classes extras da coluna (largura etc.). */
  className?: string
}

export interface DataTableProps<T> {
  rows: T[]
  columns: DataColumn<T>[]
  getRowKey: (row: T) => string
  /** Legenda (sr-only) da tabela. */
  caption: string
  /** Linha clicável: o link vai no nome (stretched link). */
  rowHref?: (row: T) => string | undefined
  /** Ordenação inicial. */
  initialSort?: { id: string; dir: 'asc' | 'desc' }
  /** Linhas por página (desktop) / por "Carregar mais" (mobile). 0 = sem paginação. */
  pageSize?: number
  /** O que mostrar sem linhas. */
  empty?: ReactNode
  /** Destaque de linha (ex.: seu time). */
  rowClassName?: (row: T) => string | undefined
  /** `thead` sticky abaixo do header (padrão: true). */
  stickyHeader?: boolean
  /** Card mobile customizado (substitui primary/trailing/secondary). */
  renderMobileRow?: (row: T, index: number) => ReactNode
  /** Legenda das abreviações no mobile ("J jogos · V vitórias…"). */
  legend?: ReactNode
  className?: string
}

const alignCls = { left: 'text-left', right: 'text-right', center: 'text-center' } as const
const priorityCls = { 1: '', 2: 'hidden @2xl:table-cell', 3: 'hidden @4xl:table-cell' } as const

/**
 * Tabela que vira cards (DESIGN §5.8). md+: `<table>` real, sem overflow (o thead gruda), colunas p2/p3 somem por
 * container query. < md: lista de cards com primary · trailing · secondary. Uma forma só no DOM (useMediaQuery).
 */
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  caption,
  rowHref,
  initialSort,
  pageSize = 20,
  empty,
  rowClassName,
  stickyHeader = true,
  renderMobileRow,
  legend,
  className,
}: DataTableProps<T>) {
  const isTable = useMediaQuery(MQ.md)
  const [sort, setSort] = useState(initialSort ?? null)
  const [page, setPage] = useState(0)
  const [shownMobile, setShownMobile] = useState(pageSize || Infinity)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.id === sort.id)
    if (!col?.sortValue) return rows
    const get = col.sortValue
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va).localeCompare(String(vb), 'pt-BR', { numeric: true }) * dir
    })
  }, [rows, columns, sort])

  if (rows.length === 0 && empty) return <>{empty}</>

  const paged = pageSize > 0
  const pages = paged ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1
  const current = Math.min(page, pages - 1)

  const toggleSort = (id: string) => {
    setPage(0)
    setSort((s) => (s?.id === id ? { id, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { id, dir: 'desc' }))
  }

  /* ───── Mobile: cards ───── */
  if (!isTable) {
    const visible = sorted.slice(0, shownMobile)
    const primary = columns.find((c) => c.mobile === 'primary') ?? columns[0]
    const trailing = columns.filter((c) => c.mobile === 'trailing')
    const secondary = columns.filter((c) => c.mobile === 'secondary')
    return (
      <div className={className}>
        <ul aria-label={caption} className="space-y-2">
          {visible.map((row, i) => {
            const href = rowHref?.(row)
            return (
              <li key={getRowKey(row)} className={cn('relative', rowClassName?.(row))}>
                {renderMobileRow ? (
                  renderMobileRow(row, i)
                ) : (
                  <div className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2.5 shadow-card active:bg-surface-3 forced-colors:border">
                    <div className="min-w-0 flex-1">
                      <div className="min-w-0">
                        {href && primary ? (
                          <Link to={href} viewTransition className="block min-w-0 outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-brand">
                            {primary.cell(row, i)}
                          </Link>
                        ) : (
                          primary?.cell(row, i)
                        )}
                      </div>
                      {secondary.length > 0 && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
                          {secondary.map((c, ci) => (
                            <span key={c.id} className="inline-flex items-center gap-1.5">
                              {ci > 0 && <span aria-hidden>·</span>}
                              {c.cell(row, i)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {trailing.map((c) => (
                      <div key={c.id} className="relative z-[2] shrink-0 text-right">
                        {c.cell(row, i)}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {legend && <p className="mt-3 text-xs text-fg-subtle">{legend}</p>}
        {paged && sorted.length > visible.length && (
          <div className="mt-4 grid gap-2 text-center">
            <Button variant="secondary" block onClick={() => setShownMobile((n) => n + pageSize)}>
              Carregar mais
            </Button>
            <p className="text-xs text-fg-subtle">
              Mostrando {formatNumber(visible.length)} de {formatNumber(sorted.length)}
            </p>
          </div>
        )}
      </div>
    )
  }

  /* ───── md+: tabela ───── */
  const visible = paged ? sorted.slice(current * pageSize, current * pageSize + pageSize) : sorted
  return (
    <div className={cn('@container rounded-2xl bg-surface-2 shadow-card forced-colors:border', className)}>
      <table className="w-full border-separate border-spacing-0 text-sm [&_thead_th:first-child]:rounded-tl-2xl [&_thead_th:last-child]:rounded-tr-2xl">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.id === c.id
              const ariaSort = active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : c.sortValue ? 'none' : undefined
              const headerContent = c.headerTitle ? (
                <abbr title={c.headerTitle} className="no-underline">
                  {c.header}
                </abbr>
              ) : (
                c.header
              )
              const SortIcon = active ? (sort?.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
              return (
                <th
                  key={c.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    'h-10 border-b border-line bg-surface-3/95 px-3 text-overline font-semibold whitespace-nowrap text-fg-subtle uppercase backdrop-blur',
                    stickyHeader && 'sticky top-(--sticky-top) z-(--z-sticky)',
                    alignCls[c.align ?? 'left'],
                    priorityCls[c.priority ?? 1],
                    c.className,
                  )}
                >
                  {c.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(c.id)}
                      className={cn(
                        // área de toque de 44px sem mudar o layout do cabeçalho
                        'relative inline-flex items-center gap-1 rounded-md uppercase after:absolute after:-inset-x-2 after:-inset-y-3 hover:text-fg focus-visible:outline-offset-1',
                        active && 'text-fg',
                        c.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      {headerContent}
                      <SortIcon className="size-3.5" aria-hidden />
                    </button>
                  ) : (
                    headerContent
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, i) => {
            const href = rowHref?.(row)
            return (
              <tr key={getRowKey(row)} className={cn('group/row relative hover:bg-white/[0.03]', rowClassName?.(row))}>
                {columns.map((c) => {
                  const Cell = c.rowHeader ? 'th' : 'td'
                  const content = c.cell(row, current * pageSize + i)
                  return (
                    <Cell
                      key={c.id}
                      scope={c.rowHeader ? 'row' : undefined}
                      className={cn(
                        'h-14 border-b border-line px-3 font-normal group-last/row:border-0',
                        alignCls[c.align ?? 'left'],
                        priorityCls[c.priority ?? 1],
                        c.align === 'right' && 'tabular-nums',
                        c.className,
                      )}
                    >
                      {href && (c.rowHeader || c.mobile === 'primary') ? (
                        <Link to={href} viewTransition className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand">
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </Cell>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      {paged && pages > 1 && (
        <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3 py-2.5">
          <p className="text-xs text-fg-subtle">
            Mostrando {formatNumber(current * pageSize + 1)}–{formatNumber(Math.min(sorted.length, (current + 1) * pageSize))} de{' '}
            {formatNumber(sorted.length)}
          </p>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" icon={ChevronLeft} disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Página anterior" />
            {Array.from({ length: pages }, (_, p) => p)
              .filter((p) => p === 0 || p === pages - 1 || Math.abs(p - current) <= 1)
              .map((p, idx, arr) => (
                <span key={p} className="flex items-center">
                  {idx > 0 && p - (arr[idx - 1] ?? 0) > 1 && <span className="px-1 text-fg-subtle">…</span>}
                  <Button
                    size="sm"
                    variant={p === current ? 'secondary' : 'ghost'}
                    aria-current={p === current ? 'page' : undefined}
                    aria-label={`Página ${p + 1}`}
                    onClick={() => setPage(p)}
                    className="min-w-9 tabular-nums"
                  >
                    {p + 1}
                  </Button>
                </span>
              ))}
            <Button size="sm" variant="ghost" icon={ChevronRight} disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Próxima página" />
          </div>
        </nav>
      )}
    </div>
  )
}
