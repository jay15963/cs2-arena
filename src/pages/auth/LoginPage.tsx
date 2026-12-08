import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowLeft, ChevronRight, ClipboardCheck, Gamepad2, Info, LogIn, ShieldCheck, TimerReset, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Tag } from '@/components/ui/Badge'
import { BrandMark } from '@/components/shared/BrandMark'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import type { LoginRedirectState } from '@/components/layout'
import { DEMO_ACCOUNTS } from '@/mock/seed'
import { useApp } from '@/store/useApp'
import { useUsersById } from '@/store/selectors'
import { APP_NAME } from '@/lib/labels'
import { cn } from '@/lib/cn'

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Users, title: 'Inscreva o time', text: 'Monte o elenco e garanta a vaga no campeonato.' },
  { icon: TimerReset, title: 'Faça check-in', text: 'Confirme presença antes da partida começar.' },
  { icon: Gamepad2, title: 'Jogue na GamersClub', text: 'O mandante cria a sala e os dois times entram.' },
  { icon: ClipboardCheck, title: 'Reporte o placar', text: 'Envie o resultado com o link da partida na GC.' },
]

const KIND_LABEL: Record<string, string> = {
  captain: 'Capitão',
  free_agent: 'Free agent',
  player: 'Jogador',
  admin: 'Admin',
}

function SteamGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <circle cx="12" cy="12" r="10" opacity="0.25" />
      <circle cx="15.5" cy="9" r="3" />
      <circle cx="8.5" cy="15.5" r="2.2" />
      <path d="M9.6 14.6 14 10.4l1 1-4.4 4.2z" />
    </svg>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useApp((s) => s.login)
  const usersById = useUsersById()
  const [showAccounts, setShowAccounts] = useState(false)

  const from = (location.state as LoginRedirectState | null)?.from
  const target = from && from !== '/login' ? from : '/'

  function enter(id: string) {
    login(id)
    const user = usersById[id]
    useApp.getState().toast({
      kind: 'success',
      title: user ? `Bem-vindo, ${user.nickname}!` : 'Você entrou',
      description: 'Sessão de demonstração iniciada.',
    })
    navigate(target, { replace: true })
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-dvh bg-ambient outline-none">
      <div className="mx-auto grid min-h-dvh w-full max-w-7xl lg:grid-cols-[1.1fr_1fr]">
        {/* Herói */}
        <section className="relative isolate flex flex-col justify-between gap-10 overflow-hidden px-gutter pt-8 pb-10 lg:py-14 lg:pr-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 -left-32 -z-10 size-[28rem] rounded-full bg-brand/15 blur-3xl"
          />
          <div className="flex items-center justify-between gap-4">
            <BrandMark size={40} />
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
              <ArrowLeft className="size-4" aria-hidden />
              Voltar ao início
            </Link>
          </div>

          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-brand-soft uppercase">Campeonatos de CS2</p>
            <h1 id="page-title" className="mt-3 font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
              Monte seu time, entre na chave e jogue pela taça.
            </h1>
            <p className="mt-4 max-w-prose text-base text-fg-muted">
              O {APP_NAME} organiza inscrições, check-in, chaves e resultados. As partidas acontecem na GamersClub — aqui
              você acompanha tudo do primeiro round à final.
            </p>
          </div>

          <div>
            <h2 className="mb-4 text-sm font-semibold tracking-wide text-fg-muted uppercase">Como funciona</h2>
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3 rounded-2xl bg-white/4 p-4 ring-1 ring-line ring-inset">
                  <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-soft">
                    <step.icon className="size-5" aria-hidden />
                    <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-brand-ink">
                      {i + 1}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">{step.title}</p>
                    <p className="text-sm text-fg-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Painel de entrada */}
        <section className="flex items-center px-gutter pb-12 lg:py-14 lg:pl-0">
          <div className="w-full rounded-3xl bg-surface-2 p-6 shadow-card ring-1 ring-line ring-inset sm:p-8">
            <h2 className="font-heading text-2xl font-bold">Entrar</h2>
            <p className="mt-1 text-sm text-fg-muted">Use sua conta Steam para acessar campeonatos, time e partidas.</p>

            <Button
              variant="primary"
              size="xl"
              block
              className="mt-6"
              aria-expanded={showAccounts}
              aria-controls="contas-demo"
              onClick={() => setShowAccounts((v) => !v)}
            >
              <SteamGlyph className="size-6" />
              Entrar com Steam
            </Button>

            <p className="mt-3 flex items-start gap-2 text-xs text-fg-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Versão de demonstração: a autenticação real pela Steam chega em breve. Por enquanto, escolha uma conta abaixo.
            </p>

            <div id="contas-demo" hidden={!showAccounts} className="mt-6">
              <h3 className="mb-3 text-sm font-semibold text-fg-muted">Contas de demonstração</h3>
              <ul className="grid gap-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const user = usersById[acc.id]
                  return (
                    <li key={acc.id}>
                      <button
                        type="button"
                        onClick={() => enter(acc.id)}
                        className={cn(
                          'group flex w-full items-start gap-3 rounded-2xl bg-white/4 p-3 text-left ring-1 ring-line ring-inset transition',
                          'hover:bg-white/8 hover:ring-brand/50 focus-visible:outline-2 focus-visible:outline-brand',
                        )}
                      >
                        <PlayerAvatar user={user ?? { nickname: acc.label }} size={44} />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{user?.nickname ?? acc.label}</span>
                            <Tag size="sm" tone={acc.kind === 'admin' ? 'admin' : 'neutral'} icon={acc.kind === 'admin' ? ShieldCheck : undefined}>
                              {KIND_LABEL[acc.kind] ?? acc.kind}
                            </Tag>
                          </span>
                          <span className="mt-0.5 block text-sm font-medium text-fg">{acc.label}</span>
                          <span className="mt-0.5 block text-xs text-fg-muted">{acc.description}</span>
                        </span>
                        <ChevronRight className="mt-3 size-4 shrink-0 text-fg-muted group-hover:text-fg" aria-hidden />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {!showAccounts && (
              <Button variant="ghost" size="sm" icon={LogIn} className="mt-4" onClick={() => setShowAccounts(true)}>
                Ver contas de demonstração
              </Button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
