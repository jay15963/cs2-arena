import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function ManageTeamPage() {
  return (
    <>
      <PageHeader title="Gerenciar elenco" description="Convites, titulares, reservas e capitania" />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
