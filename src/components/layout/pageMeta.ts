import { isValidElement, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useDocumentTitle } from '@/lib/hooks/useDocumentTitle'

/**
 * Metadados da página atual para o header (DESIGN §4.3): título e subtítulo no mobile, breadcrumb no md+,
 * botão Voltar nas páginas de detalhe e o título que entra ao rolar nas páginas com herói.
 */
export interface PageMeta {
  title: string
  subtitle?: string
  /**
   * Botão Voltar no lugar do hambúrguer. `true` = volta no histórico (ou vai à rota-mãe da rota);
   * string = rota-mãe explícita usada quando não há histórico.
   */
  back?: boolean | string
  /** Logo do time, avatar ou ícone ao lado do título no header mobile (36px). */
  avatar?: ReactNode
  /**
   * Página com herói: o nome grande no corpo é o `<h1>` (marque-o com `data-page-hero`) e o título do
   * header vira `<p>`, que só aparece quando o herói passa por baixo do header.
   */
  hero?: boolean
  /** Breadcrumb do md+ (o último item é a página). Padrão: derivado das rotas-mãe. */
  breadcrumb?: { label: string; to?: string }[]
  /** Conteúdo em largura total, sem o limite de 1440/1600px (chaves). */
  wide?: boolean
}

type Entry = { token: object; meta: PageMeta }

let stack: Entry[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function upsert(token: object, meta: PageMeta) {
  const i = stack.findIndex((e) => e.token === token)
  if (i >= 0) stack = stack.map((e, j) => (j === i ? { token, meta } : e))
  else stack = [...stack, { token, meta }]
  emit()
}

function remove(token: object) {
  const next = stack.filter((e) => e.token !== token)
  if (next.length !== stack.length) {
    stack = next
    emit()
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const snapshot = () => stack[stack.length - 1]?.meta ?? null

/** Lê os metadados da página ativa (o registro mais recente vence; `null` enquanto nada registrou). */
export function useCurrentPageMeta(): PageMeta | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/**
 * Assinatura estável de um avatar (ReactNode): tipo, key e props. O elemento é um objeto novo a cada render,
 * então usá-lo direto como dependência faria o header re-renderizar a cada render da página.
 */
function nodeSignature(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') return String(node)
  if (Array.isArray(node)) return node.map(nodeSignature).join('|')
  if (!isValidElement(node)) return 'node'
  const type = node.type as string | { displayName?: string; name?: string }
  const name = typeof type === 'string' ? type : (type.displayName ?? type.name ?? 'component')
  const props = node.props as Record<string, unknown>
  const parts = Object.keys(props)
    .sort()
    .map((k) => {
      const v = props[k]
      if (k === 'children') return `children=${nodeSignature(v as ReactNode)}`
      if (typeof v === 'function') return `${k}=fn`
      if (v && typeof v === 'object') {
        if (isValidElement(v)) return `${k}=${nodeSignature(v)}`
        try {
          return `${k}=${JSON.stringify(v)}`
        } catch {
          return `${k}=object`
        }
      }
      return `${k}=${String(v)}`
    })
  return `${name}#${node.key ?? ''}(${parts.join(',')})`
}

/**
 * Registra os metadados da página: alimenta o header e define `document.title = "{title} · CS2 Arena"`.
 * Chame uma vez por página (o `PageHeader` já chama).
 */
export function usePageMeta(meta: PageMeta) {
  const token = useRef<object>({}).current
  const crumbs = meta.breadcrumb ? JSON.stringify(meta.breadcrumb) : ''
  const avatar = nodeSignature(meta.avatar)
  useLayoutEffect(() => {
    upsert(token, meta)
  }, [token, meta.title, meta.subtitle, meta.back, meta.hero, avatar, meta.wide, crumbs]) // `meta` muda a cada render; os campos bastam
  useLayoutEffect(() => () => remove(token), [token])
  useDocumentTitle(meta.title)
}
