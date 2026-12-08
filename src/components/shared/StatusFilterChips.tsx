import type { LucideIcon } from 'lucide-react'
import { ChipRail, FilterChip } from '@/components/ui/Badge'

export interface StatusFilterOption<V extends string> {
  value: V
  label: string
  count?: number
  icon?: LucideIcon
}

/**
 * Filtros de status em chips (seleção única): rolam na horizontal no mobile, com fade nas bordas.
 * Ex.: Inscrições abertas · Em andamento · Em breve · Finalizados.
 */
export function StatusFilterChips<V extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly StatusFilterOption<V>[]
  value: V
  onChange: (value: V) => void
  /** Nome acessível do grupo ("Filtrar por status"). */
  label: string
  className?: string
}) {
  return (
    <ChipRail label={label} className={className}>
      {options.map((o) => (
        <FilterChip key={o.value} pressed={o.value === value} count={o.count} icon={o.icon} onClick={() => onChange(o.value)}>
          {o.label}
        </FilterChip>
      ))}
    </ChipRail>
  )
}
