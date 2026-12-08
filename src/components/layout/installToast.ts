import type { InstallResult } from '@/components/shared/InstallPrompt'

type ToastInput = { kind: 'success' | 'error' | 'info' | 'warning'; title: string; description?: string }

/** Retorno do fluxo de instalação em toast (DESIGN §5.22). */
export function installToast(result: InstallResult, toast: (t: ToastInput) => void) {
  if (result === 'installed') toast({ kind: 'success', title: 'App instalado', description: 'Abra o CS2 Arena direto da tela inicial.' })
  else if (result === 'copied') toast({ kind: 'success', title: 'Link copiado', description: 'Cole no Safari ou no Chrome para instalar.' })
  else if (result === 'copy-failed') toast({ kind: 'error', title: 'Não foi possível copiar o link', description: 'Copie o endereço pela barra do navegador.' })
}
