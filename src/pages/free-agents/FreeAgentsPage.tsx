import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Check, Clock, Mail, Megaphone, SearchX, UserPlus, Users, X } from 'lucide-react'
import type { FreeAgentPost, ID, PlayerPosition } from '@/domain/types'
import { useApp } from '@/store/useApp'
import {
  useCurrentUser,
  useFreeAgentPosts,
  useIsCaptain,
  useMyInvites,
  useMyJoinRequests,
  useMyTeam,
  useTeamsById,
  useUsersById,
} from '@/store/selectors'
import { PageHeader, SectionHeader } from '@/components/shared/PageHeader'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { PositionBadges } from '@/components/shared/PositionBadges'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs, TabPanel } from '@/components/ui/Tabs'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusPill } from '@/components/ui/StatusPill'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { GcChip, YouChip } from '@/components/ui/Badge'
import { Select } from '@/components/ui/forms'
import { BRAZIL_STATES, POSITIONS, freeAgentKindLabel, positionLabel } from '@/lib/labels'
import { formatRelative } from '@/lib/format'
import { GC_LEVEL_OPTIONS, InviteSheet, JoinRequestSheet, PostSheet, notify } from '@/features/roster/shared'

type Kind = FreeAgentPost['kind']

export default function FreeAgentsPage() {
  const me = useCurrentUser()
  const myTeam = useMyTeam()
  const isCaptain = useIsCaptain()
  const usersById = useUsersById()
  const teamsById = useTeamsById()
  const myInvites = useMyInvites()
  const myRequests = useMyJoinRequests()

  const [tab, setTab] = useState<Kind>('lft')
  const [position, setPosition] = useState<PlayerPosition | ''>('')
  const [minGc, setMinGc] = useState('')
  const [uf, setUf] = useState('')

  const filter = { position: position || undefined, minGcLevel: minGc ? Number(minGc) : undefined }
  const lftAll = useFreeAgentPosts({ ...filter, kind: 'lft' })
  const lfpAll = useFreeAgentPosts({ ...filter, kind: 'lfp' })
  const allMine = useFreeAgentPosts({})
  const myPosts = allMine.filter((p) => p.userId === me?.id || (p.kind === 'lfp' && myTeam && p.teamId === myTeam.id))

  const byUf = (p: FreeAgentPost) => {
    if (!uf) return true
    const st = p.kind === 'lft' ? usersById[p.userId]?.state : p.teamId ? teamsById[p.teamId]?.state : undefined
    return st === uf
  }
  const lft = lftAll.filter(byUf)
  const lfp = lfpAll.filter(byUf)

  const [inviteUser, setInviteUser] = useState<ID | null>(null)
  const [joinTeam, setJoinTeam] = useState<ID | null>(null)
  const [postKind, setPostKind] = useState<Kind | null>(null)
  const [closing, setClosing] = useState<FreeAgentPost | null>(null)

  const freePlayer = !!me && !me.teamId && me.role !== 'admin'
  const canPostLfp = !!myTeam && isCaptain
  const createKind: Kind | null = freePlayer ? 'lft' : canPostLfp ? 'lfp' : null
  const pendingRequestTeams = new Set(myRequests.map((r) => r.teamId))
  const invites = useApp((s) => s.db.invites)
  const pendingInvitesFromMyTeam = useMemo(
    () => new Set(Object.values(invites).filter((i) => i.teamId === myTeam?.id && i.status === 'pending').map((i) => i.userId)),
    [invites, myTeam?.id],
  )

  const hasFilters = !!position || !!minGc || !!uf
  const clearFilters = () => {
    setPosition('')
    setMinGc('')
    setUf('')
  }

  return (
    <>
      <PageHeader
        title="Free agents"
        description="Jogadores procurando time e times recrutando"
        actions={
          createKind && (
            <Button variant="primary" icon={Megaphone} onClick={() => setPostKind(createKind)}>
              Criar anúncio
            </Button>
          )
        }
      />

      <div className="space-y-6">
        {/* Convites recebidos */}
        {myInvites.length > 0 && (
          <section aria-labelledby="convites-recebidos" className="space-y-3">
            <SectionHeader id="convites-recebidos" title="Convites recebidos" count={myInvites.length} />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {myInvites.map((inv) => {
                const team = teamsById[inv.teamId]
                if (!team) return null
                return (
                  <Card key={inv.id} variant="highlight" className="space-y-3">
                    <div className="flex items-center gap-3">
                      <TeamLogo team={team} size={44} />
                      <div className="min-w-0 flex-1">
                        <Link to={`/times/${team.id}`} className="block truncate font-semibold text-fg hover:underline">
                          {team.name}
                        </Link>
                        <p className="text-xs text-fg-muted">
                          Convidado por {usersById[inv.invitedBy]?.nickname ?? 'capitão'} · {formatRelative(inv.createdAt)}
                        </p>
                      </div>
                      <Mail className="size-5 text-brand-soft" aria-hidden />
                    </div>
                    {inv.message && <p className="text-sm text-fg-muted">“{inv.message}”</p>}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        icon={Check}
                        onClick={() => notify(useApp.getState().respondInvite(inv.id, true), 'Convite aceito', `Bem-vindo a ${team.name}!`)}
                      >
                        Aceitar
                      </Button>
                      <Button size="sm" variant="ghost" icon={X} onClick={() => notify(useApp.getState().respondInvite(inv.id, false), 'Convite recusado')}>
                        Recusar
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>
        )}

        {/* Meus anúncios */}
        {myPosts.length > 0 && (
          <section aria-labelledby="meus-anuncios" className="space-y-3">
            <SectionHeader id="meus-anuncios" title="Meus anúncios" count={myPosts.length} />
            <div className="grid gap-3 md:grid-cols-2">
              {myPosts.map((p) => (
                <Card key={p.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <StatusPill label={freeAgentKindLabel[p.kind]} tone={p.kind === 'lft' ? 'info' : 'success'} />
                    <PositionBadges positions={p.positions} />
                    <p className="line-clamp-2 text-sm text-fg-muted">{p.message}</p>
                  </div>
                  <Button size="sm" variant="ghost" icon={X} onClick={() => setClosing(p)}>
                    Encerrar
                  </Button>
                </Card>
              ))}
            </div>
          </section>
        )}

        <Tabs<Kind>
          label="Tipo de anúncio"
          idPrefix="fa"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'lft', label: 'Jogadores procurando time', count: lft.length },
            { value: 'lfp', label: 'Times recrutando', count: lfp.length },
          ]}
        />

        {/* Filtros */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            aria-label="Filtrar por posição"
            value={position}
            onChange={(e) => setPosition(e.target.value as PlayerPosition | '')}
            placeholder="Todas as posições"
            options={POSITIONS.map((p) => ({ value: p, label: positionLabel[p] }))}
          />
          <Select
            aria-label="Filtrar por nível GC mínimo"
            value={minGc}
            onChange={(e) => setMinGc(e.target.value)}
            placeholder="Qualquer nível"
            options={GC_LEVEL_OPTIONS.map((o) => ({ ...o, label: `${o.label} ou mais` }))}
          />
          <Select
            aria-label="Filtrar por estado"
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            placeholder="Todos os estados"
            options={BRAZIL_STATES.map((s) => ({ value: s.uf, label: s.name }))}
          />
        </div>

        <TabPanel idPrefix="fa" value="lft" active={tab === 'lft'}>
          {lft.length === 0 ? (
            <Empty hasFilters={hasFilters} onClear={clearFilters} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lft.map((p) => {
                const u = usersById[p.userId]
                if (!u) return null
                const mine = u.id === me?.id
                const invited = pendingInvitesFromMyTeam.has(u.id)
                return (
                  <Card key={p.id} className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <PlayerAvatar user={u} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link to={`/jogadores/${u.id}`} className="truncate font-semibold text-fg hover:underline">
                            {u.nickname}
                          </Link>
                          {mine && <YouChip />}
                        </div>
                        <p className="text-xs text-fg-muted">
                          {u.state ?? 'BR'} · {formatRelative(p.createdAt)}
                        </p>
                      </div>
                      <GcChip level={u.gcLevel} />
                    </div>
                    <PositionBadges positions={p.positions} />
                    <p className="line-clamp-3 flex-1 text-sm text-fg-muted">{p.message}</p>
                    {p.availability && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-fg-subtle">
                        <Clock className="size-3.5" aria-hidden />
                        {p.availability}
                      </p>
                    )}
                    {canPostLfp && !u.teamId && !mine && (
                      invited ? (
                        <StatusPill label="Convite enviado" tone="info" />
                      ) : (
                        <Button size="sm" variant="outline" icon={UserPlus} onClick={() => setInviteUser(u.id)}>
                          Convidar
                        </Button>
                      )
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </TabPanel>

        <TabPanel idPrefix="fa" value="lfp" active={tab === 'lfp'}>
          {lfp.length === 0 ? (
            <Empty hasFilters={hasFilters} onClear={clearFilters} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lfp.map((p) => {
                const team = p.teamId ? teamsById[p.teamId] : undefined
                if (!team) return null
                const requested = pendingRequestTeams.has(team.id)
                return (
                  <Card key={p.id} className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <TeamLogo team={team} size={48} />
                      <div className="min-w-0 flex-1">
                        <Link to={`/times/${team.id}`} className="block truncate font-semibold text-fg hover:underline">
                          {team.name}
                        </Link>
                        <p className="text-xs text-fg-muted">
                          [{team.tag}] · {team.state ?? 'BR'} · {team.members.length} no elenco
                        </p>
                      </div>
                      {p.minGcLevel ? <GcChip level={p.minGcLevel} min /> : null}
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Procura</p>
                      <PositionBadges positions={p.positions} />
                    </div>
                    <p className="line-clamp-3 flex-1 text-sm text-fg-muted">{p.message}</p>
                    {p.availability && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-fg-subtle">
                        <Clock className="size-3.5" aria-hidden />
                        {p.availability}
                      </p>
                    )}
                    {freePlayer &&
                      (requested ? (
                        <StatusPill label="Pedido enviado" tone="info" />
                      ) : (
                        <Button size="sm" variant="outline" icon={Users} onClick={() => setJoinTeam(team.id)}>
                          Pedir para entrar
                        </Button>
                      ))}
                  </Card>
                )
              })}
            </div>
          )}
        </TabPanel>
      </div>

      {myTeam && inviteUser && (
        <InviteSheet key={inviteUser} open onClose={() => setInviteUser(null)} teamId={myTeam.id} presetUserId={inviteUser} />
      )}
      <JoinRequestSheet open={!!joinTeam} onClose={() => setJoinTeam(null)} teamId={joinTeam} />
      {postKind && (
        <PostSheet
          open
          onClose={() => setPostKind(null)}
          kind={postKind}
          teamId={postKind === 'lfp' ? myTeam?.id : undefined}
          existing={myPosts.find((p) => p.kind === postKind)}
        />
      )}
      <ConfirmDialog
        open={!!closing}
        onClose={() => setClosing(null)}
        onConfirm={() => {
          if (closing) notify(useApp.getState().closeFreeAgentPost(closing.id), 'Anúncio encerrado', 'Ele saiu do mural de free agents.')
          setClosing(null)
        }}
        title="Encerrar anúncio?"
        description="O anúncio deixa de aparecer no mural. Você pode criar outro quando quiser."
        confirmLabel="Encerrar"
        variant="danger"
      />
    </>
  )
}

function Empty({ hasFilters, onClear }: { hasFilters: boolean; onClear: () => void }) {
  return (
    <EmptyState
      icon={SearchX}
      title={hasFilters ? 'Nenhum anúncio com esses filtros' : 'Nenhum anúncio no momento'}
      description={hasFilters ? 'Tente ampliar a busca.' : 'Volte mais tarde ou crie o seu anúncio.'}
      actions={
        hasFilters ? (
          <Button variant="secondary" onClick={onClear}>
            Limpar filtros
          </Button>
        ) : undefined
      }
    />
  )
}
