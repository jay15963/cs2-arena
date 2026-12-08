import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Check, Minus } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface CheckboxProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  label?: ReactNode
  description?: ReactNode
  /** Estado "alguns selecionados" (seleção em lote). */
  indeterminate?: boolean
  className?: string
}

/** Checkbox nativo estilizado; a linha inteira é o alvo (min-h-11). */
export function Checkbox({ label, description, indeterminate, className, disabled, ref, ...rest }: CheckboxProps) {
  const box = (
    <span className="relative grid size-5 shrink-0 place-items-center">
      <input
        type="checkbox"
        ref={(el) => {
          if (el) el.indeterminate = !!indeterminate
          if (typeof ref === 'function') ref(el)
          else if (ref) ref.current = el
        }}
        disabled={disabled}
        aria-checked={indeterminate ? 'mixed' : undefined}
        className="peer size-5 cursor-pointer appearance-none rounded-md border border-control bg-surface-4 transition-colors checked:border-brand checked:bg-brand indeterminate:border-brand indeterminate:bg-brand disabled:cursor-not-allowed disabled:opacity-40 forced-colors:appearance-auto"
        {...rest}
      />
      {indeterminate ? (
        <Minus aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-brand-ink" />
      ) : (
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute size-3.5 text-brand-ink opacity-0 transition-opacity peer-checked:opacity-100"
        />
      )}
    </span>
  )
  if (!label) return <span className={className}>{box}</span>
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed', className)}>
      {box}
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-fg-subtle">{description}</span>}
      </span>
    </label>
  )
}
