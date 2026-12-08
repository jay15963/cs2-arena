import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function TournamentBuilderPage() {
  return (
    <>
      <PageHeader title="Construtor de campeonato" description="Informações, inscrições, estágios, pontuação e revisão" admin />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
