import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ID, Team } from '@/domain/types'
import { MdChip } from '@/components/ui/Badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/cn'
import { formatWeekdayDate, plural } from '@/lib/format'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import { BracketMatchCard } from './BracketMatchCard'
import { isResetConfirmed, resetNote } from './labels'
import { currentNodeFor, teamPath, type BracketModel, type BracketNode, type BracketRound } from './model'
import { isDoneMatch, teamInMatch } from './utils'

export type BracketZoneTab = 'upper' | 'lower' | 'final'

export interface BracketRoundsProps {
  model: BracketModel
  teams: Record<ID, Team>
  now: number
  myTeamId?: ID | null
  /** Time cujo caminho está destacado. */
  pathTeamId?: ID | null
  /** Esmaece partidas fora do caminho. */
  dimOthers?: boolean
  onToggleTeam?: (teamId: ID) => void
  /** Trilhos sangram até a borda da tela (anula o `px-gutter` da página). */
  bleed?: boolean
  className?: string
}

const ZONE_OPTIONS: { value: BracketZoneTab; label: string }[] = [
  { value: 'upper', label: 'Superior' },
  { value: 'lower', label: 'Inferior' },
  { value: 'final', label: 'Final' },
]

function roundsForZone(model: BracketModel, zone: BracketZoneTab): BracketRound[] {
  if (!model.double) return [...model.upper, ...(model.third ? [model.third] : [])]
  if (zone === 'upper') return model.upper
  if (zone === 'lower') return model.lower
  return [...model.finals, ...(model.third ? [model.third] : [])]
}

function zoneOfNode(node: BracketNode): BracketZoneTab {
  if (node.zone === 'lower') return 'lower'
  if (node.zone === 'grand_final' || node.zone === 'third_place') return 'final'
  return 'upper'
}

/** Rodada inicial: a do seu time ou, sem ela, a primeira com partida não decidida. */
function initialIndex(model: BracketModel, rounds: BracketRound[], myTeamId: ID | null | undefined): number {
  const mine = currentNodeFor(model, myTeamId)
  if (mine) {
    const i = rounds.findIndex((r) => r.nodes.some((n) => n.id === mine.id))
    if (i >= 0) return i
  }
  const open = rounds.findIndex((r) => r.nodes.some((n) => !isDoneMatch(n.match)))
  if (open >= 0) return open
  return Math.max(0, rounds.length - 1)
}

function initialZone(model: BracketModel, myTeamId: ID | null | undefined): BracketZoneTab {
  if (!model.double) return 'upper'
  const mine = currentNodeFor(model, myTeamId)
  if (mine) return zoneOfNode(mine)
  const firstOpen = model.rounds.find((r) => r.nodes.some((n) => !isDoneMatch(n.match)))
  if (!firstOpen) return 'final'
  return firstOpen.zone === 'lower' ? 'lower' : firstOpen.zone === 'upper' ? 'upper' : 'final'
}

/** "→ Semifinal · partida F" e, na dupla eliminação, para onde vai o perdedor. */
function Destination({ model, node }: { model: BracketModel; node: BracketNode }) {
  const parts: ReactNode[] = []
  const winnerTo = model.winnerTarget.get(node.id)
  const loserTo = model.loserTarget.get(node.id)
  const lastStage = model.stage.config.advancePerGroup <= 0

  if (node.zone === 'grand_final' && !node.reset) {
    parts.push(
      <span key="w">
        {lastStage ? 'Vale o título' : 'Define quem avança'}
        {winnerTo?.reset ? ' · reset se o time da chave inferior vencer' : ''}
      </span>,
    )
  } else if (node.zone === 'grand_final' && node.reset) {
    parts.push(<span key="w">{lastStage ? 'Decide o título' : 'Decide quem avança'}</span>)
  } else if (node.zone === 'third_place') {
    parts.push(<span key="w">Vale o 3º lugar</span>)
  } else if (winnerTo) {
    const r = model.roundOf.get(winnerTo.id)
    parts.push(
      <span key="w">
        <span aria-hidden>→ </span>
        <span className="sr-only">Vencedor vai para </span>
        {r?.name.long ?? 'Próxima rodada'} · partida {winnerTo.code}
      </span>,
    )
  } else if (!model.double) {
    parts.push(<span key="w">{lastStage ? 'Vale o título' : 'Vencedor avança de estágio'}</span>)
  }
  if (loserTo) {
    const r = model.roundOf.get(loserTo.id)
    parts.push(
      <span key="l">
        Perdedor <span aria-hidden>→</span>
        <span className="sr-only">vai para</span> {r?.name.short ?? 'chave inferior'} · {loserTo.code}
      </span>,
    )
  }
  if (parts.length === 0) return null
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {parts}
    </span>
  )
}

/** Visualização por rodada no celular (DESIGN §5.9 "Mobile"): chips + trilho com snap, sem conectores. */
export function BracketRounds({
  model,
  teams,
  now,
  myTeamId,
  pathTeamId,
  dimOthers = false,
  onToggleTeam,
  bleed = true,
  className,
}: BracketRoundsProps) {
  const uid = useId().replace(/:/g, '')
  const reduced = useReducedMotion()
  const [zone, setZone] = useState<BracketZoneTab>(() => initialZone(model, myTeamId))
  const rounds = useMemo(() => roundsForZone(model, zone), [model, zone])
  const [active, setActive] = useState(() => initialIndex(model, roundsForZone(model, initialZone(model, myTeamId)), myTeamId))
  const activeIndex = Math.min(active, Math.max(0, rounds.length - 1))
  const railRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const programmaticUntil = useRef(0)
  const path = useMemo(() => teamPath(model, pathTeamId), [model, pathTeamId])
  const pathActive = !!pathTeamId && path.nodes.size > 0

  const scrollRailTo = (index: number, smooth: boolean) => {
    const rail = railRef.current
    const col = rail?.querySelector<HTMLElement>(`[data-round-index="${index}"]`)
    if (!rail || !col) return
    const pad = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0
    programmaticUntil.current = Date.now() + (smooth && !reduced ? 600 : 80)
    rail.scrollTo({ left: Math.max(0, col.offsetLeft - pad), behavior: smooth && !reduced ? 'smooth' : 'auto' })
  }

  // posição inicial e troca de zona: encaixa a coluna ativa sem animação (só quando a zona muda)
  const activeRef = useRef(activeIndex)
  activeRef.current = activeIndex
  useLayoutEffect(() => {
    const rail = railRef.current
    const col = rail?.querySelector<HTMLElement>(`[data-round-index="${activeRef.current}"]`)
    if (!rail || !col) return
    const pad = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0
    programmaticUntil.current = Date.now() + 80
    rail.scrollLeft = Math.max(0, col.offsetLeft - pad)
  }, [zone])

  // o chip ativo fica visível no trilho de chips
  useEffect(() => {
    const row = chipsRef.current
    const chip = row?.querySelector<HTMLElement>(`[data-chip-index="${activeIndex}"]`)
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return
    row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 2 + chip.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [activeIndex, reduced])

  // sincroniza o chip com a coluna visível
  useEffect(() => {
    const rail = railRef.current
    if (!rail || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < programmaticUntil.current) return
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const i = Number((entry.target as HTMLElement).dataset.roundIndex)
            if (!Number.isNaN(i)) setActive(i)
          }
        }
      },
      { root: rail, threshold: [0.6] },
    )
    rail.querySelectorAll('[data-round-index]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [rounds])

  const selectRound = (i: number) => {
    setActive(i)
    scrollRailTo(i, true)
  }

  const onChipsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null
    if (e.key === 'ArrowRight') next = Math.min(rounds.length - 1, activeIndex + 1)
    else if (e.key === 'ArrowLeft') next = Math.max(0, activeIndex - 1)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = rounds.length - 1
    if (next == null) return
    e.preventDefault()
    selectRound(next)
    chipsRef.current?.querySelector<HTMLButtonElement>(`[data-chip-index="${next}"]`)?.focus()
  }

  const changeZone = (z: BracketZoneTab) => {
    const nextRounds = roundsForZone(model, z)
    setActive(initialIndex(model, nextRounds, myTeamId))
    setZone(z)
  }

  const zoneHasMine = (z: BracketZoneTab) =>
    !!myTeamId && roundsForZone(model, z).some((r) => r.nodes.some((n) => teamInMatch(n.match, myTeamId)))

  return (
    <div className={cn('space-y-3', className)}>
      {model.double && (
        <SegmentedControl
          label="Parte da chave"
          block
          value={zone}
          onChange={changeZone}
          options={ZONE_OPTIONS.map((o) => ({
            value: o.value,
            label: (
              <>
                {o.label}
                {zoneHasMine(o.value) && (
                  <>
                    <span aria-hidden className="size-1.5 rounded-full bg-brand" />
                    <span className="sr-only">(seu time joga)</span>
                  </>
                )}
              </>
            ),
          }))}
        />
      )}

      {rounds.length === 0 ? (
        <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-sm text-fg-muted shadow-card">
          As partidas desta parte da chave aparecem quando forem geradas.
        </p>
      ) : (
        <>
          <div
            ref={chipsRef}
            role="radiogroup"
            aria-label="Rodadas"
            onKeyDown={onChipsKeyDown}
            className={cn(
              'relative flex gap-2 overflow-x-auto overscroll-x-contain py-1 scrollbar-none',
              bleed && 'bleed-x px-gutter scroll-px-gutter',
            )}
          >
            {rounds.map((r, i) => {
              const selected = i === activeIndex
              const hasMine = !!myTeamId && r.nodes.some((n) => teamInMatch(n.match, myTeamId))
              return (
                <button
                  key={r.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-controls={`${uid}-col-${i}`}
                  tabIndex={selected ? 0 : -1}
                  data-chip-index={i}
                  onClick={() => selectRound(i)}
                  className={cn(
                    'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap',
                    'transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:outline-offset-0',
                    'forced-colors:aria-checked:outline forced-colors:aria-checked:outline-2',
                    selected ? 'bg-brand text-brand-ink' : 'bg-white/6 text-fg-muted hover:text-fg active:bg-white/10',
                  )}
                >
                  {r.name.short}
                  {hasMine && (
                    <>
                      <span aria-hidden className={cn('size-1.5 rounded-full', selected ? 'bg-brand-ink' : 'bg-brand')} />
                      <span className="sr-only">(seu time joga)</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>

          <div
            ref={railRef}
            className={cn(
              'relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scrollbar-none',
              bleed && 'bleed-x px-gutter scroll-px-gutter',
            )}
          >
            {rounds.map((r, i) => {
              const headingId = `${uid}-h-${i}`
              return (
                <section
                  key={r.key}
                  id={`${uid}-col-${i}`}
                  data-round-index={i}
                  aria-labelledby={headingId}
                  className="w-[calc(100%-2.5rem)] shrink-0 snap-start space-y-3 last:w-full"
                >
                  <header className="flex min-h-6 items-center gap-2">
                    <h3 id={headingId} className="truncate text-overline text-fg-muted uppercase">
                      {r.name.long}
                      <span className="sr-only">, {plural(r.nodes.length, 'partida', 'partidas')}</span>
                    </h3>
                    <MdChip bestOf={r.bestOf} />
                    {r.startsAt && (
                      <span className="ms-auto shrink-0 text-2xs text-fg-subtle tabular-nums">{formatWeekdayDate(r.startsAt)}</span>
                    )}
                  </header>
                  <ol className="space-y-3">
                    {r.nodes.map((node) => (
                      <li key={node.id}>
                        <BracketMatchCard
                          model={model}
                          node={node}
                          teams={teams}
                          variant="list"
                          now={now}
                          roundLabel={r.name.long}
                          myTeamId={myTeamId}
                          highlightTeamId={pathTeamId}
                          dimmed={dimOthers && pathActive && !path.nodes.has(node.id)}
                          dashed={node.reset && !isResetConfirmed(node.match)}
                          onToggleTeam={onToggleTeam}
                          footer={<Destination model={model} node={node} />}
                        />
                        {node.reset && (
                          <p className="mt-1.5 text-2xs leading-4 text-fg-subtle">{resetNote(node.match)}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
