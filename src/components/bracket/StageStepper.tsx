import { useLayoutEffect, useMemo, useRef } from 'react'
import { Check, Trophy } from 'lucide-react'
import type { ID, Match, Stage, Team, Tournament } from '@/domain/types'
import { cn } from '@/lib/cn'
import { formatDateAccessible, formatDateShort, formatMonthShort, toDate } from '@/lib/format'
import { bestOfLabel, stageFormatShortLabel } from '@/lib/labels'
import { stageAdvanceText } from './labels'

export type StepState = 'done' | 'current' | 'upcoming'

export interface StageStep {
  key: string
  /** Estágio correspondente (nulo para Inscrições e Campeão). */
  stageId: ID | null
  title: string
  /** "Suíço · MD1 · 8 avançam" */
  detail: string | null
  /** Data de referência (ISO). */
  date: string | null
  /** Prefixo da data: "até" (inscrições), nada para os demais. */
  datePrefix?: string
  state: StepState
  /** Estado em andamento de verdade (para o rótulo "AGORA" em vez de "A SEGUIR"). */
  live: boolean
}

export interface StageStepperProps {
  stages: Stage[]
  /** Campeonato: estado das inscrições, datas e campeão. */
  tournament?: Pick<Tournament, 'status' | 'registrationClosesAt' | 'startsAt' | 'endsAt' | 'championTeamId'>
  /** Partidas, para datar estágios sem `startsAt` e a final. */
  matches?: Match[]
  teams?: Record<ID, Team>
  /** Estágio em exibição (com `onSelect`, os estágios viram botões). */
  selectedStageId?: ID | null
  onSelect?: (stageId: ID) => void
  orientation?: 'horizontal' | 'vertical'
  label?: string
  className?: string
}

function firstDate(matches: Match[], stageId: ID): string | null {
  let best: number | null = null
  let iso: string | null = null
  for (const m of matches) {
    if (m.stageId !== stageId || !m.scheduledAt) continue
    const t = toDate(m.scheduledAt).getTime()
    if (best == null || t < best) {
      best = t
      iso = m.scheduledAt
    }
  }
  return iso
}

function lastDate(matches: Match[], stageId: ID): string | null {
  let best: number | null = null
  let iso: string | null = null
  for (const m of matches) {
    if (m.stageId !== stageId || !m.scheduledAt) continue
    const t = toDate(m.scheduledAt).getTime()
    if (best == null || t > best) {
      best = t
      iso = m.scheduledAt
    }
  }
  return iso
}

/** Etapas do ciclo do campeonato: Inscrições → estágios em ordem → Campeão. */
export function buildStageSteps(
  stages: Stage[],
  tournament?: StageStepperProps['tournament'],
  matches: Match[] = [],
  teams: Record<ID, Team> = {},
): StageStep[] {
  const ordered = [...stages].sort((a, b) => a.order - b.order)
  const anyStarted = ordered.some((s) => s.status !== 'pending')
  const tStatus = tournament?.status
  const regDone = anyStarted || tStatus === 'registration_closed' || tStatus === 'ongoing' || tStatus === 'finished'
  const regLive = tStatus === 'registration'
  const last = ordered[ordered.length - 1]
  const champion = tournament?.championTeamId ? teams[tournament.championTeamId] : undefined
  const finished = tStatus === 'finished' || !!tournament?.championTeamId || (!!last && last.status === 'finished')

  const steps: StageStep[] = [
    {
      key: 'registration',
      stageId: null,
      title: 'Inscrições',
      detail: regDone ? 'Encerradas' : regLive ? 'Abertas' : tStatus === 'draft' ? 'Em preparação' : null,
      date: tournament?.registrationClosesAt ?? null,
      datePrefix: 'até',
      state: regDone ? 'done' : 'upcoming',
      live: regLive,
    },
    ...ordered.map<StageStep>((s) => ({
      key: s.id,
      stageId: s.id,
      title: s.name,
      detail: `${stageFormatShortLabel[s.format]} · ${bestOfLabel(s.config.bestOf)} · ${stageAdvanceText(s)}`,
      date: s.startsAt ?? firstDate(matches, s.id),
      state: s.status === 'finished' ? 'done' : 'upcoming',
      live: s.status === 'ongoing',
    })),
    {
      key: 'champion',
      stageId: null,
      title: 'Campeão',
      detail: champion ? champion.name : finished ? 'Definido' : null,
      date: tournament?.endsAt ?? (last ? lastDate(matches, last.id) : null),
      state: finished ? 'done' : 'upcoming',
      live: false,
    },
  ]

  // etapa atual: a primeira não concluída (campeonato cancelado não tem etapa atual)
  if (tStatus !== 'cancelled') {
    const step = steps.find((s) => s.state !== 'done')
    if (step) step.state = 'current'
  }
  return steps
}

/**
 * Ciclo do campeonato (DESIGN §5.11): Inscrições → estágios → Campeão. Horizontal com snap e a etapa atual
 * centralizada; vertical (coluna de detalhes) com bloco de data. Com `onSelect`, cada estágio vira um botão.
 */
export function StageStepper({
  stages,
  tournament,
  matches,
  teams,
  selectedStageId,
  onSelect,
  orientation = 'horizontal',
  label = 'Etapas do campeonato',
  className,
}: StageStepperProps) {
  const steps = useMemo(() => buildStageSteps(stages, tournament, matches, teams), [stages, tournament, matches, teams])
  const listRef = useRef<HTMLOListElement>(null)

  // a etapa atual rola até o centro ao montar (sem animação)
  useLayoutEffect(() => {
    if (orientation !== 'horizontal') return
    const list = listRef.current
    const el = list?.querySelector<HTMLElement>('[data-step-current]')
    if (!list || !el) return
    list.scrollLeft = Math.max(0, el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2)
  }, [orientation])

  if (orientation === 'vertical') {
    return (
      <ol aria-label={label} className={cn('relative grid gap-1', className)}>
        {steps.map((s, i) => {
          const d = s.date ? toDate(s.date) : null
          const isCurrent = s.state === 'current'
          return (
            <li
              key={s.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative grid grid-cols-[3rem_minmax(0,1fr)] gap-3"
            >
              <div className="flex flex-col items-center py-2 text-center">
                {d ? (
                  <>
                    <span className={cn('text-2xs font-semibold uppercase', s.state === 'upcoming' ? 'text-fg-subtle' : 'text-brand')}>
                      {formatMonthShort(d)}
                    </span>
                    <span className={cn('font-score text-2xl leading-none', s.state === 'upcoming' ? 'text-fg-muted' : 'text-fg')}>
                      {d.getDate()}
                    </span>
                  </>
                ) : (
                  <span className="text-2xs text-fg-faint">–</span>
                )}
              </div>
              <div
                className={cn(
                  'relative border-s py-2 ps-4',
                  s.state === 'done' ? 'border-brand/60' : 'border-line',
                  i === steps.length - 1 && 'pb-0',
                )}
              >
                <StepDot state={s.state} className="absolute top-3 -left-[calc(0.5rem+1px)]" />
                <StepBody step={s} selected={!!s.stageId && s.stageId === selectedStageId} onSelect={onSelect} />
              </div>
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <ol
      ref={listRef}
      aria-label={label}
      className={cn('relative flex snap-x overflow-x-auto overscroll-x-contain scroll-px-gutter scrollbar-none', className)}
    >
      {steps.map((s, i) => {
        const next = steps[i + 1]
        const reached = !!next && (next.state === 'done' || next.state === 'current')
        const isCurrent = s.state === 'current'
        return (
          <li
            key={s.key}
            data-step-current={isCurrent || undefined}
            aria-current={isCurrent ? 'step' : undefined}
            className="flex min-w-[8.5rem] flex-1 snap-start flex-col gap-2"
          >
            <div className="flex h-5 items-center">
              <StepDot state={s.state} />
              {next && (
                <span aria-hidden className={cn('mx-1.5 h-0.5 flex-1 rounded-full', reached ? 'bg-brand' : 'bg-white/10')} />
              )}
            </div>
            <div className="pe-3">
              <StepBody step={s} selected={!!s.stageId && s.stageId === selectedStageId} onSelect={onSelect} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function StepDot({ state, className }: { state: StepState; className?: string }) {
  if (state === 'done') {
    return (
      <span className={cn('grid size-4 shrink-0 place-items-center rounded-full bg-brand', className)}>
        <Check className="size-2.5 text-brand-ink" strokeWidth={3.5} aria-hidden />
      </span>
    )
  }
  if (state === 'current') {
    return (
      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full bg-bg ring-2 ring-brand', className)}>
        <span className="size-2 rounded-full bg-brand" />
      </span>
    )
  }
  return (
    <span className={cn('grid size-4 shrink-0 place-items-center', className)}>
      <span className="size-3 rounded-full bg-bg ring-1 ring-white/20" />
    </span>
  )
}

function StepBody({ step: s, selected, onSelect }: { step: StageStep; selected: boolean; onSelect?: (stageId: ID) => void }) {
  const isCurrent = s.state === 'current'
  const stateText = s.state === 'done' ? 'concluída' : isCurrent ? (s.live ? 'em andamento' : 'a seguir') : 'futura'
  const content = (
    <>
      {isCurrent && <span className="block text-overline text-brand uppercase">{s.live ? 'Agora' : 'A seguir'}</span>}
      <span
        className={cn(
          'block truncate text-sm',
          isCurrent ? 'font-semibold text-fg' : s.state === 'done' ? 'font-medium text-fg-muted' : 'font-medium text-fg-subtle',
        )}
      >
        {s.key === 'champion' && s.state === 'done' && <Trophy className="me-1 inline size-3.5 text-gold" strokeWidth={2} aria-hidden />}
        {s.title}
      </span>
      {s.detail && <span className="block truncate text-2xs text-fg-subtle">{s.detail}</span>}
      {s.date && (
        <span className="block text-2xs text-fg-subtle tabular-nums">
          <span aria-hidden>
            {s.datePrefix ? `${s.datePrefix} ` : ''}
            {formatDateShort(s.date)}
          </span>
          <span className="sr-only">
            {s.datePrefix ? `${s.datePrefix} ` : ''}
            {formatDateAccessible(s.date)}
          </span>
        </span>
      )}
      <span className="sr-only">, etapa {stateText}</span>
    </>
  )
  const interactive = !!s.stageId && !!onSelect
  const box = cn(
    'block w-full rounded-xl text-start',
    isCurrent ? 'bg-brand/8 px-3 py-2' : interactive ? 'px-2 py-1' : 'py-0.5',
  )

  if (s.stageId && onSelect) {
    const id = s.stageId
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(id)}
        className={cn(
          box,
          'relative transition-colors duration-150 after:absolute after:-inset-1 hover:bg-white/4',
          selected && 'ring-1 ring-brand/40 ring-inset',
        )}
      >
        {content}
      </button>
    )
  }
  return <div className={box}>{content}</div>
}
