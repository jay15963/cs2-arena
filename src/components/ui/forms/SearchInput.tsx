import { useRef, type ComponentPropsWithRef } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlBase } from './styles'

export interface SearchInputProps extends Omit<ComponentPropsWithRef<'input'>, 'onChange' | 'value' | 'type'> {
  value: string
  onChange: (value: string) => void
  /** Nome acessível (o placeholder não é rótulo). */
  label: string
  wrapperClassName?: string
}

/** Busca de página (campeonatos, times, free agents): h-11, `enterKeyHint="search"`, botão limpar. */
export function SearchInput({ value, onChange, label, placeholder = 'Buscar…', className, wrapperClassName, ...rest }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div role="search" className={cn('relative', wrapperClassName)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-fg-subtle" strokeWidth={1.75} aria-hidden />
      <input
        ref={ref}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            onChange('')
          }
        }}
        className={cn(controlBase, 'h-11 ps-10 pe-11 [&::-webkit-search-cancel-button]:appearance-none', className)}
        {...rest}
      />
      {value && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
          className="absolute top-1/2 right-0.5 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-fg-subtle hover:text-fg active:bg-white/8"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}
