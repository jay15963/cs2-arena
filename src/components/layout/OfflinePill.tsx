import { WifiOff } from 'lucide-react'
import { useOnline } from '@/lib/hooks/useOnline'

/**
 * Pílula "Você está offline" abaixo do header (DESIGN §5.22). Uma faixa sticky de altura zero na coluna de
 * conteúdo (logo depois do header) centraliza a pílula na coluna, e não na tela, com rail ou sidebar.
 */
export function OfflinePill() {
  const online = useOnline()
  if (online) return null
  return (
    <div className="pointer-events-none sticky top-(--header-total) z-(--z-toast) flex h-0 justify-center overflow-visible px-3">
      <div
        role="status"
        className="pointer-events-auto mt-2 inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full bg-surface-3 px-3 text-xs text-fg-muted shadow-raised"
      >
        <WifiOff className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">Você está offline · os dados deste aparelho continuam disponíveis</span>
      </div>
    </div>
  )
}
