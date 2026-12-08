import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { Check, Crown, Inbox, Lock, Megaphone, Pencil, ShieldAlert, UserMinus, UserPlus, Users, X } from 'lucide-react'
import type { ID, RosterSlot, User } from '@/domain/types'
import { useApp } from '@/store/useApp'
import {
  useCurrentUserId,
  useFreeAgentPosts,
  useIsAdmin,
  useTeam,
  useTeamInvites,
  useTeamJoinRequests,
  useTeamLock,
  useTeamMembers,
  useUsersById,
} from '@/store/selectors'
import { PageHeader, SectionHeader } from '@/components/shared/PageHeader'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { PositionBadges } from '@/components/shared/PositionBadges'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { StatusPill } from '@/components/ui/StatusPill'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ResponsiveSheet, SheetError } from '@/components/ui/ResponsiveSheet'
import { GcChip } from '@/components/ui/Badge'
import { Field, Input, Select, Textarea } from '@/components/ui/forms'
import { BRAZIL_STATES, ROSTER_LIMITS, rosterSlotLabel, rosterSlotPluralLabel } from '@/lib/labels'
import { formatRelative } from '@/lib/format'
import { InviteSheet, PostSheet, notify } from '@/features/roster/shared'

const SLOTS: RosterSlot[] = ['starter', 'reserve', 'coach']

export default function ManageTeamPage() {
  const { id } = useParams()
  const team = useTeam(id)
  const meId = useCurrentUserId()
  const isAdmin = useIsAdmin()
  const members = useTeamMembers(id)
  const lock = useTeamLock(id)
  const invites = useTeamInvites(id)
  const requests = useTeamJoinRequests(id)
  const usersById = useUsersById()
  const lfpPosts = useFreeAgentPosts({ kind: 'lfp' })
  const post = lfpPosts.find((p) => p.teamId === id)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [postOpen, setPostOpen] = useState(false)
  const [removing, setRemoving] = useState<User | null>(null)
  const [promoting, setPromoting] = useState<User | null>(null)
  const [closingPost, setClosingPost] = useState(false)

  if (!team || team.disbandedAt) {
    return (
      <>
        <PageHeader title="Gerenciar elenco" back="/times" />
        <EmptyState icon={Users} title="Time não encontrado" description="Ele pode ter sido dissolvido ou o link está incorreto." variant="page" />
      </>
    )
  }

  const canManage = isAdmin || team.captainId === meId
  if (!canManage) {
    return (
      <>
        <PageHeader title="Gerenciar elenco" back={`/times/${team.id}`} />
        <EmptyState
          icon={ShieldAlert}
          title="Acesso restrito"
          description="Somente o capitão do time ou um admin pode gerenciar o elenco."
          variant="page"
          actions={
            <Link to={`/times/${team.id}`} className="font-semibold text-brand-soft hover:underline">
              Voltar para o time
            </Link>
          }
        />
      </>
    )
  }

  const counts = SLOTS.reduce(
    (acc, s) => ({ ...acc, [s]: members.filter((m) => m.member.slot === s).length }),
    {} as Record<RosterSlot, number>,
  )
  const locked = !!lock

  const changeSlot = (userId: ID, slot: RosterSlot) => {
    const res = useApp.getState().setMemberSlot(team.id, userId, slot)
    notify(res, 'Posição no elenco atualizada', `Agora como ${rosterSlotLabel[slot].toLowerCase()}.`)
  }

  return (
    <>
      <PageHeader
        title="Gerenciar elenco"
        description={`${team.name} · convites, titulares, reservas e capitania`}
        back={`/times/${team.id}`}
        avatar={<TeamLogo team={team} size={36} />}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Editar time
            </Button>
            {!locked && (
              <Button variant="primary" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                Convidar jogador
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-6">
        {lock && (
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-pending/10 p-4 ring-1 ring-inset ring-pending/40">
            <Lock className="mt-0.5 size-5 shrink-0 text-pending-fg" aria-hidden />
            <div className="min-w-0">
              <p className="font-semibold text-fg">Elenco travado</p>
              <p className="text-sm text-fg-muted">
                O time está disputando{' '}
                <Link to={`/campeonatos/${lock.id}`} className="font-semibold text-brand-soft hover:underline">
                  {lock.name}
                </Link>
                . Até o fim do campeonato não é possível adicionar nem remover jogadores. A capitania ainda pode ser transferida.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Elenco */}
          <section className="space-y-4 lg:col-span-2" aria-labelledby="elenco-titulo">
            <SectionHeader id="elenco-titulo" title="Elenco" count={members.length} />
            <div className="grid grid-cols-3 gap-2">
              {SLOTS.map((s) => (
                <Card key={s} className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{rosterSlotPluralLabel[s]}</p>
                  <p className="font-heading text-2xl font-bold text-fg tabular-nums">
                    {counts[s]}
                    <span className="text-base text-fg-muted">/{ROSTER_LIMITS[s]}</span>
                  </p>
                </Card>
              ))}
            </div>
            {counts.starter < 5 && (
              <p className="text-sm text-fg-muted">São necessários 5 titulares para inscrever o time em campeonatos.</p>
            )}

            <Card padding="none">
              <ul className="divide-y divide-line">
                {members.map(({ member, user, isCaptain }) => (
                  <li key={user.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap lg:p-4">
                    <Link to={`/jogadores/${user.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:bg-white/3">
                      <PlayerAvatar user={user} size={44} captain={isCaptain} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-semibold text-fg">{user.nickname}</span>
                          {isCaptain && <StatusPill label="Capitão" tone="highlight" icon={Crown} />}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          <GcChip level={user.gcLevel} />
                          <PositionBadges positions={user.positions} max={2} />
                        </span>
                      </span>
                    </Link>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <Select
                        aria-label={`Posição de ${user.nickname} no elenco`}
                        value={member.slot}
                        onChange={(e) => changeSlot(user.id, e.target.value as RosterSlot)}
                        wrapperClassName="flex-1 sm:w-36 sm:flex-none"
                        options={SLOTS.map((s) => ({
                          value: s,
                          label: rosterSlotLabel[s],
                          disabled: s !== member.slot && counts[s] >= ROSTER_LIMITS[s],
                        }))}
                      />
                      {!isCaptain && (
                        <>
                          <Button size="sm" variant="ghost" icon={Crown} onClick={() => setPromoting(user)} aria-label={`Tornar ${user.nickname} capitão`}>
                            <span className="hidden xl:inline">Capitão</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={locked ? Lock : UserMinus}
                            disabled={locked}
                            title={locked ? 'Elenco travado durante o campeonato' : undefined}
                            onClick={() => setRemoving(user)}
                            aria-label={`Remover ${user.nickname}`}
                          />
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </section>

          {/* Coluna lateral */}
          <div className="space-y-6">
            <Card>
              <CardHeader title="Pedidos de entrada" action={<StatusPill label={String(requests.length)} tone={requests.length ? 'info' : 'neutral'} />} />
              {requests.length === 0 ? (
                <EmptyState icon={Inbox} title="Nenhum pedido pendente" variant="inline" />
              ) : (
                <ul className="mt-3 space-y-3">
                  {requests.map((r) => {
                    const u = usersById[r.userId]
                    if (!u) return null
                    return (
                      <li key={r.id} className="rounded-xl bg-white/3 p-3 ring-1 ring-line">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar user={u} size={36} />
                          <div className="min-w-0 flex-1">
                            <Link to={`/jogadores/${u.id}`} className="block truncate font-semibold text-fg hover:underline">
                              {u.nickname}
                            </Link>
                            <p className="text-xs text-fg-muted">{formatRelative(r.createdAt)}</p>
                          </div>
                          <GcChip level={u.gcLevel} />
                        </div>
                        {r.message && <p className="mt-2 text-sm text-fg-muted">“{r.message}”</p>}
                        <div className="mt-3 flex gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            icon={Check}
                            disabled={locked}
                            onClick={() => notify(useApp.getState().respondJoinRequest(r.id, true), 'Pedido aceito', `${u.nickname} entrou no elenco.`)}
                          >
                            Aceitar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={X}
                            onClick={() => notify(useApp.getState().respondJoinRequest(r.id, false), 'Pedido recusado')}
                          >
                            Recusar
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Convites enviados" action={<StatusPill label={String(invites.length)} tone="neutral" />} />
              {invites.length === 0 ? (
                <EmptyState icon={UserPlus} title="Nenhum convite pendente" variant="inline" />
              ) : (
                <ul className="mt-3 space-y-2">
                  {invites.map((inv) => {
                    const u = usersById[inv.userId]
                    if (!u) return null
                    return (
                      <li key={inv.id} className="flex items-center gap-3">
                        <PlayerAvatar user={u} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-fg">{u.nickname}</p>
                          <p className="text-xs text-fg-muted">Enviado {formatRelative(inv.createdAt)}</p>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => notify(useApp.getState().cancelInvite(inv.id), 'Convite cancelado')}>
                          Cancelar
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <Card variant={post ? 'highlight' : undefined}>
              <CardHeader title="Anúncio de recrutamento" action={<Megaphone className="size-4 text-fg-muted" aria-hidden />} />
              {post ? (
                <div className="mt-3 space-y-3">
                  <PositionBadges positions={post.positions} />
                  <p className="text-sm text-fg-muted">{post.message}</p>
                  {post.availability && <p className="text-xs text-fg-subtle">Disponibilidade: {post.availability}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setPostOpen(true)}>
                      Editar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setClosingPost(true)}>
                      Encerrar anúncio
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-fg-muted">Publique no mural de free agents as posições que o time procura.</p>
                  <Button size="sm" variant="outline" icon={Megaphone} onClick={() => setPostOpen(true)} disabled={locked}>
                    Criar anúncio
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} teamId={team.id} />
      {postOpen && <PostSheet open onClose={() => setPostOpen(false)} kind="lfp" teamId={team.id} existing={post} />}
      {editOpen && <EditTeamSheet teamId={team.id} onClose={() => setEditOpen(false)} />}

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing && notify(useApp.getState().removeMember(team.id, removing.id), 'Jogador removido', `${removing.nickname} saiu do elenco.`)) setRemoving(null)
        }}
        title={`Remover ${removing?.nickname ?? ''} do time?`}
        description="O jogador sai do elenco e fica no histórico de ex-jogadores. Ele pode ser convidado de novo depois."
        confirmLabel="Remover"
        variant="danger"
        icon={UserMinus}
      />
      <ConfirmDialog
        open={!!promoting}
        onClose={() => setPromoting(null)}
        onConfirm={() => {
          if (promoting && notify(useApp.getState().transferCaptain(team.id, promoting.id), 'Capitania transferida', `${promoting.nickname} agora é o capitão.`))
            setPromoting(null)
        }}
        title={`Transferir capitania para ${promoting?.nickname ?? ''}?`}
        description="O novo capitão passa a gerenciar elenco, inscrições e placares. Você continua no time como jogador."
        confirmLabel="Transferir capitania"
        variant="primary"
        icon={Crown}
      />
      <ConfirmDialog
        open={closingPost}
        onClose={() => setClosingPost(false)}
        onConfirm={() => {
          if (post) notify(useApp.getState().closeFreeAgentPost(post.id), 'Anúncio encerrado')
          setClosingPost(false)
        }}
        title="Encerrar anúncio de recrutamento?"
        description="O anúncio sai do mural de free agents."
        confirmLabel="Encerrar"
        variant="danger"
      />
    </>
  )
}

function EditTeamSheet({ teamId, onClose }: { teamId: ID; onClose: () => void }) {
  const team = useTeam(teamId)
  const [name, setName] = useState(team?.name ?? '')
  const [tag, setTag] = useState(team?.tag ?? '')
  const [color, setColor] = useState(team?.color ?? '#f59e0b')
  const [state, setState] = useState(team?.state ?? '')
  const [bio, setBio] = useState(team?.bio ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const res = useApp.getState().updateTeam(teamId, {
      name: name.trim(),
      tag: tag.trim().toUpperCase(),
      color,
      state: state || undefined,
      bio: bio.trim() || undefined,
    })
    if (!res.ok) return setError(res.error)
    notify(res, 'Time atualizado')
    onClose()
  }

  return (
    <ResponsiveSheet
      open
      onClose={onClose}
      title="Editar time"
      icon={Pencil}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Salvar alterações
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <TeamLogo team={{ ...(team ?? { logoUrl: null }), name, tag: tag || '??', color } as never} size={56} />
          <p className="text-sm text-fg-muted">Pré-visualização do logo gerado a partir da tag e da cor.</p>
        </div>
        <Field label="Nome" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tag" required hint="2 a 5 letras">
            <Input value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} maxLength={5} />
          </Field>
          <Field label="Cor">
            <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 p-1" />
          </Field>
        </div>
        <Field label="Estado" optional>
          <Select value={state} onChange={(e) => setState(e.target.value)} placeholder="Sem estado" options={BRAZIL_STATES.map((s) => ({ value: s.uf, label: s.name }))} />
        </Field>
        <Field label="Bio" optional>
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} showCount rows={3} />
        </Field>
        {error && <SheetError>{error}</SheetError>}
      </div>
    </ResponsiveSheet>
  )
}
