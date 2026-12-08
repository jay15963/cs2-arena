import { useEffect, useRef, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useFieldControl } from './Field'

export interface NumberStepperProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** `lg`: placar (input w-16 h-14, font-score grande). */
  size?: 'md' | 'lg'
  /** Nome acessível (ex.: "Placar da FNX"). Dentro de um `Field`, o rótulo já nomeia o input. */
  label?: string
  disabled?: boolean
  id?: string
  className?: string
}

/**
 * − [valor] + (DESIGN §5.23 ScoreStepper). Manter − ou + pressionado repete a cada 120ms depois de 400ms;
 * o input aceita digitação direta e ↑/↓.
 */
export function NumberStepper({ value, onChange, min = 0, max = 999, step = 1, size = 'md', label, disabled, id, className }: NumberStepperProps) {
  const ctl = useFieldControl({ id })
  const valueRef = useRef(value)
  valueRef.current = value
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({})

  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const bump = (dir: 1 | -1) => {
    const next = clamp(valueRef.current + dir * step)
    if (next !== valueRef.current) {
      valueRef.current = next
      onChange(next)
    }
  }
  const stopRepeat = () => {
    clearTimeout(timers.current.delay)
    clearInterval(timers.current.repeat)
    timers.current = {}
  }
  const startRepeat = (dir: 1 | -1) => {
    stopRepeat()
    timers.current.delay = setTimeout(() => {
      timers.current.repeat = setInterval(() => bump(dir), 120)
    }, 400)
  }
  useEffect(() => stopRepeat, [])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      bump(1)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      bump(-1)
    }
  }

  const btn = cn(
    'grid shrink-0 place-items-center rounded-xl bg-white/6 text-fg transition-colors select-none hover:bg-white/10 active:bg-white/12',
    'disabled:pointer-events-none disabled:opacity-30',
    size === 'lg' ? 'size-12' : 'size-11',
  )

  const press = (dir: 1 | -1) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return
      bump(dir)
      startRepeat(dir)
    },
    onPointerUp: stopRepeat,
    onPointerLeave: stopRepeat,
    onPointerCancel: stopRepeat,
    // teclado (Enter/Espaço) dispara click sem pointerdown
    onClick: (e: ReactMouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) bump(dir)
    },
  })

  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      <button type="button" className={btn} aria-label={`Diminuir${label ? ` ${label}` : ''}`} disabled={disabled || value <= min} {...press(-1)}>
        <Minus className="size-5" aria-hidden />
      </button>
      <input
        {...ctl}
        type="number"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={ctl.id && !label ? undefined : label}
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          const raw = e.target.value
          if (raw === '') return onChange(min)
          const n = Number(raw)
          if (Number.isFinite(n)) onChange(clamp(Math.round(n)))
        }}
        onFocus={(e) => e.target.select()}
        className={cn(
          'no-spinners rounded-xl bg-transparent text-center text-fg tabular-nums focus:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
          size === 'lg' ? 'h-14 w-16 font-score text-score-lg' : 'h-11 w-14 font-score text-xl',
        )}
      />
      <button type="button" className={btn} aria-label={`Aumentar${label ? ` ${label}` : ''}`} disabled={disabled || value >= max} {...press(1)}>
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  )
}
