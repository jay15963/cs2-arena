import { useDeferredValue, useMemo, useState } from 'react'
import { Check, Crown, ShieldCheck } from 'lucide-react'
import type { ID, Team, User } from '@/domain/types'
import { ResponsiveSheet } from '@/components/ui/ResponsiveSheet'
import { SearchInput } from '@/components/ui/forms/SearchInput'
import { Tag } from '@/components/ui/Badge'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { DEMO_ACCOUNTS } from '@/mock/seed'
import { useApp } from '@/store/useApp'
import { useCurrentUser } from '@/store/selectors'
import { cn } from '@/lib/cn'

const MAX_RESULTS = 40
const DEMO_IDS = new Set<ID>(DEMO_ACCOUNTS.map((a) => a.id))

function normalize(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR')
}

/**
 * "Trocar conta (demo)": entra como qualquer usuário dos dados de demonstração (o login Steam ainda é simulado).
 * Sem busca, os 4 cenários prontos do seed (capitão com partida hoje, free agent, jogador de time, admin) vêm
 * primeiro; depois admins, capitães, jogadores de time e sem time.
 */
export function SwitchAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const users = useApp((s) => s.db.users)
  const teams = useApp((s) => s.db.teams)
  const login = useApp((s) => s.login)
  const toast = useApp((s) => s.toast)
  const me = useCurrentUser()
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query)
  const needle = normalize(q.trim())

  const demo = useMemo(
    () =>
      DEMO_ACCOUNTS.flatMap((account) => {
        const user = users[account.id]
        return user && !user.bannedAt ? [{ account, user }] : []
      }),
    [users],
  )

  const list = useMemo(() => {
    const rank = (u: User) => {
      if (u.role === 'admin') return 0
      const team = u.teamId ? teams[u.teamId] : undefined
      if (team?.captainId === u.id) return 1
      return u.teamId ? 2 : 3
    }
    return Object.values(users)
      .filter((u) => !u.bannedAt)
      .filter((u) => {
        if (!needle) return !DEMO_IDS.has(u.id) // os cenários prontos já aparecem no grupo de cima
        const team = u.teamId ? teams[u.teamId] : undefined
        return normalize(`${u.nickname} ${u.realName ?? ''} ${team?.name ?? ''} ${team?.tag ?? ''}`).includes(needle)
      })
      .sort((a, b) => rank(a) - rank(b) || a.nickname.localeCompare(b.nickname, 'pt-BR'))
  }, [users, teams, needle])

  const choose = (u: User) => {
    if (u.id !== me?.id) {
      login(u.id)
      toast({ kind: 'success', title: `Agora você está como ${u.nickname}`, description: 'Conta de demonstração' })
    }
    setQuery('')
    onClose()
  }

  const showDemo = !needle && demo.length > 0

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      size="md"
      title="Trocar conta (demo)"
      description="Entre como outro jogador para testar os fluxos de capitão, jogador e admin."
    >
      <SearchInput value={query} onChange={setQuery} label="Buscar conta" placeholder="Buscar por nick ou time…" wrapperClassName="mb-3" />
      {showDemo && (
        <section aria-labelledby="trocar-conta-cenarios" className="mb-4">
          <h3 id="trocar-conta-cenarios" className="mb-1.5 text-overline text-fg-subtle uppercase">
            Cenários prontos
          </h3>
          <ul className="-mx-2 grid grid-cols-1 gap-0.5">
            {demo.map(({ account, user }) => (
              <li key={account.id}>
                <AccountButton
                  user={user}
                  team={user.teamId ? teams[user.teamId] : undefined}
                  current={user.id === me?.id}
                  title={account.label}
                  subtitle={account.description}
                  onSelect={choose}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {showDemo && (
        <h3 className="mb-1.5 text-overline text-fg-subtle uppercase" id="trocar-conta-todas">
          Todas as contas
        </h3>
      )}
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-subtle">Nenhuma conta encontrada.</p>
      ) : (
        <ul className="-mx-2 grid grid-cols-1 gap-0.5" aria-labelledby={showDemo ? 'trocar-conta-todas' : undefined}>
          {list.slice(0, MAX_RESULTS).map((u) => {
            const team = u.teamId ? teams[u.teamId] : undefined
            return (
              <li key={u.id}>
                <AccountButton
                  user={u}
                  team={team}
                  current={u.id === me?.id}
                  title={u.nickname}
                  subtitle={team ? `${team.tag} · ${team.name}` : 'Sem time'}
                  onSelect={choose}
                />
              </li>
            )
          })}
        </ul>
      )}
      {list.length > MAX_RESULTS && (
        <p className="mt-3 text-center text-xs text-fg-subtle">Mostrando {MAX_RESULTS} de {list.length}. Refine a busca.</p>
      )}
    </ResponsiveSheet>
  )
}

function AccountButton({
  user,
  team,
  current,
  title,
  subtitle,
  onSelect,
}: {
  user: User
  team: Team | undefined
  current: boolean
  title: string
  subtitle: string
  onSelect: (u: User) => void
}) {
  const captain = team?.captainId === user.id
  return (
    <button
      type="button"
      onClick={() => onSelect(user)}
      aria-current={current || undefined}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/5 active:bg-white/8',
        current && 'bg-brand/10',
      )}
    >
      <PlayerAvatar user={user} size={36} captain={captain} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg">{title}</span>
        <span className="line-clamp-2 text-xs text-fg-subtle">{subtitle}</span>
      </span>
      {user.role === 'admin' && (
        <Tag tone="admin" size="sm" icon={ShieldCheck} className="shrink-0">
          Admin
        </Tag>
      )}
      {captain && user.role !== 'admin' && (
        <Tag tone="brand" size="sm" icon={Crown} className="shrink-0">
          Capitão
        </Tag>
      )}
      {current && <Check className="size-5 shrink-0 text-brand" aria-label="Conta atual" />}
    </button>
  )
}
