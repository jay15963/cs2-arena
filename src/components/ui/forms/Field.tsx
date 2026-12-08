import { createContext, useContext, useId, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

interface FieldContextValue {
  id: string
  describedBy?: string
  invalid: boolean
  required: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

/** Liga automaticamente `id`, `aria-describedby`, `aria-invalid` e `required` do controle dentro de um `Field`. */
export function useFieldControl(props: {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling'
  required?: boolean
}) {
  const field = useContext(FieldContext)
  const describedBy = [props['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined
  return {
    id: props.id ?? field?.id,
    'aria-describedby': describedBy,
    'aria-invalid': props['aria-invalid'] ?? (field?.invalid ? true : undefined),
    required: props.required ?? field?.required,
  }
}

export interface FieldProps {
  label: ReactNode
  /** Dica fixa abaixo do campo. */
  hint?: ReactNode
  /** Mensagem de erro (diz como corrigir). */
  error?: ReactNode
  required?: boolean
  /** Mostra "(opcional)" ao lado do rótulo. */
  optional?: boolean
  /** id do controle (gerado se omitido). */
  id?: string
  /** Esconde o rótulo visualmente (continua acessível). Evite: todo campo tem rótulo visível (§7.7). */
  labelHidden?: boolean
  className?: string
  children: ReactNode
}

/** Rótulo + controle + dica/erro (DESIGN §5.23 e §7.7). */
export function Field({ label, hint, error, required = false, optional, id, labelHidden, className, children }: FieldProps) {
  const auto = useId()
  const controlId = id ?? `f${auto.replace(/:/g, '')}`
  const hintId = hint ? `${controlId}-dica` : undefined
  const errorId = error ? `${controlId}-erro` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined
  return (
    <FieldContext.Provider value={{ id: controlId, describedBy, invalid: !!error, required }}>
      <div className={cn('min-w-0', className)}>
        <label htmlFor={controlId} className={cn('mb-1.5 block text-sm font-medium text-fg', labelHidden && 'sr-only')}>
          {label}
          {required && (
            <>
              <span aria-hidden className="ms-0.5 text-brand">
                *
              </span>
              <span className="sr-only"> (obrigatório)</span>
            </>
          )}
          {optional && !required && <span className="ms-1 font-normal text-fg-subtle">(opcional)</span>}
        </label>
        {children}
        {error && (
          <p id={errorId} className="mt-1.5 flex gap-1.5 text-[13px] text-loss-fg">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        )}
        {hint && (
          <p id={hintId} className="mt-1.5 text-xs text-fg-subtle">
            {hint}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  )
}

/** Grupo com legenda (radios, checkboxes, ChoiceCards). */
export function Fieldset({
  legend,
  hint,
  error,
  required,
  className,
  children,
}: {
  legend: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <fieldset className={cn('min-w-0', className)} aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 text-sm font-medium text-fg">
        {legend}
        {required && (
          <>
            <span aria-hidden className="ms-0.5 text-brand">
              *
            </span>
            <span className="sr-only"> (obrigatório)</span>
          </>
        )}
      </legend>
      {hint && <p className="-mt-0.5 mb-2 text-xs text-fg-subtle">{hint}</p>}
      {children}
      {error && (
        <p role="alert" className="mt-1.5 flex gap-1.5 text-[13px] text-loss-fg">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      )}
    </fieldset>
  )
}
