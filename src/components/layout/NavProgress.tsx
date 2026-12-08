import { useNavigation } from 'react-router'
import { useDelayedFlag } from '@/lib/hooks/useDelayedFlag'

/** Barra de 2px no topo enquanto uma rota (chunk lazy) carrega; só aparece depois de 150ms. */
export function NavProgress() {
  const navigation = useNavigation()
  const busy = useDelayedFlag(navigation.state !== 'idle', 150)
  return (
    <div
      role="progressbar"
      aria-label="Carregando página"
      aria-hidden={!busy}
      className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-(--z-progress) h-0.5 overflow-hidden"
    >
      <div
        className={
          busy
            ? 'h-full origin-left animate-[nav-progress_1.4s_cubic-bezier(0.16,1,0.3,1)_forwards] bg-brand motion-reduce:animate-none'
            : 'h-full origin-left scale-x-0 bg-brand opacity-0 transition-opacity duration-200'
        }
      />
    </div>
  )
}
