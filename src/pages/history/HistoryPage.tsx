import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="Histórico" description="Competições finalizadas e arquivadas" />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
