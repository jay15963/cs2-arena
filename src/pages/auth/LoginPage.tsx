import { Construction, House } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { BrandMark } from '@/components/shared/BrandMark'

export default function LoginPage() {
  return (
    <main id="conteudo" tabIndex={-1} className="min-h-dvh bg-ambient px-gutter py-10 outline-none">
      <div className="mx-auto w-full max-w-md">
        <BrandMark size={40} className="mb-8" />
        <PageHeader title="Entrar" description="Entre com a Steam ou use uma conta de demonstração" />
        <EmptyState
          icon={Construction}
          title="Em construção"
          description="Esta tela está sendo preparada e chega na próxima versão."
          actions={
            <ButtonLink to="/" variant="secondary" icon={House}>
              Voltar ao início
            </ButtonLink>
          }
        />
      </div>
    </main>
  )
}
