import { useSyncExternalStore } from 'react'
import {
  dismissInstallCard,
  getDeferred,
  getVersion,
  installCardDismissedUntil,
  isIOS,
  isInAppBrowser,
  isStandalone,
  promptInstall,
  subscribe,
  visitCount,
} from './install'

/**
 * Estado da instalação do PWA (DESIGN §8.7 e §5.22).
 * - `canPrompt`: Android/Chrome/Edge com `beforeinstallprompt` guardado.
 * - `showIOSHint`: iOS fora do modo standalone (instrução manual).
 * - `available`: existe algum caminho de instalação para mostrar o item "Instalar app".
 */
export function useInstallPrompt() {
  useSyncExternalStore(subscribe, getVersion, getVersion)
  const deferred = getDeferred()
  const standalone = isStandalone()
  const ios = isIOS()
  const canPrompt = !!deferred && !standalone
  const showIOSHint = ios && !standalone
  return {
    canPrompt,
    showIOSHint,
    inAppBrowser: isInAppBrowser(),
    standalone,
    available: canPrompt || showIOSHint,
    visits: visitCount(),
    cardDismissed: Date.now() < installCardDismissedUntil(),
    dismissCard: dismissInstallCard,
    promptInstall,
  }
}
