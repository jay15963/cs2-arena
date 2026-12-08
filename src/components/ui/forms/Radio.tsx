import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Fieldset } from './Field'

export interface RadioProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  label: ReactNode
  description?: ReactNode
}

/** Radio nativo estilizado (linha inteira clicável). */
export function Radio({ label, description, className, ...rest }: RadioProps) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed', className)}>
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          type="radio"
          className="peer size-5 cursor-pointer appearance-none rounded-full border border-control bg-surface-4 transition-colors checked:border-brand disabled:opacity-40 forced-colors:appearance-auto"
          {...rest}
        />
        <span aria-hidden className="pointer-events-none absolute size-2.5 scale-0 rounded-full bg-brand transition-transform peer-checked:scale-100" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-fg-subtle">{description}</span>}
      </span>
    </label>
  )
}

export interface RadioOption<V extends string> {
  value: V
  label: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  disabled?: boolean
}

interface GroupProps<V extends string> {
  name: string
  legend: ReactNode
  options: RadioOption<V>[]
  value: V | null
  onChange: (value: V) => void
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  className?: string
}

/** Grupo de radios simples. */
export function RadioGroup<V extends string>({ name, legend, options, value, onChange, hint, error, required, className }: GroupProps<V>) {
  return (
    <Fieldset legend={legend} hint={hint} error={error} required={required} className={className}>
      <div className="grid gap-0.5">
        {options.map((o) => (
          <Radio
            key={o.value}
            name={name}
            value={o.value}
            checked={value === o.value}
            disabled={o.disabled}
            onChange={() => onChange(o.value)}
            label={o.label}
            description={o.description}
          />
        ))}
      </div>
    </Fieldset>
  )
}

/** Cartões de escolha (radios grandes): formato de estágio, tipo de anúncio, conta demo… */
export function ChoiceCards<V extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  hint,
  error,
  required,
  columns = 2,
  className,
}: GroupProps<V> & { columns?: 1 | 2 | 3 }) {
  return (
    <Fieldset legend={legend} hint={hint} error={error} required={required} className={className}>
      <div className={cn('grid gap-2', columns >= 2 && 'sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
        {options.map((o) => {
          const Icon = o.icon
          return (
            <label
              key={o.value}
              className={cn(
                'relative flex cursor-pointer gap-3 rounded-2xl bg-surface-2 p-4 shadow-card transition-colors duration-150 hover:bg-surface-3',
                'has-checked:bg-brand/8 has-checked:shadow-[inset_0_0_0_1px_rgb(255_178_26/0.5)] has-focus-visible:outline-2 has-focus-visible:outline-brand',
                'has-disabled:cursor-not-allowed has-disabled:opacity-50 forced-colors:border',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={value === o.value}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="peer sr-only"
              />
              {Icon && (
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5 text-fg-muted ring-1 ring-line ring-inset peer-checked:bg-brand/14 peer-checked:text-brand-soft">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">{o.label}</span>
                {o.description && <span className="mt-0.5 block text-[13px] text-fg-muted">{o.description}</span>}
              </span>
              <span
                aria-hidden
                className="grid size-5 shrink-0 place-items-center rounded-full border border-control text-transparent peer-checked:border-brand peer-checked:bg-brand peer-checked:text-brand-ink"
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
            </label>
          )
        })}
      </div>
    </Fieldset>
  )
}
