import { Navigate, Outlet, useLocation } from 'react-router'
import { House, LogIn, ShieldAlert } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useCurrentUser, useIsAdmin } from '@/store/selectors'
import { usePageMeta } from './pageMeta'

/** Estado de navegação enviado ao `/login`: a página de login devolve o usuário para `from` depois de entrar. */
export interface LoginRedirectState {
  from: string
}

/** Rotas que exigem sessão: sem usuário, vai para `/login` lembrando a rota de origem. */
export function RequireAuth() {
  const user = useCurrentUser()
  const location = useLocation()
  if (!user) {
    const state: LoginRedirectState = { from: `${location.pathname}${location.search}` }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}

function RestrictedScreen() {
  // o `<h1>` é o título do EmptyState: o do header vira `<p>` (`hero`), sem dois h1 no mobile
  usePageMeta({ title: 'Acesso restrito', subtitle: 'Área exclusiva de administradores', hero: true })
  return (
    <div className="grid min-h-[60svh] place-items-center">
      <EmptyState
        variant="page"
        icon={ShieldAlert}
        titleAs="h1"
        title="Acesso restrito"
        description="Esta área é exclusiva de administradores. Se você precisa de ajuda com uma partida ou disputa, abra um ticket no Suporte."
        actions={
          <>
            <ButtonLink to="/" variant="primary" icon={House}>
              Ir para o início
            </ButtonLink>
            <ButtonLink to="/suporte" variant="secondary">
              Abrir o Suporte
            </ButtonLink>
          </>
        }
      />
    </div>
  )
}

/** Rotas `/admin/*`: visitante vai para o login; jogador vê a tela "Acesso restrito". */
export function RequireAdmin() {
  const user = useCurrentUser()
  const isAdmin = useIsAdmin()
  const location = useLocation()
  if (!user) {
    const state: LoginRedirectState = { from: `${location.pathname}${location.search}` }
    return <Navigate to="/login" replace state={state} />
  }
  if (!isAdmin) return <RestrictedScreen />
  return <Outlet />
}

/** Bloco "Entre para continuar" para trechos de página que pedem sessão (sem redirecionar). */
export function SignInPrompt({ description = 'Entre com sua conta para usar este recurso.' }: { description?: string }) {
  const location = useLocation()
  const state: LoginRedirectState = { from: `${location.pathname}${location.search}` }
  return (
    <EmptyState
      icon={LogIn}
      title="Entre para continuar"
      description={description}
      invite
      actions={
        <ButtonLink to="/login" state={state} variant="primary" icon={LogIn}>
          Entrar
        </ButtonLink>
      }
    />
  )
}
