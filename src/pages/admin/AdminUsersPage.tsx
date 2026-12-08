import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Ban, ShieldCheck, ShieldOff, Undo2, UserRound, Users } from 'lucide-react'
import type { User } from '@/domain/types'
import { PageHeader, PlayerAvatar, TeamLogo } from '@/components/shared'
import { Button, Card, ConfirmDialog, DataTable, EmptyState, GcChip, SearchInput, SegmentedControl, StatusPill, YouChip, type DataColumn } from '@/components/ui'
import { useApp } from '@/store/useApp'
import { useCurrentUserId } from '@/store/selectors'
import { formatDateShort } from '@/lib/format'
import { userRoleLabel } from '@/lib/labels'
import { notifyResult } from '@/features/admin-people/notify'

type UserFilterKey = 'all' | 'admins' | 'banned' | 'noteam'

type PendingAction = { kind: 'role' | 'ban'; user: User }

export default function AdminUsersPage() {
  const usersById = useApp((s) => s.db.users)
  const teamsById = useApp((s) => s.db.teams)
  const meId = useCurrentUserId()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<UserFilterKey>('all')
  const [pending, setPending] = useState<PendingAction | null>(null)

  const all = useMemo(() => Object.values(usersById), [usersById])
  const counts = useMemo(
    () => ({
      all: all.length,
      admins: all.filter((u) => u.role === 'admin').length,
      banned: all.filter((u) => u.bannedAt).length,
      noteam: all.filter((u) => !u.teamId).length,
    }),
    [all],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all
      .filter((u) => {
        if (filter === 'admins') return u.role === 'admin'
        if (filter === 'banned') return !!u.bannedAt
        if (filter === 'noteam') return !u.teamId
        return true
      })
      .filter(
        (u) =>
          !q ||
          u.nickname.toLowerCase().includes(q) ||
          (u.realName ?? '').toLowerCase().includes(q) ||
          u.steamId.includes(q),
      )
      .sort((a, b) => a.nickname.localeCompare(b.nickname, 'pt-BR'))
  }, [all, filter, search])

  const columns: DataColumn<User>[] = [
    {
      id: 'user',
      header: 'Jogador',
      rowHeader: true,
      mobile: 'primary',
      sortValue: (u) => u.nickname.toLowerCase(),
      cell: (u) => (
        <div className="flex min-w-0 items-center gap-3">
          <PlayerAvatar user={u} size={32} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link to={`/jogadores/${u.id}`} className="truncate font-semibold hover:text-brand-soft">
                {u.nickname}
              </Link>
              {u.id === meId && <YouChip />}
            </div>
            <span className="block truncate text-xs text-fg-subtle">
              {u.realName ? `${u.realName} · ` : ''}desde {formatDateShort(u.createdAt)}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Papel',
      mobile: 'trailing',
      sortValue: (u) => u.role,
      cell: (u) =>
        u.role === 'admin' ? (
          <StatusPill label={userRoleLabel[u.role]} tone="admin" icon={ShieldCheck} />
        ) : (
          <StatusPill label={userRoleLabel[u.role]} tone="neutral" />
        ),
    },
    {
      id: 'team',
      header: 'Time',
      priority: 2,
      mobile: 'secondary',
      sortValue: (u) => (u.teamId ? teamsById[u.teamId]?.name ?? '' : '~'),
      cell: (u) => {
        const team = u.teamId ? teamsById[u.teamId] : undefined
        if (!team) return <span className="text-fg-subtle">Sem time</span>
        return (
          <Link to={`/times/${team.id}`} className="inline-flex min-w-0 items-center gap-2 hover:text-brand-soft">
            <TeamLogo team={team} size={20} />
            <span className="truncate">{team.name}</span>
          </Link>
        )
      },
    },
    { id: 'gc', header: 'GC', priority: 3, mobile: 'hidden', sortValue: (u) => u.gcLevel, cell: (u) => <GcChip level={u.gcLevel} /> },
    {
      id: 'status',
      header: 'Status',
      priority: 2,
      mobile: 'secondary',
      cell: (u) => (u.bannedAt ? <StatusPill label="Banido" tone="loss" icon={Ban} /> : <StatusPill label="Ativo" tone="success" dot="static" />),
    },
    {
      id: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      mobile: 'secondary',
      cell: (u) => {
        const isMe = u.id === meId
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            <Button
              size="sm"
              variant={u.role === 'admin' ? 'ghost' : 'outline'}
              icon={u.role === 'admin' ? ShieldOff : ShieldCheck}
              disabled={isMe}
              title={isMe ? 'Você não pode alterar o seu próprio papel' : undefined}
              onClick={() => setPending({ kind: 'role', user: u })}
              aria-label={`${u.role === 'admin' ? 'Rebaixar' : 'Promover'} ${u.nickname}`}
            >
              {u.role === 'admin' ? 'Rebaixar' : 'Promover a admin'}
            </Button>
            <Button
              size="sm"
              variant={u.bannedAt ? 'outline' : 'danger-outline'}
              icon={u.bannedAt ? Undo2 : Ban}
              disabled={isMe}
              title={isMe ? 'Você não pode banir a si mesmo' : undefined}
              onClick={() => setPending({ kind: 'ban', user: u })}
              aria-label={`${u.bannedAt ? 'Desbanir' : 'Banir'} ${u.nickname}`}
            >
              {u.bannedAt ? 'Desbanir' : 'Banir'}
            </Button>
          </div>
        )
      },
    },
  ]

  const target = pending?.user
  const promoting = pending?.kind === 'role' && target?.role !== 'admin'
  const banning = pending?.kind === 'ban' && !target?.bannedAt

  function confirm() {
    if (!pending || !target) return
    if (target.id === meId) {
      useApp.getState().toast({ kind: 'error', title: 'Ação bloqueada', description: 'Você não pode alterar a sua própria conta.' })
      return
    }
    const ok =
      pending.kind === 'role'
        ? notifyResult(
            useApp.getState().adminSetUserRole(target.id, promoting ? 'admin' : 'player'),
            promoting ? 'Usuário promovido a admin' : 'Admin rebaixado a jogador',
            target.nickname,
          )
        : notifyResult(useApp.getState().adminBanUser(target.id, banning), banning ? 'Usuário banido' : 'Usuário desbanido', target.nickname)
    if (ok) setPending(null)
  }

  return (
    <>
      <PageHeader title="Usuários" description="Promover ou rebaixar admins e banir contas" admin />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput value={search} onChange={setSearch} label="Buscar usuários" placeholder="Buscar por nick, nome ou Steam ID…" wrapperClassName="w-full lg:max-w-sm" />
        <SegmentedControl<UserFilterKey>
          label="Filtrar usuários"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Todos (${counts.all})` },
            { value: 'admins', label: `Admins (${counts.admins})` },
            { value: 'banned', label: `Banidos (${counts.banned})` },
            { value: 'noteam', label: `Sem time (${counts.noteam})` },
          ]}
        />
      </div>

      <Card padding="none" className="overflow-hidden">
        <DataTable
          rows={rows}
          columns={columns}
          getRowKey={(u) => u.id}
          caption="Usuários cadastrados"
          pageSize={25}
          initialSort={{ id: 'user', dir: 'asc' }}
          rowClassName={(u) => (u.bannedAt ? 'opacity-70' : undefined)}
          empty={
            <EmptyState
              icon={search ? UserRound : Users}
              title={search ? 'Nenhum usuário encontrado' : 'Nenhum usuário nesta lista'}
              description={search ? `Nada corresponde a "${search}".` : 'Troque o filtro para ver outros usuários.'}
            />
          }
        />
      </Card>

      <ConfirmDialog
        open={!!pending}
        onClose={() => setPending(null)}
        title={
          pending?.kind === 'role'
            ? promoting
              ? `Promover ${target?.nickname} a admin?`
              : `Rebaixar ${target?.nickname} a jogador?`
            : banning
              ? `Banir ${target?.nickname}?`
              : `Desbanir ${target?.nickname}?`
        }
        description={
          pending?.kind === 'role'
            ? promoting
              ? 'A conta ganha acesso total ao painel admin: campeonatos, disputas, times, usuários e dados do sistema.'
              : 'A conta perde o acesso ao painel admin imediatamente.'
            : banning
              ? 'A conta não poderá se inscrever em campeonatos nem jogar partidas até ser desbanida.'
              : 'A conta volta a poder jogar e se inscrever em campeonatos.'
        }
        confirmLabel={pending?.kind === 'role' ? (promoting ? 'Promover a admin' : 'Rebaixar') : banning ? 'Banir usuário' : 'Desbanir usuário'}
        variant={banning || (pending?.kind === 'role' && !promoting) ? 'danger' : 'primary'}
        icon={pending?.kind === 'role' ? (promoting ? ShieldCheck : ShieldOff) : banning ? Ban : Undo2}
        iconTone={pending?.kind === 'role' && promoting ? 'admin' : undefined}
        onConfirm={confirm}
      />
    </>
  )
}
