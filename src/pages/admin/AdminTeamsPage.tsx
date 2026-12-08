import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Ban, Pencil, ShieldCheck, Undo2, Users, UserX, Trash2 } from 'lucide-react'
import type { Team } from '@/domain/types'
import { PageHeader, PlayerAvatar, TeamLogo } from '@/components/shared'
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  ResponsiveSheet,
  SearchInput,
  SegmentedControl,
  Select,
  StatusPill,
  Textarea,
  type DataColumn,
} from '@/components/ui'
import { useApp } from '@/store/useApp'
import { useTeamMembers } from '@/store/selectors'
import { formatDateShort, formatNumber } from '@/lib/format'
import { BRAZIL_STATES, rosterSlotLabel } from '@/lib/labels'
import { notifyResult } from '@/features/admin-people/notify'

type TeamFilterKey = 'active' | 'banned' | 'disbanded' | 'all'

function teamStatus(t: Team) {
  if (t.bannedAt) return <StatusPill label="Banido" tone="loss" icon={Ban} />
  if (t.disbandedAt) return <StatusPill label="Dissolvido" tone="neutral" icon={UserX} />
  return <StatusPill label="Ativo" tone="success" dot="static" />
}

export default function AdminTeamsPage() {
  const teamsById = useApp((s) => s.db.teams)
  const usersById = useApp((s) => s.db.users)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<TeamFilterKey>('active')
  const [membersOf, setMembersOf] = useState<Team | null>(null)
  const [editing, setEditing] = useState<Team | null>(null)
  const [banTarget, setBanTarget] = useState<Team | null>(null)
  const [disbandTarget, setDisbandTarget] = useState<Team | null>(null)

  const all = useMemo(() => Object.values(teamsById), [teamsById])
  const counts = useMemo(
    () => ({
      active: all.filter((t) => !t.bannedAt && !t.disbandedAt).length,
      banned: all.filter((t) => t.bannedAt).length,
      disbanded: all.filter((t) => t.disbandedAt && !t.bannedAt).length,
      all: all.length,
    }),
    [all],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all
      .filter((t) => {
        if (filter === 'active') return !t.bannedAt && !t.disbandedAt
        if (filter === 'banned') return !!t.bannedAt
        if (filter === 'disbanded') return !!t.disbandedAt && !t.bannedAt
        return true
      })
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.tag.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [all, filter, search])

  const columns: DataColumn<Team>[] = [
    {
      id: 'team',
      header: 'Time',
      rowHeader: true,
      mobile: 'primary',
      sortValue: (t) => t.name.toLowerCase(),
      cell: (t) => (
        <div className="flex min-w-0 items-center gap-3">
          <TeamLogo team={t} size={32} />
          <div className="min-w-0">
            <Link to={`/times/${t.id}`} className="block truncate font-semibold hover:text-brand-soft">
              {t.name}
            </Link>
            <span className="text-xs text-fg-subtle">
              [{t.tag}]{t.state ? ` · ${t.state}` : ''}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'captain',
      header: 'Capitão',
      priority: 3,
      mobile: 'secondary',
      cell: (t) => usersById[t.captainId]?.nickname ?? '—',
    },
    {
      id: 'members',
      header: 'Elenco',
      align: 'right',
      priority: 2,
      mobile: 'secondary',
      sortValue: (t) => t.members.length,
      cell: (t) => `${t.members.length} membro${t.members.length === 1 ? '' : 's'}`,
    },
    {
      id: 'elo',
      header: 'Elo',
      align: 'right',
      mobile: 'trailing',
      sortValue: (t) => t.elo,
      cell: (t) => <span className="font-score tabular-nums">{formatNumber(t.elo)}</span>,
    },
    { id: 'status', header: 'Status', priority: 2, mobile: 'secondary', cell: teamStatus },
    {
      id: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      mobile: 'secondary',
      cell: (t) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button size="sm" variant="ghost" icon={Users} onClick={() => setMembersOf(t)} aria-label={`Ver membros de ${t.name}`}>
            Membros
          </Button>
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(t)} aria-label={`Editar ${t.name}`}>
            Editar
          </Button>
          <Button
            size="sm"
            variant={t.bannedAt ? 'outline' : 'danger-outline'}
            icon={t.bannedAt ? Undo2 : Ban}
            onClick={() => setBanTarget(t)}
            aria-label={`${t.bannedAt ? 'Desbanir' : 'Banir'} ${t.name}`}
          >
            {t.bannedAt ? 'Desbanir' : 'Banir'}
          </Button>
          {!t.disbandedAt && (
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDisbandTarget(t)} aria-label={`Dissolver ${t.name}`}>
              Dissolver
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Times" description="Editar, banir e dissolver times" admin />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput value={search} onChange={setSearch} label="Buscar times" placeholder="Buscar por nome ou tag…" wrapperClassName="lg:max-w-sm w-full" />
        <SegmentedControl<TeamFilterKey>
          label="Filtrar times por status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: `Ativos (${counts.active})` },
            { value: 'banned', label: `Banidos (${counts.banned})` },
            { value: 'disbanded', label: `Dissolvidos (${counts.disbanded})` },
            { value: 'all', label: `Todos (${counts.all})` },
          ]}
        />
      </div>

      <Card padding="none" className="overflow-hidden">
        <DataTable
          rows={rows}
          columns={columns}
          getRowKey={(t) => t.id}
          caption="Times cadastrados"
          pageSize={20}
          initialSort={{ id: 'team', dir: 'asc' }}
          rowClassName={(t) => (t.bannedAt ? 'opacity-70' : undefined)}
          empty={
            <EmptyState
              icon={Users}
              title={search ? 'Nenhum time encontrado' : 'Nenhum time nesta lista'}
              description={search ? `Nada corresponde a "${search}". Tente outro nome ou tag.` : 'Troque o filtro para ver outros times.'}
            />
          }
        />
      </Card>

      <MembersSheet team={membersOf} onClose={() => setMembersOf(null)} />
      {editing && <EditTeamSheet team={editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!banTarget}
        onClose={() => setBanTarget(null)}
        title={banTarget?.bannedAt ? `Desbanir ${banTarget?.name}?` : `Banir ${banTarget?.name}?`}
        description={
          banTarget?.bannedAt
            ? 'O time volta a poder se inscrever em campeonatos e aparecer nas listagens.'
            : 'O time não poderá se inscrever em campeonatos nem jogar partidas até ser desbanido. A ação fica registrada na auditoria.'
        }
        confirmLabel={banTarget?.bannedAt ? 'Desbanir time' : 'Banir time'}
        variant={banTarget?.bannedAt ? 'primary' : 'danger'}
        icon={banTarget?.bannedAt ? ShieldCheck : Ban}
        onConfirm={() => {
          if (!banTarget) return
          const banned = !banTarget.bannedAt
          const ok = notifyResult(
            useApp.getState().adminBanTeam(banTarget.id, banned),
            banned ? 'Time banido' : 'Time desbanido',
            banTarget.name,
          )
          if (ok) setBanTarget(null)
        }}
      />

      <ConfirmDialog
        open={!!disbandTarget}
        onClose={() => setDisbandTarget(null)}
        title={`Dissolver ${disbandTarget?.name}?`}
        description="Todos os membros ficam sem time e o time sai das listagens. O histórico de partidas é mantido."
        confirmLabel="Dissolver time"
        icon={Trash2}
        onConfirm={() => {
          if (!disbandTarget) return
          if (notifyResult(useApp.getState().adminDisbandTeam(disbandTarget.id), 'Time dissolvido', disbandTarget.name)) setDisbandTarget(null)
        }}
      />
    </>
  )
}

function MembersSheet({ team, onClose }: { team: Team | null; onClose: () => void }) {
  const members = useTeamMembers(team?.id)
  return (
    <ResponsiveSheet open={!!team} onClose={onClose} title={team ? `Elenco de ${team.name}` : 'Elenco'} description={team ? `${members.length} membro(s)` : undefined}>
      {members.length === 0 ? (
        <EmptyState icon={Users} variant="inline" title="Sem membros" description="Este time não tem jogadores no elenco atual." />
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {members.map(({ member, user, isCaptain }) => (
            <li key={user.id} className="flex items-center gap-3 py-2.5">
              <PlayerAvatar user={user} size={40} captain={isCaptain} />
              <div className="min-w-0 flex-1">
                <Link to={`/jogadores/${user.id}`} onClick={onClose} className="block truncate font-semibold hover:text-brand-soft">
                  {user.nickname}
                </Link>
                <span className="text-xs text-fg-subtle">
                  {rosterSlotLabel[member.slot]} · desde {formatDateShort(member.joinedAt)}
                </span>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                {isCaptain && <StatusPill label="Capitão" tone="highlight" />}
                {user.bannedAt && <StatusPill label="Banido" tone="loss" icon={Ban} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </ResponsiveSheet>
  )
}

function EditTeamSheet({ team, onClose }: { team: Team; onClose: () => void }) {
  const members = useTeamMembers(team.id)
  const [name, setName] = useState(team.name)
  const [tag, setTag] = useState(team.tag)
  const [color, setColor] = useState(team.color)
  const [state, setState] = useState(team.state ?? '')
  const [elo, setElo] = useState(String(team.elo))
  const [captainId, setCaptainId] = useState(team.captainId)
  const [bio, setBio] = useState(team.bio ?? '')
  const [error, setError] = useState<string | null>(null)

  const dirty =
    name !== team.name ||
    tag !== team.tag ||
    color !== team.color ||
    state !== (team.state ?? '') ||
    elo !== String(team.elo) ||
    captainId !== team.captainId ||
    bio !== (team.bio ?? '')

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const eloNum = Number(elo)
    if (!Number.isFinite(eloNum) || eloNum < 0) {
      setError('Informe um Elo válido (número positivo).')
      return
    }
    const result = useApp.getState().adminUpdateTeam(team.id, {
      name: name.trim(),
      tag: tag.trim().toUpperCase(),
      color,
      state: state || undefined,
      elo: Math.round(eloNum),
      captainId,
      bio: bio.trim() || undefined,
    })
    if (result.ok) {
      notifyResult(result, 'Time atualizado', name.trim())
      onClose()
    } else {
      setError(result.error)
    }
  }

  return (
    <ResponsiveSheet
      open
      onClose={onClose}
      dirty={dirty}
      title={`Editar ${team.name}`}
      description="Alterações administrativas ficam registradas na auditoria."
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={!dirty}>
            Salvar alterações
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" required className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={32} data-autofocus />
        </Field>
        <Field label="Tag" required hint="2 a 5 caracteres">
          <Input value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} required minLength={2} maxLength={5} />
        </Field>
        <Field label="Cor">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Cor do time"
              className="h-11 w-14 shrink-0 cursor-pointer rounded-xl bg-transparent"
            />
            <TeamLogo team={{ ...team, name, tag: tag || team.tag, color }} size={40} />
          </div>
        </Field>
        <Field label="Estado" optional>
          <Select
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="Sem estado"
            options={[{ value: '', label: 'Sem estado' }, ...BRAZIL_STATES.map((s) => ({ value: s.uf, label: `${s.uf} · ${s.name}` }))]}
          />
        </Field>
        <Field label="Elo" required>
          <Input type="number" inputMode="numeric" min={0} value={elo} onChange={(e) => setElo(e.target.value)} required />
        </Field>
        <Field label="Capitão" className="sm:col-span-2" hint={members.length === 0 ? 'Time sem membros: não há para quem transferir.' : undefined}>
          <Select
            value={captainId}
            onChange={(e) => setCaptainId(e.target.value)}
            disabled={members.length === 0}
            options={
              members.length
                ? members.map((m) => ({ value: m.user.id, label: m.user.nickname }))
                : [{ value: team.captainId, label: '—' }]
            }
          />
        </Field>
        <Field label="Bio" optional className="sm:col-span-2">
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={280} />
        </Field>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-loss-fg">{error}</p>}
    </ResponsiveSheet>
  )
}
