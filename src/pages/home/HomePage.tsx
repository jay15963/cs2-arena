import { PageHeader, InstallCard } from '@/components/shared'
import { useCurrentUser, useIsAdmin, useMyTeam } from '@/store'
import {
  AdminSummary,
  AttentionBlock,
  HomeCalendar,
  HomeHero,
  LatestNotifications,
  MiniRanking,
  MyMatchesCarousel,
  NextMatch,
  NoTeamCard,
  TournamentGrid,
  VisitorCta,
} from '@/features/home/HomeSections'

export default function HomePage() {
  const user = useCurrentUser()
  const team = useMyTeam()
  const isAdmin = useIsAdmin()

  return (
    <>
      <PageHeader title="Início" description="Suas partidas, pendências e campeonatos em destaque" />
      <div className="flex flex-col gap-6">
        <HomeHero nickname={user?.nickname} avatar={user} team={team} />
        {team && <MyMatchesCarousel team={team} />}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
            {!user && <VisitorCta />}
            {user && <AttentionBlock />}
            {user && !team && <NoTeamCard />}
            {team && <NextMatch team={team} />}
            {team && (
              <TournamentGrid
                id="home-my-live"
                title="Campeonatos do seu time"
                phase="live"
                teamId={team.id}
                emptyText="Seu time não está em nenhum campeonato em andamento."
              />
            )}
            {!team && <TournamentGrid id="home-live" title="Em andamento" phase="live" to="/campeonatos" />}
            <TournamentGrid
              id="home-open"
              title="Inscrições abertas"
              phase="open"
              to="/campeonatos"
              emptyText="Nenhum campeonato com inscrições abertas agora."
            />
            {user && <HomeCalendar teamId={team?.id} />}
          </div>

          <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4" aria-label="Resumo">
            {isAdmin && <AdminSummary />}
            <MiniRanking highlightTeamId={team?.id} />
            {user && <LatestNotifications />}
            <InstallCard hasTeam={!!team} />
          </aside>
        </div>
      </div>
    </>
  )
}
