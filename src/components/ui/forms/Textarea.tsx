import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/cn'
import { useFieldControl } from './Field'
import { controlBase } from './styles'

export interface TextareaProps extends ComponentPropsWithRef<'textarea'> {
  /** Mostra contador "120/500" quando há `maxLength`. */
  showCount?: boolean
}

export function Textarea({ className, id, required, showCount, maxLength, value, ...rest }: TextareaProps) {
  const ctl = useFieldControl({ id, required, 'aria-describedby': rest['aria-describedby'], 'aria-invalid': rest['aria-invalid'] })
  const length = typeof value === 'string' ? value.length : 0
  return (
    <div className="relative">
      <textarea
        {...rest}
        {...ctl}
        value={value}
        maxLength={maxLength}
        className={cn(controlBase, 'min-h-28 resize-y py-3 leading-6', showCount && maxLength && 'pb-7', className)}
      />
      {showCount && maxLength && (
        <span aria-hidden className="pointer-events-none absolute right-3 bottom-2 text-2xs text-fg-subtle tabular-nums">
          {length}/{maxLength}
        </span>
      )}
    </div>
  )
}
