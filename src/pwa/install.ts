/**
 * Captura do `beforeinstallprompt` (DESIGN §8.7). Importado na PRIMEIRA linha do main.tsx, antes do React montar.
 */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt(): Promise<void>
}

const DISMISS_KEY = 'cs2a:install-dismissed-until'
const VISITS_KEY = 'cs2a:visits'
const INSTALLED_KEY = 'cs2a:installed'

let deferred: BeforeInstallPromptEvent | null = null
let version = 0
const listeners = new Set<() => void>()
const emit = () => {
  version++
  listeners.forEach((l) => l())
}

const safeGet = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const safeSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* modo privado: ignora */
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    safeSet(INSTALLED_KEY, '1')
    // dados locais: pede armazenamento persistente depois da instalação (§8.9)
    void navigator.storage?.persist?.()
    emit()
  })
  // conta visitas (uma por sessão) para o card de instalação aparecer só a partir da 2ª (§5.22)
  try {
    if (!sessionStorage.getItem('cs2a:visit-counted')) {
      sessionStorage.setItem('cs2a:visit-counted', '1')
      safeSet(VISITS_KEY, String(Number(safeGet(VISITS_KEY) ?? 0) + 1))
    }
  } catch {
    /* sessionStorage indisponível */
  }
}

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const getDeferred = () => deferred
export const getVersion = () => version

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable'
  const ev = deferred
  deferred = null // o prompt() só pode ser chamado uma vez por evento
  emit()
  await ev.prompt()
  const { outcome } = await ev.userChoice
  if (outcome === 'dismissed') dismissInstallCard()
  return outcome
}

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true)

export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

export const isInAppBrowser = () => typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|WhatsApp|Line\//i.test(navigator.userAgent)

export const visitCount = () => Number(safeGet(VISITS_KEY) ?? 0)
export const wasInstalled = () => safeGet(INSTALLED_KEY) === '1'

export const installCardDismissedUntil = () => Number(safeGet(DISMISS_KEY) ?? 0)

/** Dispensa o card de instalação por 14 dias. */
export function dismissInstallCard(days = 14) {
  safeSet(DISMISS_KEY, String(Date.now() + days * 864e5))
  emit()
}
