import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function AdminSupportPage() {
  return (
    <>
      <PageHeader title="Suporte" description="Tickets de todos os jogadores" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
