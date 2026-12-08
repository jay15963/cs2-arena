import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ID, Team } from '@/domain/types'
import { MdChip } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { formatDateShort, plural } from '@/lib/format'
import { scrollBehavior } from '@/lib/hooks/useReducedMotion'
import { BracketMatchCard } from './BracketMatchCard'
import { fitRoundName } from './labels'
import { cardHeight, type PlacedSection, type TreeLayout } from './layout'
import { currentNodeFor, isTraveled, teamPath, type BracketModel, type BracketRound } from './model'
import { isDoneMatch } from './utils'

export interface ScrollRequest {
  nodeId: ID
  /** Muda a cada pedido (o mesmo nó pode ser pedido de novo). */
  token: number
}

export interface BracketTreeProps {
  model: BracketModel
  layout: TreeLayout
  teams: Record<ID, Team>
  now: number
  /** Nome acessível da região rolável. */
  label: string
  myTeamId?: ID | null
  /** Time cujo caminho acende (destaque ativo ou o seu time). */
  pathTeamId?: ID | null
  /** Esmaece as partidas fora do caminho (destaque ativo). */
  dimOthers?: boolean
  onHoverTeam?: (teamId: ID | null) => void
  onToggleTeam?: (teamId: ID) => void
  onToggleSection?: (key: 'upper' | 'lower') => void
  /** 0.5 · 0.75 · 1 (tela cheia). */
  zoom?: number
  /** Cabeçalhos de rodada grudados no topo do viewport (desligado com zoom). */
  stickyHeaders?: boolean
  scrollRequest?: ScrollRequest | null
  viewportRef?: RefObject<HTMLDivElement | null>
  /** Classes de tamanho do viewport (altura máxima). */
  viewportClassName?: string
  className?: string
}

/** Árvore de eliminação: cards absolutos + uma camada SVG de conectores (DESIGN §5.9). */
export function BracketTree({
  model,
  layout,
  teams,
  now,
  label,
  myTeamId,
  pathTeamId,
  dimOthers = false,
  onHoverTeam,
  onToggleTeam,
  onToggleSection,
  zoom = 1,
  stickyHeaders = true,
  scrollRequest,
  viewportRef,
  viewportClassName,
  className,
}: BracketTreeProps) {
  const uid = useId()
  const ownRef = useRef<HTMLDivElement>(null)
  const viewport = viewportRef ?? ownRef
  const g = layout.geometry
  const path = useMemo(() => teamPath(model, pathTeamId), [model, pathTeamId])
  const sticky = stickyHeaders && zoom === 1

  /* ───────── bordas roláveis (fades e botões ‹ ›) ───────── */
  const [edges, setEdges] = useState({ left: false, right: false })
  const updateEdges = useCallback(() => {
    const vp = viewport.current
    if (!vp) return
    const left = vp.scrollLeft > 4
    const right = vp.scrollLeft + vp.clientWidth < vp.scrollWidth - 4
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [viewport])

  useLayoutEffect(() => {
    updateEdges()
    const vp = viewport.current
    if (!vp || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => updateEdges())
    ro.observe(vp)
    return () => ro.disconnect()
  }, [updateEdges, viewport, layout.width, zoom])

  /* ───────── posição inicial: a rodada em andamento (ou a do seu time) à vista ───────── */
  const didInitialScroll = useRef(false)
  useLayoutEffect(() => {
    if (didInitialScroll.current) return
    const vp = viewport.current
    if (!vp) return
    didInitialScroll.current = true
    const mine = currentNodeFor(model, myTeamId)
    let targetX: number | null = mine ? (layout.placed.get(mine.id)?.x ?? null) : null
    if (targetX == null) {
      for (const p of layout.placed.values()) {
        if (!isDoneMatch(p.node.match) && (targetX == null || p.x < targetX)) targetX = p.x
      }
    }
    if (targetX == null) return
    const right = (targetX + g.W + g.PAD_X) * zoom
    if (right > vp.clientWidth) vp.scrollLeft = Math.max(0, (targetX - g.PAD_X) * zoom)
    updateEdges()
  }, [model, layout, myTeamId, viewport, g, zoom, updateEdges])

  /* ───────── "Meu time": rola até a partida pedida (só a cada novo pedido) ───────── */
  const latest = useRef({ layout, zoom })
  useLayoutEffect(() => {
    latest.current = { layout, zoom }
  })
  const requestToken = scrollRequest?.token
  const requestNode = scrollRequest?.nodeId
  useEffect(() => {
    if (requestToken == null || !requestNode) return
    const { layout: l, zoom: z } = latest.current
    const vp = viewport.current
    const p = l.placed.get(requestNode)
    if (!vp || !p) return
    const geo = l.geometry
    const left = p.x * z - (vp.clientWidth - geo.W * z) / 2
    const top = p.y * z - (vp.clientHeight - (geo.META + cardHeight(geo)) * z) / 2
    vp.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: scrollBehavior() })
  }, [requestToken, requestNode, viewport])

  /* ───────── arrastar para mover (mouse) ───────── */
  const drag = useRef<{ x: number; y: number; left: number; top: number; id: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const [grabbing, setGrabbing] = useState(false)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    if ((e.target as HTMLElement).closest('button, select, input, textarea')) return
    const vp = viewport.current
    if (!vp) return
    drag.current = { x: e.clientX, y: e.clientY, left: vp.scrollLeft, top: vp.scrollTop, id: e.pointerId, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    const vp = viewport.current
    if (!d || !vp) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return
      d.moved = true
      try {
        vp.setPointerCapture(d.id)
      } catch {
        /* ponteiro já liberado */
      }
      setGrabbing(true)
    }
    vp.scrollLeft = d.left - dx
    vp.scrollTop = d.top - dy
  }
  const endDrag = () => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    suppressClick.current = true
    setGrabbing(false)
    try {
      viewport.current?.releasePointerCapture(d.id)
    } catch {
      /* nada a liberar */
    }
    window.setTimeout(() => {
      suppressClick.current = false
    }, 0)
  }
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return
    e.preventDefault()
    e.stopPropagation()
    suppressClick.current = false
  }

  const jump = (dir: 1 | -1) => {
    const vp = viewport.current
    if (!vp) return
    const colW = layout.columnWidth * zoom
    const current = vp.scrollLeft / colW
    const target = dir > 0 ? Math.floor(current + 0.05) + 1 : Math.ceil(current - 0.05) - 1
    vp.scrollTo({ left: Math.max(0, target * colW), behavior: scrollBehavior() })
  }

  /* ───────── conectores: base → percorridos → caminho aceso (por cima) ───────── */
  const glowId = `${uid}-glow`.replace(/:/g, '')
  const connectors = useMemo(() => {
    const items = layout.connectors.map((c) => ({
      ...c,
      lit: path.edges.has(c.key),
      traveled: isTraveled(model, c.from),
    }))
    const rank = (c: { lit: boolean; traveled: boolean }) => (c.lit ? 2 : c.traveled ? 1 : 0)
    return items.sort((a, b) => rank(a) - rank(b))
  }, [layout.connectors, path, model])

  const pathActive = !!pathTeamId && path.nodes.size > 0

  const renderRound = (round: BracketRound) => {
    const headingId = `${uid}-${round.key}`.replace(/:/g, '')
    return (
      <section key={round.key} aria-labelledby={headingId}>
        <h4 id={headingId} className="sr-only">
          {round.name.long}, {plural(round.nodes.length, 'partida', 'partidas')}
        </h4>
        <ol>
          {round.nodes.map((node) => {
            const p = layout.placed.get(node.id)
            if (!p) return null
            const dimmed = dimOthers && pathActive && !path.nodes.has(node.id)
            return (
              <li key={node.id} className="absolute" style={{ left: p.x, top: p.y, width: g.W }}>
                {p.caption && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute bottom-full left-0 flex w-full items-center gap-1.5 pb-1 text-fg-muted',
                      g.compact ? 'text-2xs font-semibold' : 'text-overline uppercase',
                    )}
                  >
                    <span className="truncate">{g.compact ? p.round.name.short : p.caption}</span>
                    {!g.compact && <MdChip bestOf={node.match.bestOf} />}
                  </span>
                )}
                <BracketMatchCard
                  model={model}
                  node={node}
                  teams={teams}
                  variant={g.compact ? 'compact' : 'tree'}
                  now={now}
                  roundLabel={round.name.long}
                  myTeamId={myTeamId}
                  highlightTeamId={pathTeamId}
                  dimmed={dimmed}
                  dashed={p.dashed}
                  onHoverTeam={onHoverTeam}
                  onToggleTeam={onToggleTeam}
                />
                {p.note && !g.compact && <p className="mt-1.5 text-2xs leading-4 text-fg-subtle">{p.note}</p>}
              </li>
            )
          })}
        </ol>
      </section>
    )
  }

  const renderSection = (sec: PlacedSection, index: number) => {
    const bodyId = `${uid}-${sec.key}-body`.replace(/:/g, '')
    const matchCount = sec.rounds.reduce((s, r) => s + r.nodes.length, 0)
    return (
      <div key={sec.key} style={{ height: sec.height, marginTop: index > 0 ? g.SECTION_GAP : 0 }}>
        {sec.title && (
          <div className="flex items-center" style={{ height: g.TITLE, width: layout.width }}>
            <div className="sticky left-0 flex items-center gap-2 ps-2">
              <button
                type="button"
                aria-expanded={!sec.collapsed}
                aria-controls={sec.collapsed ? undefined : bodyId}
                onClick={() => onToggleSection?.(sec.key === 'lower' ? 'lower' : 'upper')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2 font-heading font-semibold tracking-[0.04em] text-fg',
                  'hover:bg-white/5 active:bg-white/8 focus-visible:outline-offset-[-2px]',
                  g.compact ? 'h-8 text-xs' : 'h-9 text-sm',
                )}
              >
                <ChevronDown
                  className={cn('size-4 transition-transform duration-200', sec.collapsed && '-rotate-90')}
                  strokeWidth={2}
                  aria-hidden
                />
                {sec.title}
              </button>
              <span className="text-2xs text-fg-subtle">{plural(matchCount, 'partida', 'partidas')}</span>
            </div>
          </div>
        )}
        {!sec.collapsed && (
          <>
            <div
              aria-hidden
              className={cn('z-(--z-sticky) bg-bg/90 backdrop-blur', sticky && 'sticky top-0')}
              style={{ height: g.HEADER, width: sec.headerWidth }}
            >
              <div className="relative h-full">
                {sec.labels.map((l) => (
                  <div
                    key={l.key}
                    className="absolute inset-y-0 flex min-w-0 items-center gap-1.5"
                    style={{ left: l.x, width: g.W }}
                  >
                    <span
                      className={cn(
                        'truncate text-fg-muted',
                        g.compact ? 'text-2xs font-semibold' : 'text-overline uppercase',
                      )}
                    >
                      {g.compact ? l.round.name.short : fitRoundName(l.round.name, model.double ? 16 : 18)}
                    </span>
                    {!g.compact && <MdChip bestOf={l.round.bestOf} />}
                    {!g.compact && l.round.startsAt && (
                      <span className="ms-auto shrink-0 text-2xs text-fg-subtle tabular-nums">
                        {formatDateShort(l.round.startsAt)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div id={bodyId}>{sec.rounds.map(renderRound)}</div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className={cn('relative', className)}>
      <div
        ref={viewport}
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={updateEdges}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        className={cn(
          'relative overflow-auto overscroll-contain rounded-2xl border border-line bg-surface-1 focus-visible:outline-offset-[-2px]',
          grabbing ? 'cursor-grabbing select-none' : 'pointer-fine:cursor-grab',
          viewportClassName,
        )}
      >
        <div className="relative" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <div
            className="relative origin-top-left"
            style={{
              width: layout.width,
              height: layout.height,
              transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            }}
          >
            <svg
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 overflow-visible"
              width={layout.width}
              height={layout.height}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <defs>
                <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="3" floodOpacity={0.5} style={{ floodColor: 'var(--color-brand)' }} />
                </filter>
              </defs>
              {connectors.map((c) => (
                <path
                  key={c.key}
                  d={c.d}
                  strokeWidth={g.STROKE}
                  filter={c.lit ? `url(#${glowId})` : undefined}
                  className={cn(
                    'transition-[stroke] duration-150',
                    c.lit ? 'stroke-brand/60' : c.traveled ? 'stroke-white/24' : 'stroke-white/12',
                  )}
                />
              ))}
            </svg>
            {layout.sections.map(renderSection)}
            {layout.floating.map(renderRound)}
          </div>
        </div>
      </div>

      {/* fades nas bordas (indicam rolagem) */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-px left-px w-6 rounded-l-2xl bg-linear-to-r from-surface-1 to-transparent transition-opacity duration-200',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-px right-px w-6 rounded-r-2xl bg-linear-to-l from-surface-1 to-transparent transition-opacity duration-200',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />

      {/* pular de rodada */}
      {edges.left && (
        <button
          type="button"
          aria-label="Rodada anterior"
          onClick={() => jump(-1)}
          className="absolute top-1/2 left-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface-4/90 text-fg shadow-raised backdrop-blur after:absolute after:-inset-1 hover:bg-surface-4 active:scale-95 motion-reduce:active:scale-100"
        >
          <ChevronLeft className="size-[18px]" strokeWidth={2} aria-hidden />
        </button>
      )}
      {edges.right && (
        <button
          type="button"
          aria-label="Próxima rodada"
          onClick={() => jump(1)}
          className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface-4/90 text-fg shadow-raised backdrop-blur after:absolute after:-inset-1 hover:bg-surface-4 active:scale-95 motion-reduce:active:scale-100"
        >
          <ChevronRight className="size-[18px]" strokeWidth={2} aria-hidden />
        </button>
      )}
    </div>
  )
}
