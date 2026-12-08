import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'

const CHECK_EVERY_MS = 60 * 60 * 1000 // checa uma nova versão a cada hora

/**
 * Aviso de atualização do service worker (DESIGN §8.8). Estratégia `prompt`: o usuário decide quando recarregar,
 * para nunca perder um placar ou link sendo digitado. Renderizado dentro do `Toaster` (mesma pilha e mesma região
 * aria-live, acima da bottom nav e do CTA fixo), para não ficar por baixo de um toast.
 */
export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return
      setInterval(async () => {
        if (registration.installing || !navigator.onLine) return
        try {
          const resp = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } })
          if (resp.status === 200) await registration.update()
        } catch {
          // sem rede: tenta de novo na próxima janela
        }
      }, CHECK_EVERY_MS)
    },
  })

  if (!needRefresh) return null

  return (
    <div className="pointer-events-auto animate-fade-up rounded-2xl bg-surface-3 p-4 shadow-raised motion-reduce:animate-none forced-colors:border">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/14 text-brand-soft">
          <RefreshCw className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">Nova versão do CS2 Arena disponível</p>
          <p className="mt-0.5 text-[13px] text-fg-muted">Atualize quando terminar o que está fazendo.</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" size="md" className="flex-1" onClick={() => void updateServiceWorker(true)}>
          Atualizar
        </Button>
        <Button variant="ghost" size="md" onClick={() => setNeedRefresh(false)}>
          Depois
        </Button>
      </div>
    </div>
  )
}
