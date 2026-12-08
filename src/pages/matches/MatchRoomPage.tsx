import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

export default function MatchRoomPage() {
  return (
    <>
      <PageHeader title="Sala da partida" description="Check-in, sala na GamersClub e placar" />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela está sendo preparada e chega na próxima versão." />
    </>
  )
}
