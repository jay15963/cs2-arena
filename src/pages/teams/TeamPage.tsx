import { useState } from 'react'
import { useParams } from 'react-router'
import { Ban, CalendarDays, Crown, MapPin, Settings, ShieldOff, TrendingDown, TrendingUp, UserPlus, Users, X } from 'lucide-react'
import { TeamLogo } from '@/components/shared'
import { usePageMeta } from '@/components/layout'
import { Button, ButtonLink, Card, EmptyState, Field, ResponsiveSheet, StatusPill, TabPanel, Tabs, Textarea } from '@/components/ui'
import { formatDateLong, formatDateShort, formatNumber, formatOrdinal, formatSigned, teamColor } from '@/lib'
import { useApp } from '@/store/useApp'
import {
  useCurrentUser,
  useIsAdmin,
  useIsCaptain,
  useMyJoinRequests,
  useTeam,
  useTeamHistory,
  useTeamTitles,
  useTeamTournaments,
  useUser,
} from '@/store/selectors'
import { useRankingByTeam } from '@/features/team/teamDirectory'
import { TeamMatches, TeamOverview, TeamRoster, TeamTitles, TeamTournaments } from '@/features/team/TeamTabs'

type TabKey = 'geral' | 'elenco' | 'titulos' | 'partidas' | 'campeonatos'

export default function TeamPage() {
  const { id } = useParams()
  const team = useTeam(id)
  const captain = useUser(team?.captainId)
  const me = useCurrentUser()
  const isAdmin = useIsAdmin()
  const isCaptain = useIsCaptain(team?.id ?? '__none__')
  const ranking = useRankingByTeam()
  const myRequests = useMyJoinRequests()
  const titles = useTeamTitles(team?.id)
  const history = useTeamHistory(team?.id)
  const tournaments = useTeamTournaments(team?.id)
  const [tab, setTab] = useState<TabKey>('geral')
  const [requestOpen, setRequestOpen] = useState(false)
  const [message, setMessage] = useState('')

  usePageMeta({
    title: team?.name ?? 'Time',
    hero: !!team,
    back: '/times',
    avatar: team ? <TeamLogo team={team} size={36} /> : undefined,
  })

  if (!team) {
    return (
      <EmptyState
        variant="page"
        icon={Users}
        title="Time não encontrado"
        description="O link pode estar errado ou o time não existe mais."
        actions={<ButtonLink to="/times">Ver todos os times</ButtonLink>}
      />
    )
  }

  const rank = ranking[team.id]
  const color = teamColor(team.color, team.id)
  const inactive = !!(team.bannedAt || team.disbandedAt)
  const pendingRequest = myRequests.find((r) => r.teamId === team.id && r.status === 'pending')
  const canManage = (isCaptain || isAdmin) && !team.disbandedAt
  const canRequest = !!me && !me.teamId && !me.bannedAt && !inactive
  const rankMove = rank?.previousPosition != null ? rank.previousPosition - rank.position : 0

  const toast = useApp.getState().toast
  const sendRequest = () => {
    const res = useApp.getState().requestToJoin(team.id, message.trim() || undefined)
    if (res.ok) {
      toast({ kind: 'success', title: 'Pedido enviado', description: `O capitão do ${team.name} vai avaliar seu pedido.` })
      setRequestOpen(false)
      setMessage('')
    } else toast({ kind: 'error', title: 'Não foi possível enviar o pedido', description: res.error })
  }
  const cancelRequest = () => {
    if (!pendingRequest) return
    const res = useApp.getState().cancelJoinRequest(pendingRequest.id)
    if (res.ok) toast({ kind: 'success', title: 'Pedido cancelado' })
    else toast({ kind: 'error', title: 'Não foi possível cancelar', description: res.error })
  }

  const actions = (
    <>
      {canManage && (
        <ButtonLink to={`/times/${team.id}/gerenciar`} variant="primary" icon={Settings}>
          Gerenciar
        </ButtonLink>
      )}
      {canRequest &&
        (pendingRequest ? (
          <Button variant="secondary" icon={X} onClick={cancelRequest}>
            Cancelar pedido
          </Button>
        ) : (
          <Button variant="primary" icon={UserPlus} onClick={() => setRequestOpen(true)}>
            Pedir para entrar
          </Button>
        ))}
    </>
  )

  return (
    <>
      <section aria-labelledby="team-hero" className="relative -mx-(--gutter) -mt-4 mb-6 overflow-hidden md:mx-0 md:mt-0 md:rounded-2xl">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: `linear-gradient(120deg, ${color}cc 0%, ${color}40 45%, transparent 100%)` }}
        />
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-bg via-bg/60 to-transparent" />
        <div className="relative flex flex-col gap-5 px-(--gutter) pt-10 pb-5 md:flex-row md:items-end md:px-6 md:pt-16 md:pb-6">
          <TeamLogo team={team} size={96} ring className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 id="team-hero" data-page-hero tabIndex={-1} className="min-w-0 font-heading text-3xl font-bold break-words outline-none md:text-4xl">
                {team.name}
              </h1>
              <span className="font-score text-lg text-fg-muted">[{team.tag}]</span>
              {team.bannedAt && <StatusPill label="Suspenso" tone="loss" icon={Ban} />}
              {team.disbandedAt && <StatusPill label="Dissolvido" tone="neutral" icon={ShieldOff} />}
            </div>
            <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
              {team.state && (
                <div className="inline-flex items-center gap-1">
                  <dt className="sr-only">Estado</dt>
                  <MapPin className="size-4" aria-hidden />
                  <dd>{team.state}</dd>
                </div>
              )}
              {captain && (
                <div className="inline-flex items-center gap-1">
                  <dt className="inline-flex items-center gap-1">
                    <Crown className="size-4 text-gold" aria-hidden />
                    Capitão:
                  </dt>
                  <dd className="font-medium text-fg">{captain.nickname}</dd>
                </div>
              )}
              <div className="inline-flex items-center gap-1">
                <dt className="inline-flex items-center gap-1">
                  <CalendarDays className="size-4" aria-hidden />
                  Fundado em
                </dt>
                <dd>{formatDateShort(team.createdAt)}</dd>
              </div>
            </dl>
            {team.bio && <p className="mt-2 max-w-prose text-sm text-fg-muted">{team.bio}</p>}
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <div className="flex gap-3">
              <Card padding="none" className="px-4 py-2 text-center">
                <div className="font-score text-2xl leading-none font-bold">{formatNumber(team.elo)}</div>
                <div className="mt-1 text-[11px] tracking-wide text-fg-subtle uppercase">
                  Elo
                  {rank && rank.eloDelta !== 0 && (
                    <span className={rank.eloDelta > 0 ? 'ms-1 text-win-fg' : 'ms-1 text-loss-fg'}>{formatSigned(rank.eloDelta)}</span>
                  )}
                </div>
              </Card>
              {rank && (
                <Card padding="none" className="px-4 py-2 text-center">
                  <div className="flex items-center justify-center gap-1 font-score text-2xl leading-none font-bold">
                    {formatOrdinal(rank.position)}
                    {rankMove > 0 && <TrendingUp className="size-4 text-win-fg" aria-label={`Subiu ${rankMove}`} />}
                    {rankMove < 0 && <TrendingDown className="size-4 text-loss-fg" aria-label={`Caiu ${-rankMove}`} />}
                  </div>
                  <div className="mt-1 text-[11px] tracking-wide text-fg-subtle uppercase">Ranking</div>
                </Card>
              )}
            </div>
            <div className="flex flex-wrap gap-2">{actions}</div>
          </div>
        </div>
      </section>

      {inactive && (
        <div role="status" className="mb-5 flex items-start gap-3 rounded-xl bg-loss/10 p-4 text-sm ring-1 ring-inset ring-loss/25">
          {team.bannedAt ? <Ban className="mt-0.5 size-5 shrink-0 text-loss-fg" aria-hidden /> : <ShieldOff className="mt-0.5 size-5 shrink-0 text-fg-muted" aria-hidden />}
          <p>
            {team.bannedAt
              ? `Este time está suspenso desde ${formatDateLong(team.bannedAt)} e não pode disputar campeonatos.`
              : `Este time foi dissolvido em ${formatDateLong(team.disbandedAt!)}. O histórico continua disponível.`}
          </p>
        </div>
      )}

      <Tabs
        idPrefix="time"
        label="Seções do time"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'geral', label: 'Visão geral' },
          { value: 'elenco', label: 'Elenco', count: team.members.length },
          { value: 'titulos', label: 'Títulos', count: titles.length },
          { value: 'partidas', label: 'Partidas', count: history.length },
          { value: 'campeonatos', label: 'Campeonatos', count: tournaments.length },
        ]}
      />
      <TabPanel idPrefix="time" value="geral" active={tab === 'geral'} className="py-4">
        <TeamOverview team={team} onShowTitles={() => setTab('titulos')} />
      </TabPanel>
      <TabPanel idPrefix="time" value="elenco" active={tab === 'elenco'} className="py-4">
        <TeamRoster team={team} />
      </TabPanel>
      <TabPanel idPrefix="time" value="titulos" active={tab === 'titulos'} className="py-4">
        <TeamTitles team={team} />
      </TabPanel>
      <TabPanel idPrefix="time" value="partidas" active={tab === 'partidas'} className="py-4">
        <TeamMatches team={team} />
      </TabPanel>
      <TabPanel idPrefix="time" value="campeonatos" active={tab === 'campeonatos'} className="py-4">
        <TeamTournaments team={team} />
      </TabPanel>

      <ResponsiveSheet
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title={`Pedir para entrar no ${team.name}`}
        description="O capitão recebe uma notificação e pode aceitar ou recusar."
        icon={UserPlus}
        dirty={message.trim().length > 0}
        onSubmit={(e) => {
          e.preventDefault()
          sendRequest()
        }}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setRequestOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Enviar pedido
            </Button>
          </>
        }
      >
        <Field label="Mensagem para o capitão" optional hint="Conte sua função, nível e disponibilidade.">
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} showCount rows={4} />
        </Field>
      </ResponsiveSheet>
    </>
  )
}
