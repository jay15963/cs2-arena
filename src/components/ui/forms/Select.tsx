import type { ComponentPropsWithRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useFieldControl } from './Field'
import { controlBase, controlHeight } from './styles'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends ComponentPropsWithRef<'select'> {
  options?: SelectOption[]
  /** Primeira opção vazia ("Selecione…"). */
  placeholder?: string
  wrapperClassName?: string
}

/** `<select>` nativo estilizado com chevron sobreposto (melhor no mobile que qualquer combobox). */
export function Select({ options, placeholder, className, wrapperClassName, id, required, children, ...rest }: SelectProps) {
  const ctl = useFieldControl({ id, required, 'aria-describedby': rest['aria-describedby'], 'aria-invalid': rest['aria-invalid'] })
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select {...rest} {...ctl} className={cn(controlBase, controlHeight, 'cursor-pointer appearance-none pe-10', className)}>
        {placeholder != null && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
        {options?.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-[18px] -translate-y-1/2 text-fg-subtle" aria-hidden />
    </div>
  )
}
