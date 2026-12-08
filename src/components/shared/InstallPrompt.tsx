import { useState, type ReactNode } from 'react'
import { Copy, Download, Share, SquarePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { ResponsiveSheet } from '@/components/ui/ResponsiveSheet'
import { useInstallPrompt } from '@/pwa/useInstallPrompt'
import { cn } from '@/lib/cn'
import { copyText } from '@/lib/share'
import { AppIcon } from './BrandMark'

export type InstallResult = 'installed' | 'dismissed' | 'copied' | 'copy-failed'

/**
 * Fluxo de instalação compartilhado por card, item de menu e Perfil (DESIGN §5.22): prompt nativo no
 * Android/Chrome/Edge, instruções no iOS e "Abra no Safari" em navegadores dentro de apps.
 */
export function useInstallFlow(onResult?: (r: InstallResult) => void) {
  const install = useInstallPrompt()
  const [sheet, setSheet] = useState<'ios' | 'inapp' | null>(null)

  const start = async () => {
    if (install.inAppBrowser) {
      setSheet('inapp')
      return
    }
    if (install.canPrompt) {
      const outcome = await install.promptInstall()
      if (outcome === 'accepted') onResult?.('installed')
      else if (outcome === 'dismissed') onResult?.('dismissed')
      return
    }
    if (install.showIOSHint) setSheet('ios')
  }

  const copyLink = async () => {
    const ok = await copyText(window.location.href)
    onResult?.(ok ? 'copied' : 'copy-failed')
    if (ok) setSheet(null)
  }

  const node: ReactNode = (
    <>
      <ResponsiveSheet open={sheet === 'ios'} onClose={() => setSheet(null)} size="sm" title="Instalar no iPhone" description="Leva menos de 10 segundos.">
        <ol className="grid gap-4">
          <Step n={1}>
            Toque em <strong className="font-semibold text-fg">•••</strong> ao lado da barra de endereço (ou no ícone{' '}
            <Share className="inline size-4 align-[-3px] text-info-fg" aria-label="Compartilhar" />
            ).
          </Step>
          <Step n={2}>
            Escolha <strong className="font-semibold text-fg">Adicionar à Tela de Início</strong>{' '}
            <SquarePlus className="inline size-4 align-[-3px]" aria-hidden />.
          </Step>
          <Step n={3}>
            Mantenha <strong className="font-semibold text-fg">Abrir como App Web</strong> ligado e toque em{' '}
            <strong className="font-semibold text-fg">Adicionar</strong>.
          </Step>
        </ol>
      </ResponsiveSheet>
      <ResponsiveSheet
        open={sheet === 'inapp'}
        onClose={() => setSheet(null)}
        size="sm"
        title="Abra no navegador para instalar"
        description="Navegadores dentro de apps (Instagram, WhatsApp…) não instalam aplicativos. Copie o link e abra no Safari ou no Chrome."
        footer={
          <Button variant="primary" size="lg" block icon={Copy} onClick={() => void copyLink()}>
            Copiar link
          </Button>
        }
      />
    </>
  )

  return { ...install, start, sheet: node }
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-sm text-fg-muted">
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/14 font-score text-sm text-brand-soft">
        {n}
      </span>
      <span className="pt-1">
        <span className="sr-only">Passo {n}: </span>
        {children}
      </span>
    </li>
  )
}

/**
 * Card "Instale o CS2 Arena" da Início: aparece a partir da 2ª visita ou depois de entrar num time, e some por
 * 14 dias ao dispensar.
 */
export function InstallCard({
  hasTeam = false,
  onResult,
  className,
}: {
  hasTeam?: boolean
  onResult?: (r: InstallResult) => void
  className?: string
}) {
  const flow = useInstallFlow(onResult)
  const eligible = (flow.available || flow.inAppBrowser) && !flow.standalone && !flow.cardDismissed && (flow.visits >= 2 || hasTeam)
  if (!eligible) return flow.sheet
  return (
    <section aria-labelledby="install-title" className={cn('frame-brand relative rounded-2xl p-[15px] standalone:hidden lg:p-[19px]', className)}>
      <IconButton
        label="Dispensar"
        icon={X}
        size="sm"
        className="absolute top-2 right-2"
        onClick={() => {
          flow.dismissCard()
          onResult?.('dismissed')
        }}
      />
      <div className="flex items-start gap-4 pe-8">
        <AppIcon size={48} />
        <div className="min-w-0">
          <h2 id="install-title" className="font-heading text-lg font-bold">
            Instale o CS2 Arena
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            Abra direto da tela inicial, veja suas pendências no ícone e use mesmo sem internet. Seus dados ficam guardados
            neste aparelho.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" size="lg" icon={Download} onClick={() => void flow.start()} className="flex-1 sm:flex-none">
          {flow.inAppBrowser ? 'Como instalar' : 'Instalar'}
        </Button>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => {
            flow.dismissCard()
            onResult?.('dismissed')
          }}
        >
          Agora não
        </Button>
      </div>
      {flow.sheet}
    </section>
  )
}

/** Item "Instalar app" do drawer e da sidebar (some quando não há como instalar ou já está instalado). */
export function InstallMenuItem({
  onResult,
  collapsed,
  className,
}: {
  onResult?: (r: InstallResult) => void
  /** Sidebar recolhida: só o ícone. */
  collapsed?: boolean
  className?: string
}) {
  const flow = useInstallFlow(onResult)
  if (!(flow.available || flow.inAppBrowser) || flow.standalone) return flow.sheet
  return (
    <>
      <button
        type="button"
        onClick={() => void flow.start()}
        title={collapsed ? 'Instalar app' : undefined}
        className={cn(
          'flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-white/5 hover:text-fg active:bg-white/8 standalone:hidden',
          collapsed && 'justify-center px-0',
          className,
        )}
      >
        <Download className="size-5 shrink-0 text-brand-soft" strokeWidth={1.75} aria-hidden />
        <span className={cn(collapsed && 'sr-only')}>Instalar app</span>
      </button>
      {flow.sheet}
    </>
  )
}

/** Linha de Perfil › Preferências: botão secundário de instalar. */
export function InstallButton({ onResult, className }: { onResult?: (r: InstallResult) => void; className?: string }) {
  const flow = useInstallFlow(onResult)
  if (flow.standalone) {
    return <p className={cn('text-sm text-fg-subtle', className)}>O app já está instalado neste aparelho.</p>
  }
  if (!(flow.available || flow.inAppBrowser)) {
    return (
      <p className={cn('text-sm text-fg-subtle', className)}>
        Seu navegador não oferece instalação agora. No Chrome ou Edge, use o menu do navegador › Instalar app.
      </p>
    )
  }
  return (
    <>
      <Button variant="secondary" size="md" icon={Download} onClick={() => void flow.start()} className={className}>
        Instalar app
      </Button>
      {flow.sheet}
    </>
  )
}
