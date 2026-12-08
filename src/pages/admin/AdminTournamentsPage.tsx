import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function AdminTournamentsPage() {
  return (
    <>
      <PageHeader title="Campeonatos" description="Todos os campeonatos, inclusive rascunhos e arquivados" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
