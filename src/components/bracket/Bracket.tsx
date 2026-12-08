import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Crosshair, Maximize2, Network, Rows3, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ID, Match, Stage, Team } from '@/domain/types'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/cn'
import { useIsMdUp, useMediaQuery, usePointerFine } from '@/lib/hooks/useMediaQuery'
import { useNow } from '@/lib/hooks/useNow'
import { BracketRounds } from './BracketRounds'
import { BracketTree, type ScrollRequest } from './BracketTree'
import { GEOMETRY_COMPACT, GEOMETRY_REGULAR, GEOMETRY_WIDE, layoutTree, type CollapsedSections } from './layout'
import { buildBracketModel, currentNodeFor } from './model'

export interface BracketProps {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  /** Seu time: caminho aceso por padrão, ponto nas rodadas em que joga e o filtro "Meu time". */
  highlightTeamId?: ID | null
  /** "Agora" (ms ou Date) para derivar "Ao vivo". Padrão: relógio único do app. */
  now?: number | Date
  /** No celular, chips e trilho sangram até a borda (a página tem `px-gutter`). */
  bleed?: boolean
  className?: string
}

type MobileView = 'rounds' | 'tree'
type ZoomKey = '50' | '75' | '100' | 'fit'

const ZOOM_STEPS = [0.5, 0.75, 1] as const
const ZOOM_VALUE: Record<Exclude<ZoomKey, 'fit'>, number> = { '50': 0.5, '75': 0.75, '100': 1 }

/**
 * Chave de eliminação simples ou dupla (DESIGN §5.9).
 * - md+: árvore completa com conectores, rolagem nos dois eixos, arrastar para mover e tela cheia com zoom.
 * - celular: "Rodadas" (chips + swipe com snap) ou "Chave" (visão geral compacta de 88px).
 * Passar o mouse (ou tocar no logo) num time acende o caminho dele; Esc ou um toque fora limpa.
 */
export function Bracket({ stage, matches, teams, highlightTeamId, now, bleed = true, className }: BracketProps) {
  const uid = useId().replace(/:/g, '')
  const isMd = useIsMdUp()
  const isWide = useMediaQuery('(min-width: 120rem)')
  const fine = usePointerFine()
  const clock = useNow(30_000)
  const nowMs = now == null ? clock : typeof now === 'number' ? now : now.getTime()

  const model = useMemo(() => buildBracketModel(stage, matches), [stage, matches])
  const myTeamId = highlightTeamId && model.teamIds.includes(highlightTeamId) ? highlightTeamId : null

  const [hoverTeam, setHoverTeam] = useState<ID | null>(null)
  const [pinnedTeam, setPinnedTeam] = useState<ID | null>(null)
  const [collapsed, setCollapsed] = useState<CollapsedSections>({})
  const [mobileView, setMobileView] = useState<MobileView>('rounds')
  const [fullscreen, setFullscreen] = useState(false)
  const [zoomKey, setZoomKey] = useState<ZoomKey>('100')
  const [fitZoom, setFitZoom] = useState(1)
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(null)

  const activeTeam = hoverTeam ?? pinnedTeam
  const pathTeamId = activeTeam ?? myTeamId
  const dimOthers = !!activeTeam

  const geometry = isWide ? GEOMETRY_WIDE : GEOMETRY_REGULAR
  const layout = useMemo(() => layoutTree(model, geometry, collapsed), [model, geometry, collapsed])
  const compactLayout = useMemo(() => layoutTree(model, GEOMETRY_COMPACT, collapsed), [model, collapsed])
  const zoom = zoomKey === 'fit' ? fitZoom : ZOOM_VALUE[zoomKey]

  const rootRef = useRef<HTMLDivElement>(null)
  const afterRef = useRef<HTMLSpanElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  /* ───────── destaque: Esc e toque fora limpam ───────── */
  useEffect(() => {
    if (!pinnedTeam) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedTeam(null)
    }
    const onDown = (e: globalThis.PointerEvent) => {
      const target = e.target as Node | null
      if (target && rootRef.current?.contains(target)) return
      if (target && dialogRef.current?.contains(target)) return
      setPinnedTeam(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [pinnedTeam])

  /** Toque numa área vazia da chave (fora de times e controles) limpa o destaque fixo. */
  const onRootPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!pinnedTeam) return
    const el = e.target as HTMLElement
    if (el.closest('[data-team-line], [data-team-logo], button, select, a, input')) return
    setPinnedTeam(null)
  }

  const toggleTeam = (teamId: ID) => setPinnedTeam((cur) => (cur === teamId ? null : teamId))

  const focusTeam = (teamId: ID | null) => {
    setPinnedTeam(teamId)
    if (!teamId) return
    const node = currentNodeFor(model, teamId)
    if (node) setScrollRequest({ nodeId: node.id, token: Date.now() })
  }

  const myPinned = !!myTeamId && pinnedTeam === myTeamId

  /* ───────── tela cheia ───────── */
  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (fullscreen && !d.open) d.showModal()
    if (!fullscreen && d.open) d.close()
  }, [fullscreen])

  const computeFit = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth - 24 : layout.width
    return Math.max(0.3, Math.min(1, w / layout.width))
  }

  const setZoom = (key: ZoomKey) => {
    if (key === 'fit') setFitZoom(computeFit())
    setZoomKey(key)
  }

  const stepZoom = (dir: 1 | -1) => {
    const current = zoom
    const next =
      dir > 0 ? ZOOM_STEPS.find((z) => z > current + 0.001) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.001)
    if (next != null) setZoomKey(next === 0.5 ? '50' : next === 0.75 ? '75' : '100')
  }

  const onDialogKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    const t = e.target as HTMLElement
    if (t.closest('input, select, textarea')) return
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      stepZoom(1)
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault()
      stepZoom(-1)
    } else if (e.key === '0') {
      e.preventDefault()
      setZoomKey('100')
    }
  }

  const openFullscreen = () => {
    if (!isMd) setZoom('fit')
    setFullscreen(true)
  }

  const teamOptions = useMemo(
    () =>
      model.teamIds
        .map((id) => teams[id])
        .filter((t): t is Team => !!t)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [model.teamIds, teams],
  )

  if (model.nodes.size === 0) {
    return (
      <div className={cn('rounded-2xl bg-surface-2 px-4 py-10 text-center shadow-card', className)}>
        <Network className="mx-auto size-6 text-fg-subtle" strokeWidth={1.75} aria-hidden />
        <p className="mt-3 text-base font-semibold">A chave ainda não foi gerada</p>
        <p className="mx-auto mt-1 max-w-[36ch] text-sm text-fg-muted">
          As partidas aparecem aqui assim que a organização gerar este estágio.
        </p>
      </div>
    )
  }

  const regionLabel = `Chave: ${stage.name}`
  const hint = fine
    ? 'Passe o mouse sobre um time para ver o caminho dele.'
    : 'Toque no logo de um time para ver o caminho dele.'

  const myTeamToggle = myTeamId ? (
    <button
      type="button"
      aria-pressed={myPinned}
      onClick={() => focusTeam(myPinned ? null : myTeamId)}
      className={cn(
        'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-inset',
        'transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1',
        'forced-colors:aria-pressed:outline forced-colors:aria-pressed:outline-2',
        myPinned
          ? 'bg-brand/14 text-brand-soft ring-brand/40'
          : 'bg-surface-2 text-fg-muted ring-line hover:text-fg active:bg-surface-3',
      )}
    >
      <Crosshair className="size-4" strokeWidth={myPinned ? 2.25 : 1.75} aria-hidden />
      Meu time
    </button>
  ) : null

  const skipLink = (
    <button
      type="button"
      onClick={() => afterRef.current?.focus()}
      className="sr-only focus:not-sr-only focus:mb-2 focus:inline-flex focus:h-9 focus:items-center focus:rounded-lg focus:bg-surface-3 focus:px-3 focus:text-sm focus:font-semibold"
    >
      Pular chave
    </button>
  )

  return (
    <div ref={rootRef} data-bracket-root onPointerDown={onRootPointerDown} className={cn('min-w-0', className)}>
      {isMd ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {myTeamToggle}
            <label className="relative inline-flex items-center">
              <span className="sr-only">Destacar o caminho de um time</span>
              <select
                value={pinnedTeam ?? ''}
                onChange={(e) => focusTeam(e.target.value || null)}
                className="h-9 max-w-56 appearance-none truncate rounded-full bg-surface-2 ps-3.5 pe-8 text-[13px] font-semibold text-fg-muted ring-1 ring-line ring-inset hover:text-fg focus-visible:outline-offset-2"
              >
                <option value="">Destacar time…</option>
                {teamOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.tag})
                  </option>
                ))}
              </select>
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="pointer-events-none absolute right-3 size-3.5 text-fg-subtle"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </label>
            {pinnedTeam && (
              <button
                type="button"
                onClick={() => setPinnedTeam(null)}
                className="relative inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-fg-muted hover:bg-white/5 hover:text-fg after:absolute after:-inset-y-1 after:inset-x-0"
              >
                <X className="size-3.5" strokeWidth={2} aria-hidden />
                Limpar destaque
              </button>
            )}
            <p className="hidden text-xs text-fg-subtle lg:block">{hint}</p>
            <button
              type="button"
              onClick={openFullscreen}
              className="relative ms-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-fg-muted ring-1 ring-line ring-inset hover:bg-white/5 hover:text-fg active:bg-white/8 after:absolute after:-inset-1"
            >
              <Maximize2 className="size-4" strokeWidth={1.75} aria-hidden />
              Tela cheia
            </button>
          </div>
          {skipLink}
          <BracketTree
            model={model}
            layout={layout}
            teams={teams}
            now={nowMs}
            label={regionLabel}
            myTeamId={myTeamId}
            pathTeamId={pathTeamId}
            dimOthers={dimOthers}
            onHoverTeam={setHoverTeam}
            onToggleTeam={toggleTeam}
            onToggleSection={(key) => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
            scrollRequest={fullscreen ? null : scrollRequest}
            viewportClassName="max-h-[calc(100svh-var(--header-total)-7rem)]"
          />
        </>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2">
            <SegmentedControl
              label="Visualização da chave"
              block
              className="min-w-0 flex-1"
              value={mobileView}
              onChange={setMobileView}
              options={[
                { value: 'rounds', label: 'Rodadas', icon: Rows3 },
                { value: 'tree', label: 'Chave', icon: Network },
              ]}
            />
            <IconButton label="Abrir a chave em tela cheia" icon={Maximize2} variant="solid" onClick={openFullscreen} />
          </div>
          {(myTeamToggle || mobileView === 'tree') && (
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              {myTeamToggle}
              <p className="min-w-0 flex-1 text-xs text-fg-subtle">{hint}</p>
            </div>
          )}
          {skipLink}
          {mobileView === 'rounds' ? (
            <BracketRounds
              model={model}
              teams={teams}
              now={nowMs}
              myTeamId={myTeamId}
              pathTeamId={pathTeamId}
              dimOthers={dimOthers}
              onToggleTeam={toggleTeam}
              bleed={bleed}
            />
          ) : (
            <BracketTree
              model={model}
              layout={compactLayout}
              teams={teams}
              now={nowMs}
              label={regionLabel}
              myTeamId={myTeamId}
              pathTeamId={pathTeamId}
              dimOthers={dimOthers}
              onToggleTeam={toggleTeam}
              onToggleSection={(key) => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
              scrollRequest={fullscreen ? null : scrollRequest}
              viewportClassName="max-h-[70svh]"
            />
          )}
        </>
      )}
      <span ref={afterRef} tabIndex={-1} className="sr-only">
        Fim da chave
      </span>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${uid}-fs-title`}
        onClose={() => setFullscreen(false)}
        onKeyDown={onDialogKeyDown}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-bg p-0 text-fg backdrop:bg-scrim"
      >
        {fullscreen && (
          <div className="flex h-full flex-col">
            <header className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-1 px-gutter pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2">
              <h2 id={`${uid}-fs-title`} className="min-w-0 flex-1 truncate font-heading text-base font-bold">
                {stage.name}
              </h2>
              <div role="group" aria-label="Zoom" className="flex items-center gap-1">
                <IconButton
                  label="Diminuir zoom"
                  icon={ZoomOut}
                  size="sm"
                  disabled={zoom <= ZOOM_STEPS[0] + 0.001}
                  onClick={() => stepZoom(-1)}
                />
                <output aria-live="polite" className="w-12 text-center text-[13px] font-semibold tabular-nums text-fg-muted sm:hidden">
                  {Math.round(zoom * 100)}%
                </output>
                <div className="hidden sm:block">
                  <SegmentedControl
                    label="Nível de zoom"
                    value={zoomKey}
                    onChange={setZoom}
                    options={[
                      { value: '50', label: '50%' },
                      { value: '75', label: '75%' },
                      { value: '100', label: '100%' },
                      { value: 'fit', label: 'Ajustar' },
                    ]}
                  />
                </div>
                <IconButton
                  label="Aumentar zoom"
                  icon={ZoomIn}
                  size="sm"
                  disabled={zoom >= 1 - 0.001}
                  onClick={() => stepZoom(1)}
                />
              </div>
              <IconButton label="Fechar tela cheia" icon={X} onClick={() => setFullscreen(false)} />
            </header>
            <div className="min-h-0 flex-1 p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] md:p-3">
              <BracketTree
                model={model}
                layout={layout}
                teams={teams}
                now={nowMs}
                label={`${regionLabel} (tela cheia)`}
                myTeamId={myTeamId}
                pathTeamId={pathTeamId}
                dimOthers={dimOthers}
                onHoverTeam={fine ? setHoverTeam : undefined}
                onToggleTeam={toggleTeam}
                onToggleSection={(key) => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
                zoom={zoom}
                scrollRequest={scrollRequest}
                className="h-full"
                viewportClassName="h-full"
              />
            </div>
            <p className="sr-only">Atalhos: mais e menos mudam o zoom, zero volta para 100%, Esc fecha.</p>
          </div>
        )}
      </dialog>
    </div>
  )
}
