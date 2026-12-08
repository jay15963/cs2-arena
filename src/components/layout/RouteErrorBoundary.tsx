import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'
import { House, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useDocumentTitle } from '@/lib/hooks/useDocumentTitle'
import NotFound from './NotFound'

const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i

/**
 * Erro de rota (DESIGN §8.6): EmptyState "Algo deu errado nesta tela" com "Tentar de novo" e "Ir para o início".
 * Um chunk que sumiu depois de um deploy vira "Nova versão disponível". Em dev, a stack aparece num `<details>`.
 */
export function RouteErrorBoundary() {
  const error = useRouteError()
  const navigate = useNavigate()
  useDocumentTitle('Algo deu errado')

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />

  const message = error instanceof Error ? error.message : isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : String(error)
  const staleChunk = CHUNK_ERROR.test(message)

  return (
    <div className="grid min-h-[60svh] place-items-center px-gutter py-10">
      <div className="w-full max-w-xl">
        <EmptyState
          variant="page"
          icon={staleChunk ? RefreshCw : TriangleAlert}
          titleAs="h1"
          title={staleChunk ? 'Há uma nova versão do app' : 'Algo deu errado nesta tela'}
          description={
            staleChunk
              ? 'Esta tela foi atualizada desde que você abriu o app. Recarregue para usar a versão nova.'
              : 'Seus dados estão salvos neste aparelho. Tente de novo; se o erro continuar, abra um ticket no Suporte.'
          }
          actions={
            <>
              <Button
                variant="primary"
                icon={RefreshCw}
                onClick={() => (staleChunk ? window.location.reload() : navigate(0))}
              >
                {staleChunk ? 'Recarregar' : 'Tentar de novo'}
              </Button>
              <ButtonLink to="/" variant="secondary" icon={House} reloadDocument={staleChunk}>
                Ir para o início
              </ButtonLink>
            </>
          }
        />
        {import.meta.env.DEV && error instanceof Error && error.stack && (
          <details className="mt-6 rounded-xl bg-surface-2 p-4 text-xs text-fg-muted">
            <summary className="cursor-pointer font-semibold text-fg">Detalhes técnicos</summary>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap">{error.stack}</pre>
          </details>
        )}
      </div>
    </div>
  )
}
