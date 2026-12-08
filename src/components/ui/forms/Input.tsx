import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useFieldControl } from './Field'
import { controlBase, controlHeight } from './styles'

export interface InputProps extends ComponentPropsWithRef<'input'> {
  /** Ícone à esquerda (18px). */
  icon?: LucideIcon
  /** Elemento à direita (botão limpar, sufixo). */
  trailing?: ReactNode
  /** Classe do wrapper. */
  wrapperClassName?: string
}

export function Input({ icon: Icon, trailing, className, wrapperClassName, id, required, ...rest }: InputProps) {
  const ctl = useFieldControl({ id, required, 'aria-describedby': rest['aria-describedby'], 'aria-invalid': rest['aria-invalid'] })
  const input = (
    <input
      {...rest}
      {...ctl}
      className={cn(controlBase, controlHeight, Icon && 'ps-10', trailing != null && 'pe-11', className)}
    />
  )
  if (!Icon && trailing == null) return input
  return (
    <div className={cn('relative', wrapperClassName)}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-fg-subtle"
          strokeWidth={1.75}
          aria-hidden
        />
      )}
      {input}
      {trailing != null && <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>}
    </div>
  )
}
