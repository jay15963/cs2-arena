import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function AdminMatchesPage() {
  return (
    <>
      <PageHeader title="Partidas" description="Resultados, W.O. e reagendamentos" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
