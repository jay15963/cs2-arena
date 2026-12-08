import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Tag } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/lib/cn'
import { strongestTone, toneBg, type Tone } from '@/lib/tones'
import {
  addDays,
  addMonths,
  dayKey,
  formatDateAccessible,
  formatDayHeading,
  formatMonthShort,
  formatMonthYear,
  formatTime,
  formatWeekdayShort,
  isSameDay,
  isSameMonth,
  plural,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toDate,
} from '@/lib/format'
import { MQ } from '@/lib/hooks/useMediaQuery'
import { useNow } from '@/lib/hooks/useNow'

/** Evento do calendário (DESIGN §5.19): partidas, janelas de check-in, prazos de inscrição, inícios e finais. */
export interface CalendarEvent {
  id: string
  at: string | number | Date
  title: string
  /** "20:00 · MD3 · vs Kraven Esports" (a hora é acrescentada se faltar). */
  meta?: string
  /** Tom da etiqueta e da barra lateral do card. */
  tone: Tone
  /** Etiqueta principal ("Partida", "Check-in", "Inscrições", "Início", "Final"). */
  kind: string
  /** Etiquetas extras ("Check-in 19:30"). */
  tags?: { label: string; tone: Tone }[]
  to?: string
}

type View = 'week' | 'month'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const WEEKDAYS_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

function groupByDay(events: CalendarEvent[]) {
  const map = new Map<string, CalendarEvent[]>()
  for (const e of [...events].sort((a, b) => toDate(a.at).getTime() - toDate(b.at).getTime())) {
    const k = dayKey(e.at)
    const list = map.get(k)
    if (list) list.push(e)
    else map.set(k, [e])
  }
  return map
}

function dayLabel(d: Date, count: number) {
  const base = formatDateAccessible(d).replace(/ de \d{4}$/, '')
  return count ? `${base}, ${plural(count, 'evento', 'eventos')}` : base
}

/**
 * Calendário com faixa semanal (padrão no celular), grade mensal (md+) e agenda (DESIGN §5.19).
 * Teclado: setas movem o dia (roving tabindex), Home/End vão ao início/fim da semana, PageUp/PageDown trocam o mês.
 */
export function Calendar({
  events,
  defaultView,
  label = 'Agenda',
  emptyTitle = 'Nada marcado',
  emptyDescription = 'Quando você tiver partidas ou prazos, eles aparecem aqui.',
  className,
}: {
  events: CalendarEvent[]
  defaultView?: View
  /** Nome acessível do calendário. */
  label?: string
  emptyTitle?: string
  emptyDescription?: string
  className?: string
}) {
  const now = useNow(60_000)
  const today = startOfDay(now)
  const [view, setView] = useState<View>(
    () => defaultView ?? (typeof window !== 'undefined' && window.matchMedia(MQ.md).matches ? 'month' : 'week'),
  )
  const [selected, setSelected] = useState<Date>(() => startOfDay(Date.now()))
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const dayRefs = useRef(new Map<string, HTMLButtonElement>())
  const byDay = useMemo(() => groupByDay(events), [events])

  const weekStart = startOfWeek(selected)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const monthStart = startOfMonth(selected)
  const gridStart = startOfWeek(monthStart)
  const monthWeeks = Math.ceil((addDays(addMonths(monthStart, 1), -1).getDate() + monthStart.getDay()) / 7)
  const monthDays = Array.from({ length: monthWeeks * 7 }, (_, i) => addDays(gridStart, i))

  useEffect(() => {
    if (!focusKey) return
    dayRefs.current.get(focusKey)?.focus()
    setFocusKey(null)
  }, [focusKey])

  const select = (d: Date, focus = false) => {
    const day = startOfDay(d)
    setSelected(day)
    if (focus) setFocusKey(dayKey(day))
  }

  const shift = (dir: 1 | -1) => select(view === 'week' ? addDays(selected, 7 * dir) : addMonths(selected, dir))

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(selected, -1),
      ArrowRight: () => addDays(selected, 1),
      ArrowUp: () => addDays(selected, -7),
      ArrowDown: () => addDays(selected, 7),
      Home: () => startOfWeek(selected),
      End: () => addDays(startOfWeek(selected), 6),
      PageUp: () => addMonths(selected, -1),
      PageDown: () => addMonths(selected, 1),
    }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    select(move(), true)
  }

  // swipe horizontal na faixa semanal troca de semana
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: PointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) shift(dx < 0 ? 1 : -1)
  }

  const eventsOf = (d: Date) => byDay.get(dayKey(d)) ?? []
  const toneOf = (list: CalendarEvent[]) => strongestTone(list.map((e) => e.tone))

  const agendaDays = view === 'week' ? weekDays : [selected]
  const agenda = agendaDays.map((d) => ({ day: d, items: eventsOf(d) })).filter((g) => g.items.length)
  const periodLabel = view === 'week' ? `semana de ${formatDayHeading(weekStart, now).toLowerCase()}` : formatDayHeading(selected, now).toLowerCase()

  const dayButton = (d: Date, variant: 'strip' | 'cell') => {
    const list = eventsOf(d)
    const k = dayKey(d)
    const isToday = isSameDay(d, today)
    const isSelected = isSameDay(d, selected)
    const outside = variant === 'cell' && !isSameMonth(d, selected)
    const common = {
      ref: (el: HTMLButtonElement | null) => {
        if (el) dayRefs.current.set(k, el)
        else dayRefs.current.delete(k)
      },
      type: 'button' as const,
      tabIndex: isSelected ? 0 : -1,
      'aria-pressed': isSelected,
      'aria-current': isToday ? ('date' as const) : undefined,
      'aria-label': dayLabel(d, outside ? 0 : list.length),
      onClick: () => select(d),
      onKeyDown,
    }
    if (variant === 'strip') {
      const t = toneOf(list)
      return (
        <button
          key={k}
          {...common}
          className={cn(
            // sem tailwind-merge: fundos exclusivos (nunca bg-surface-2 + bg-brand juntos)
            'relative flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors',
            isSelected
              ? 'bg-brand text-brand-ink shadow-[0_0_0_1px_var(--color-brand),0_6px_20px_-6px_var(--color-brand)] active:bg-brand-press'
              : isToday
                ? 'bg-brand/15 text-brand ring-1 ring-brand/60 ring-inset active:bg-brand/25'
                : 'bg-surface-2 active:bg-surface-3',
          )}
        >
          <span className={cn('text-2xs font-semibold uppercase', isSelected ? 'text-brand-ink/70' : isToday ? 'text-brand' : 'text-fg-subtle')}>
            {formatWeekdayShort(d)}
          </span>
          <span className="font-score text-lg">{d.getDate()}</span>
          {list.length > 0 && (
            <span aria-hidden className={cn('absolute bottom-1.5 size-1 rounded-full', isSelected ? 'bg-brand-ink' : t ? toneBg[t] : 'bg-fg-subtle')} />
          )}
        </button>
      )
    }
    const tones = [...new Set(list.map((e) => e.tone))].slice(0, 3)
    return (
      <button
        key={k}
        {...common}
        disabled={outside}
        className={cn(
          // min-w-0: sem ele, o min-h-11 passa pela proporção para a largura mínima (44px) e as 7 colunas
          // estouram a tela em ≤ 372px; com ele a célula fica com a largura da coluna e 44px de altura
          'flex aspect-square min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[13px] tabular-nums transition-colors',
          'md:aspect-auto md:min-h-28 md:items-stretch md:justify-start md:gap-1 md:p-2 md:text-left 2xl:min-h-32',
          // fundos exclusivos (sem tailwind-merge)
          isSelected
            ? 'bg-brand text-brand-ink md:hover:bg-brand-hover'
            : isToday
              ? 'bg-brand/15 font-bold text-brand ring-1 ring-brand/60 ring-inset md:hover:bg-brand/25'
              : outside
                ? 'text-fg-faint'
                : 'active:bg-surface-3 md:bg-surface-2 md:hover:bg-surface-3',
        )}
      >
        <span className="text-[13px] md:text-xs md:font-semibold">{d.getDate()}</span>
        {!outside && tones.length > 0 && (
          <span aria-hidden className="flex gap-0.5 md:hidden">
            {tones.map((t) => (
              <span key={t} className={cn('size-1.5 rounded-full', isSelected ? 'bg-brand-ink' : toneBg[t])} />
            ))}
          </span>
        )}
        {!outside && list.length > 0 && (
          <span aria-hidden className="hidden min-w-0 flex-col gap-1 md:flex">
            {list.slice(0, 3).map((e) => (
              <Tag key={e.id} tone={e.tone} size="sm" className="w-full justify-start">
                {e.kind}
              </Tag>
            ))}
            {list.length > 3 && <span className={cn('text-2xs', isSelected ? 'text-brand-ink/80' : 'text-fg-subtle')}>+{list.length - 3}</span>}
          </span>
        )}
      </button>
    )
  }

  return (
    <div className={cn('@container', className)}>
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div role="group" aria-label={label} className="min-w-0">
          {/* Cabeçalho: 2 linhas no celular, 1 linha no md+ */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <h3 aria-live="polite" className="min-w-0 flex-1 truncate font-heading text-base font-bold md:flex-none">
              {formatMonthYear(view === 'week' ? weekStart : selected)}
            </h3>
            <div className="flex items-center gap-1 md:order-3">
              <Button size="sm" variant="secondary" onClick={() => select(today, true)}>
                Hoje
              </Button>
              <IconButton label={view === 'week' ? 'Semana anterior' : 'Mês anterior'} icon={ChevronLeft} onClick={() => shift(-1)} />
              <IconButton label={view === 'week' ? 'Próxima semana' : 'Próximo mês'} icon={ChevronRight} onClick={() => shift(1)} />
            </div>
            <SegmentedControl
              label="Visualização"
              value={view}
              onChange={setView}
              block
              className="basis-full md:order-2 md:ms-auto md:w-48 md:basis-auto"
              options={[
                { value: 'week', label: 'Semana' },
                { value: 'month', label: 'Mês' },
              ]}
            />
          </div>

          {view === 'week' ? (
            <div className="mt-3 grid grid-cols-7 gap-1 xs:gap-1.5" onPointerDown={onPointerDown} onPointerUp={onPointerUp} style={{ touchAction: 'pan-y' }}>
              {weekDays.map((d) => dayButton(d, 'strip'))}
            </div>
          ) : (
            <div className="mt-3">
              <div aria-hidden className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEKDAYS.map((w, i) => (
                  <abbr key={w} title={WEEKDAYS_LONG[i]} className="grid h-8 place-items-center text-2xs font-semibold text-fg-subtle uppercase no-underline">
                    {w}
                  </abbr>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">{monthDays.map((d) => dayButton(d, 'cell'))}</div>
            </div>
          )}
        </div>

        <section aria-label={`Eventos: ${periodLabel}`} className="min-w-0">
          {agenda.length === 0 ? (
            <EmptyState variant="inline" icon={CalendarDays} title={emptyTitle} description={emptyDescription} />
          ) : (
            <div className="grid gap-4">
              {agenda.map((g) => (
                <div key={dayKey(g.day)}>
                  {view === 'week' && (
                    <h4 className="sticky top-(--sticky-top) z-(--z-sticky) -mx-1 bg-bg/90 px-1 py-2 text-overline text-fg-subtle uppercase backdrop-blur">
                      {formatDayHeading(g.day, now)}
                    </h4>
                  )}
                  <ul className="grid gap-2">
                    {g.items.map((e) => (
                      <AgendaCard key={e.id} event={e} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function AgendaCard({ event: e }: { event: CalendarEvent }) {
  const d = toDate(e.at)
  const time = formatTime(d)
  const meta = e.meta ? (e.meta.includes(time) ? e.meta : `${time} · ${e.meta}`) : time
  const title = e.to ? (
    <Link to={e.to} viewTransition className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-offset-4">
      {e.title}
    </Link>
  ) : (
    e.title
  )
  return (
    <li
      className={cn(
        'relative flex gap-3 rounded-2xl bg-surface-2 p-4 shadow-card',
        e.to && 'transition-colors hover:bg-surface-3 active:bg-surface-3',
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-3 left-0 w-[3px] rounded-r-full', toneBg[e.tone])} />
      <span aria-hidden className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-surface-3 py-2 text-center">
        <span className="text-2xs font-semibold tracking-[0.12em] text-brand uppercase">{formatMonthShort(d)}</span>
        <span className="font-score text-2xl">{d.getDate()}</span>
        <span className="text-2xs text-fg-subtle">{formatWeekdayShort(d)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-5 font-semibold text-fg">{title}</span>
        <span className="mt-0.5 block text-[13px] text-fg-muted">
          <span className="sr-only">{formatDateAccessible(d)}, </span>
          {meta}
        </span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <Tag tone={e.tone} size="sm">
            {e.kind}
          </Tag>
          {e.tags?.map((t) => (
            <Tag key={t.label} tone={t.tone} size="sm">
              {t.label}
            </Tag>
          ))}
        </span>
      </span>
    </li>
  )
}
