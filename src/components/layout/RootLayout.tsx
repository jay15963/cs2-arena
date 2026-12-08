import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Toaster } from '@/components/ui/Toaster'
import { ReloadPrompt } from '@/pwa/ReloadPrompt'
import { GradientDefs } from './GradientDefs'
import { NavProgress } from './NavProgress'

const visible = (el: Element) => el instanceof HTMLElement && el.getClientRects().length > 0

/**
 * Ao trocar de rota, leva o foco ao `<h1>` visível da nova página (ou ao `<main>`), sem rolar: o leitor de tela
 * anuncia o título e o Tab recomeça do conteúdo. Na primeira carga o foco fica onde o navegador deixou.
 */
function RouteFocus() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const id = window.setTimeout(() => {
      if (document.querySelector('dialog[open]')) return
      const heading = Array.from(document.querySelectorAll('h1')).find(visible)
      const target = (heading as HTMLElement | undefined) ?? document.getElementById('conteudo')
      if (!target) return
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }, 80)
    return () => window.clearTimeout(id)
  }, [pathname])
  return null
}

/**
 * Raiz de todas as rotas (inclusive `/login`, que fica fora do shell): toasts, aviso de atualização do PWA,
 * restauração de rolagem, barra de carregamento e gradientes SVG globais.
 */
export function RootLayout() {
  return (
    <>
      <GradientDefs />
      <NavProgress />
      <Outlet />
      <Toaster>
        <ReloadPrompt />
      </Toaster>
      <RouteFocus />
      <ScrollRestoration />
    </>
  )
}
