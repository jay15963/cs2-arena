import { Compass, House, Trophy } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { usePageMeta } from './pageMeta'

/** 404 dentro do shell (DESIGN B.3): EmptyState de página, centralizado na vertical. */
export default function NotFound() {
  // o `<h1>` é o título do EmptyState: o do header vira `<p>` (`hero`), sem dois h1 no mobile
  usePageMeta({ title: 'Página não encontrada', subtitle: 'O link pode estar errado ou a página saiu do ar', hero: true })
  return (
    <div className="grid min-h-[60svh] place-items-center">
      <EmptyState
        variant="page"
        icon={Compass}
        titleAs="h1"
        title="Página não encontrada"
        description="O link pode estar errado ou a página foi removida. Confira o endereço ou volte para um lugar conhecido."
        actions={
          <>
            <ButtonLink to="/" variant="primary" icon={House}>
              Ir para o início
            </ButtonLink>
            <ButtonLink to="/campeonatos" variant="secondary" icon={Trophy}>
              Ver campeonatos
            </ButtonLink>
          </>
        }
      />
    </div>
  )
}
