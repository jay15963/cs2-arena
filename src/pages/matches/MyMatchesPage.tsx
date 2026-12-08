import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function MyMatchesPage() {
  return (
    <>
      <PageHeader title="Minhas partidas" description="Próximas, pendentes e histórico do seu time" />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
