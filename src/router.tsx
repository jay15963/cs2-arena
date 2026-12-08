import type { ComponentType } from 'react'
import { createHashRouter, type RouteObject } from 'react-router'
import { AdminShell } from '@/components/layout/AdminShell'
import { AppShell } from '@/components/layout/AppShell'
import { AppSplash } from '@/components/layout/AppSplash'
import { RequireAdmin, RequireAuth } from '@/components/layout/guards'
import NotFound from '@/components/layout/NotFound'
import { RootLayout } from '@/components/layout/RootLayout'
import { RouteErrorBoundary } from '@/components/layout/RouteErrorBoundary'

/** Cada página é um chunk próprio (`lazy`), carregado na primeira visita à rota. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })

const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: RouteErrorBoundary,
    HydrateFallback: AppSplash, // tela de abertura enquanto o primeiro chunk lazy carrega
    children: [
      // tela cheia, sem navegação
      { path: '/login', lazy: page(() => import('@/pages/auth/LoginPage')) },
      {
        path: '/',
        Component: AppShell,
        children: [
          {
            // erros de página aparecem dentro do shell (a navegação continua disponível)
            ErrorBoundary: RouteErrorBoundary,
            children: [
              { index: true, lazy: page(() => import('@/pages/home/HomePage')) },
              { path: 'campeonatos', lazy: page(() => import('@/pages/tournaments/TournamentsPage')) },
              { path: 'campeonatos/:id', lazy: page(() => import('@/pages/tournaments/TournamentPage')) },
              { path: 'partidas/:id', lazy: page(() => import('@/pages/matches/MatchRoomPage')) },
              { path: 'times', lazy: page(() => import('@/pages/teams/TeamsPage')) },
              { path: 'times/:id', lazy: page(() => import('@/pages/teams/TeamPage')) },
              { path: 'jogadores/:id', lazy: page(() => import('@/pages/players/PlayerPage')) },
              { path: 'free-agents', lazy: page(() => import('@/pages/free-agents/FreeAgentsPage')) },
              { path: 'ranking', lazy: page(() => import('@/pages/ranking/RankingPage')) },
              { path: 'hall-da-fama', lazy: page(() => import('@/pages/hall/HallOfFamePage')) },
              { path: 'historico', lazy: page(() => import('@/pages/history/HistoryPage')) },
              {
                // exigem sessão: sem usuário, vão para /login (com `state.from`)
                Component: RequireAuth,
                children: [
                  { path: 'notificacoes', lazy: page(() => import('@/pages/notifications/NotificationsPage')) },
                  { path: 'perfil', lazy: page(() => import('@/pages/profile/ProfilePage')) },
                  { path: 'minhas-partidas', lazy: page(() => import('@/pages/matches/MyMatchesPage')) },
                  { path: 'campeonatos/:id/inscricao', lazy: page(() => import('@/pages/tournaments/RegisterTeamPage')) },
                  { path: 'times/novo', lazy: page(() => import('@/pages/teams/CreateTeamPage')) },
                  { path: 'times/:id/gerenciar', lazy: page(() => import('@/pages/teams/ManageTeamPage')) },
                  { path: 'suporte', lazy: page(() => import('@/pages/support/SupportPage')) },
                ],
              },
              {
                path: 'admin',
                Component: RequireAdmin, // visitante → login; jogador → "Acesso restrito"
                children: [
                  {
                    Component: AdminShell, // subnavegação: abas (< lg) ou lista lateral (lg+)
                    children: [
                      { index: true, lazy: page(() => import('@/pages/admin/AdminDashboardPage')) },
                      { path: 'campeonatos', lazy: page(() => import('@/pages/admin/AdminTournamentsPage')) },
                      { path: 'campeonatos/novo', lazy: page(() => import('@/pages/admin/TournamentBuilderPage')) },
                      { path: 'campeonatos/:id', lazy: page(() => import('@/pages/admin/AdminTournamentManagePage')) },
                      { path: 'campeonatos/:id/editar', lazy: page(() => import('@/pages/admin/TournamentBuilderPage')) },
                      { path: 'disputas', lazy: page(() => import('@/pages/admin/AdminDisputesPage')) },
                      { path: 'disputas/:id', lazy: page(() => import('@/pages/admin/AdminDisputesPage')) },
                      { path: 'partidas', lazy: page(() => import('@/pages/admin/AdminMatchesPage')) },
                      { path: 'times', lazy: page(() => import('@/pages/admin/AdminTeamsPage')) },
                      { path: 'usuarios', lazy: page(() => import('@/pages/admin/AdminUsersPage')) },
                      { path: 'suporte', lazy: page(() => import('@/pages/admin/AdminSupportPage')) },
                      { path: 'auditoria', lazy: page(() => import('@/pages/admin/AdminAuditPage')) },
                      { path: 'sistema', lazy: page(() => import('@/pages/admin/AdminSystemPage')) },
                    ],
                  },
                ],
              },
              // kit de interface (rota oculta, fora da navegação)
              { path: 'dev/ui', lazy: page(() => import('@/pages/dev/KitchenSinkPage')) },
              { path: '*', Component: NotFound },
            ],
          },
        ],
      },
    ],
  },
]

/** Hash routing: funciona no GitHub Pages sem truque de 404. Criado uma vez, fora da árvore React. */
export const router = createHashRouter(routes)
