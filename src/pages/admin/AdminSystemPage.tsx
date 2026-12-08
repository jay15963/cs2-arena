import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function AdminSystemPage() {
  return (
    <>
      <PageHeader title="Sistema" description="Dados de demonstração e processamento de prazos" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
