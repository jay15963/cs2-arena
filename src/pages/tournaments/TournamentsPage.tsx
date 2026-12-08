import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function TournamentsPage() {
  return (
    <>
      <PageHeader title="Campeonatos" description="Inscrições abertas, em andamento e finalizados" />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
