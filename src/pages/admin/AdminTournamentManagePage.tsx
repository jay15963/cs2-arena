import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { ArchiveRestore, CalendarDays, ExternalLink, Gavel, Pencil, ShieldAlert, Swords, Trophy, Users } from 'lucide-react'
import {
  useClock,
  useDisputes,
  useIsAdmin,
  useMatchesOf,
  useRegistrations,
  useStagesOf,
  useTeamsById,
  useTournament,
} from '@/store/selectors'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { TournamentStatusPill } from '@/components/ui/StatusPill'
import { TabPanel, Tabs } from '@/components/ui/Tabs'
import { formatDateShort } from '@/lib/format'
import { tierLabel } from '@/lib/labels'
import { NextStepCard } from '@/features/admin-tournaments/NextStepCard'
import { RegistrationsPanel } from '@/features/admin-tournaments/RegistrationsPanel'
import { StagesPanel } from '@/features/admin-tournaments/StagesPanel'
import { TournamentActionsMenu, useTournamentLifecycle } from '@/features/admin-tournaments/shared'

type Tab = 'inscricoes' | 'estagios'

export default function AdminTournamentManagePage() {
  const { id } = useParams()
  const t = useTournament(id)
  const isAdmin = useIsAdmin()
  const now = useClock()
  const stages = useStagesOf(id)
  const registrations = useRegistrations(id)
  const matches = useMatchesOf({ tournamentId: id, sort: 'bracket', includeArchived: true })
  const disputes = useDisputes('active')
  const teams = useTeamsById()
  const { items, dialogs, openDialog } = useTournamentLifecycle(t)
  const [tab, setTab] = useState<Tab | null>(null)

  const kpis = useMemo(() => {
    const live = matches.filter((m) => m.status !== 'cancelled')
    return {
      approved: registrations.filter((e) => e.registration.status === 'approved').length,
      pending: registrations.filter((e) => e.registration.status === 'pending').length,
      played: live.filter((m) => m.status === 'finished' || m.status === 'walkover').length,
      total: live.length,
      walkovers: matches.filter((m) => m.status === 'walkover').length,
      disputes: disputes.filter((d) => d.tournamentId === id).length,
    }
  }, [matches, registrations, disputes, id])

  if (!t) {
    return (
      <>
        <PageHeader title="Gerenciar campeonato" admin back="/admin/campeonatos" />
        <EmptyState
          icon={Trophy}
          title="Campeonato não encontrado"
          description="Ele pode ter sido removido ou o link está incorreto."
          actions={<ButtonLink to="/admin/campeonatos">Voltar para campeonatos</ButtonLink>}
        />
      </>
    )
  }

  const activeTab: Tab = tab ?? (t.status === 'ongoing' || t.status === 'finished' ? 'estagios' : 'inscricoes')
  const champion = t.championTeamId ? teams[t.championTeamId] : undefined

  return (
    <>
      <PageHeader
        title={t.name}
        admin
        back="/admin/campeonatos"
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <TournamentStatusPill tournament={t} />
            <span>{tierLabel[t.tier]}</span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" aria-hidden /> {formatDateShort(t.startsAt)}
            </span>
            <span>{t.region}</span>
          </span>
        }
        actions={
          isAdmin ? (
            <div className="flex items-center gap-2">
              <ButtonLink to={`/campeonatos/${t.id}`} variant="ghost" icon={ExternalLink} className="hidden sm:inline-flex">
                Página pública
              </ButtonLink>
              {t.deletedAt ? (
                <Button variant="success" icon={ArchiveRestore} onClick={() => openDialog('restore')}>
                  Reativar
                </Button>
              ) : (
                <ButtonLink to={`/admin/campeonatos/${t.id}/editar`} variant="secondary" icon={Pencil}>
                  Editar
                </ButtonLink>
              )}
              <TournamentActionsMenu items={items} name={t.name} />
            </div>
          ) : undefined
        }
      />

      {isAdmin && (
        <div className="flex flex-col gap-5">
          {t.deletedAt && t.deletedReason && (
            <p className="rounded-xl bg-white/4 px-4 py-3 text-sm text-fg-muted ring-1 ring-inset ring-line">
              Arquivado em {formatDateShort(t.deletedAt)}. Motivo: {t.deletedReason}
            </p>
          )}

          <NextStepCard t={t} stages={stages} matches={matches} approved={kpis.approved} pending={kpis.pending} champion={champion} />

          <StatGrid>
            <StatCard label="Inscritos" icon={Users} value={`${kpis.approved}/${t.maxTeams}`} note={kpis.pending ? `${kpis.pending} em análise` : `mínimo ${t.minTeams}`} />
            <StatCard label="Partidas jogadas" icon={Swords} value={`${kpis.played}/${kpis.total}`} note={kpis.total ? 'decididas / total' : 'chave não gerada'} />
            <StatCard
              label="Disputas abertas"
              icon={Gavel}
              value={kpis.disputes}
              note={kpis.disputes ? <a href="#/admin/disputas" className="text-brand-soft hover:underline">Ver disputas</a> : 'nenhuma pendência'}
            />
            <StatCard label="W.O." icon={ShieldAlert} value={kpis.walkovers} note="partidas por ausência" />
          </StatGrid>

          <div>
            <Tabs
              label="Seções do campeonato"
              idPrefix="admin-camp"
              value={activeTab}
              onChange={setTab}
              items={[
                { value: 'inscricoes', label: 'Inscrições', badge: kpis.pending || undefined },
                { value: 'estagios', label: 'Estágios', count: stages.length },
              ]}
            />
            <TabPanel idPrefix="admin-camp" value="inscricoes" active={activeTab === 'inscricoes'} className="pt-4">
              <RegistrationsPanel t={t} entries={registrations} firstStage={stages[0]} />
            </TabPanel>
            <TabPanel idPrefix="admin-camp" value="estagios" active={activeTab === 'estagios'} className="pt-4">
              <StagesPanel t={t} stages={stages} matches={matches} teams={teams} now={now} />
            </TabPanel>
          </div>
        </div>
      )}
      {dialogs}
    </>
  )
}
