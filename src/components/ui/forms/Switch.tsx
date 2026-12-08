import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Nome acessível quando não há `label` visível. */
  ariaLabel?: string
  disabled?: boolean
  id?: string
  className?: string
}

/** Interruptor (DESIGN §5.23): `role="switch"`. Alvo de 44px via `after`. */
export function Switch({ checked, onChange, ariaLabel, disabled, id, className }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'group relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-surface-4 ring-1 ring-control ring-inset transition-colors duration-200',
        'after:absolute after:-inset-2.5 aria-checked:bg-brand aria-checked:ring-brand disabled:cursor-not-allowed disabled:opacity-40',
        'forced-colors:border forced-colors:border-[ButtonText]',
        className,
      )}
    >
      <span
        aria-hidden
        className="ms-0.5 size-5 rounded-full bg-fg shadow-sm transition-[translate,background-color] duration-200 ease-standard group-aria-checked:translate-x-5 group-aria-checked:bg-brand-ink motion-reduce:transition-none"
      />
    </button>
  )
}

/** Linha "rótulo + descrição + switch" (estilo ajustes do iOS). A linha inteira alterna. */
export function SwitchField({
  label,
  description,
  checked,
  onChange,
  disabled,
  className,
}: {
  label: ReactNode
  description?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex min-h-11 items-center gap-3', className)}>
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-fg-subtle">{description}</span>}
      </label>
      <Switch id={id} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  )
}
