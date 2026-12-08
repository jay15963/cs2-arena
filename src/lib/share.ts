/** URL absoluta de uma rota do app (hash routing): `appUrl('/times/t_1')` → "https://…/cs2-arena/#/times/t_1". */
export function appUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${window.location.origin}${import.meta.env.BASE_URL}#${clean}`
}

/** Copia texto para a área de transferência (com fallback para navegadores antigos). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* cai no fallback */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

/**
 * Compartilha uma rota do app: `navigator.share` quando existe; senão copia o link.
 * Quem chama mostra o toast ("Link copiado").
 */
export async function shareRoute(input: { title: string; path: string; text?: string }): Promise<ShareOutcome> {
  const url = appUrl(input.path)
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: input.title, text: input.text, url })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed'
}
