import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function AdminTournamentManagePage() {
  return (
    <>
      <PageHeader title="Gerenciar campeonato" description="Inscrições, seeds, estágios e partidas" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
