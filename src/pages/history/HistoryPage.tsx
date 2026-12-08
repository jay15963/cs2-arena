import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Archive, ArchiveRestore, Ban, CalendarDays, ChevronRight, Lock, Medal, Trophy, Users } from 'lucide-react'
import type { Tournament } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { useArchivedTournaments, useFinishedTournaments, useIsAdmin, useSeasons, useTeamsById, useUsersById } from '@/store/selectors'
import { Button, Card, ConfirmDialog, EmptyState, TabPanel, Tabs, Tag, TournamentStatusPill } from '@/components/ui'
import { PageHeader, TeamLogo } from '@/components/shared'
import { cn, formatDateLong, formatDateShort, plural } from '@/lib'

type TabKey = 'finished' | 'archived'

function useTeamCount() {
  const regs = useApp((s) => s.db.registrations)
  return useMemo(() => {
    const counts: Record<string, number> = {}
    for (const r of Object.values(regs)) if (r.status === 'approved') counts[r.tournamentId] = (counts[r.tournamentId] ?? 0) + 1
    return counts
  }, [regs])
}

function Banner({ t, muted }: { t: Tournament; muted?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn('h-1.5 w-full rounded-t-2xl', muted && 'opacity-30 grayscale')}
      style={{ background: `linear-gradient(90deg, ${t.bannerColors[0]}, ${t.bannerColors[1]})` }}
    />
  )
}

function FinishedCard({ t, teamCount }: { t: Tournament; teamCount: number }) {
  const teams = useTeamsById()
  const champion = t.championTeamId ? teams[t.championTeamId] : undefined
  const runnerUpId = t.placements?.find((p) => p.placement === 2)?.teamId
  const runnerUp = runnerUpId ? teams[runnerUpId] : undefined
  const count = teamCount || t.placements?.length || 0
  return (
    <Card padding="none" interactive className="flex flex-col overflow-hidden">
      <Banner t={t} />
      <div className="flex flex-1 flex-col gap-4 p-4 lg:p-5">
        <div className="min-w-0">
          <h3 className="font-heading text-base font-bold text-fg">
            <Link to={`/campeonatos/${t.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-offset-4">
              {t.name}
            </Link>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden />
              {formatDateShort(t.endsAt ?? t.startsAt)}
            </span>
            {count > 0 && (
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5" aria-hidden />
                {plural(count, 'time', 'times')}
              </span>
            )}
          </p>
        </div>
        <dl className="mt-auto flex flex-col gap-2">
          <div className="flex items-center gap-2.5 rounded-xl bg-gold/10 px-3 py-2 ring-1 ring-gold/30">
            <Trophy className="size-4 shrink-0 text-gold" aria-hidden />
            <dt className="sr-only">Campeão</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <TeamLogo team={champion} size={24} />
              <span className="truncate font-semibold text-fg">{champion?.name ?? 'Não definido'}</span>
            </dd>
          </div>
          <div className="flex items-center gap-2.5 px-3">
            <Medal className="size-4 shrink-0 text-fg-muted" aria-hidden />
            <dt className="sr-only">Vice</dt>
            <dd className="flex min-w-0 items-center gap-2 text-sm text-fg-muted">
              <TeamLogo team={runnerUp} size={20} />
              <span className="truncate">{runnerUp?.name ?? 'Vice não registrado'}</span>
            </dd>
          </div>
        </dl>
      </div>
      <ChevronRight className="absolute top-5 right-4 size-4 text-fg-subtle" aria-hidden />
    </Card>
  )
}

function ArchivedCard({ t, onRestore }: { t: Tournament; onRestore?: () => void }) {
  const users = useUsersById()
  const by = t.deletedBy ? users[t.deletedBy] : undefined
  const cancelled = !t.deletedAt
  return (
    <Card padding="none" className="flex flex-col overflow-hidden border border-dashed border-line opacity-90">
      <Banner t={t} muted />
      <div className="flex flex-1 flex-col gap-3 p-4 lg:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="min-w-0 font-heading text-base font-bold text-fg-muted">{t.name}</h3>
          <TournamentStatusPill tournament={t} />
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex flex-wrap gap-x-1.5">
            <dt className="text-fg-subtle">{cancelled ? 'Previsto para' : 'Removida em'}</dt>
            <dd className="text-fg-muted">
              {cancelled ? formatDateLong(t.startsAt) : formatDateLong(t.deletedAt!)}
              {by && !cancelled && ` por ${by.nickname}`}
            </dd>
          </div>
          {!cancelled && (
            <div>
              <dt className="text-fg-subtle">Motivo</dt>
              <dd className="mt-0.5 rounded-lg bg-white/[0.03] px-3 py-2 text-fg-muted ring-1 ring-line">
                {t.deletedReason?.trim() || 'Motivo não informado.'}
              </dd>
            </div>
          )}
        </dl>
        {!cancelled && (
          <div className="mt-auto pt-1">
            {onRestore ? (
              <Button variant="outline" size="sm" icon={ArchiveRestore} onClick={onRestore}>
                Reativar
              </Button>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
                <Lock className="size-3.5" aria-hidden />
                Só a organização pode reativar esta competição.
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

export default function HistoryPage() {
  const [tab, setTab] = useState<TabKey>('finished')
  const finished = useFinishedTournaments()
  const archived = useArchivedTournaments()
  const seasons = useSeasons()
  const isAdmin = useIsAdmin()
  const teamCount = useTeamCount()
  const tournaments = useApp((s) => s.db.tournaments)
  const adminRestoreTournament = useApp((s) => s.adminRestoreTournament)
  const [restoring, setRestoring] = useState<Tournament | null>(null)

  const cancelled = useMemo(
    () =>
      Object.values(tournaments)
        .filter((t) => !t.deletedAt && t.status === 'cancelled')
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
    [tournaments],
  )

  const bySeason = useMemo(() => {
    const groups: { id: string; name: string; list: Tournament[] }[] = []
    for (const s of seasons) {
      const list = finished.filter((t) => t.seasonId === s.id)
      if (list.length) groups.push({ id: s.id, name: s.name, list })
    }
    const orphan = finished.filter((t) => !seasons.some((s) => s.id === t.seasonId))
    if (orphan.length) groups.push({ id: '_other', name: 'Outras competições', list: orphan })
    return groups
  }, [finished, seasons])

  function confirmRestore() {
    if (!restoring) return
    const res = adminRestoreTournament(restoring.id)
    const { toast } = useApp.getState()
    if (res.ok) {
      toast({ kind: 'success', title: 'Competição reativada', description: `${restoring.name} voltou ao status anterior.` })
      setRestoring(null)
    } else toast({ kind: 'error', title: 'Não foi possível reativar', description: res.error })
  }

  return (
    <>
      <PageHeader title="Histórico" description="Competições finalizadas e arquivadas" />

      <Tabs<TabKey>
        label="Histórico de competições"
        idPrefix="historico"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'finished', label: 'Finalizadas', count: finished.length },
          { value: 'archived', label: 'Arquivadas', count: archived.length + cancelled.length },
        ]}
      />

      <TabPanel idPrefix="historico" value="finished" active={tab === 'finished'} className="pt-5">
        {bySeason.length === 0 ? (
          <EmptyState icon={Trophy} title="Nenhuma competição finalizada" description="Os campeões aparecem aqui assim que as competições terminarem." />
        ) : (
          <div className="flex flex-col gap-8">
            {bySeason.map((g) => (
              <section key={g.id} aria-labelledby={`temporada-${g.id}`}>
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h2 id={`temporada-${g.id}`} className="font-heading text-lg font-bold text-fg">
                    {g.name}
                  </h2>
                  <span className="text-xs text-fg-muted">{plural(g.list.length, 'competição', 'competições')}</span>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {g.list.map((t) => (
                    <li key={t.id} className="flex">
                      <FinishedCard t={t} teamCount={teamCount[t.id] ?? 0} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </TabPanel>

      <TabPanel idPrefix="historico" value="archived" active={tab === 'archived'} className="pt-5">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="nao-existem">
            <div className="mb-3">
              <h2 id="nao-existem" className="flex items-center gap-2 font-heading text-lg font-bold text-fg">
                <Archive className="size-5 text-fg-muted" aria-hidden />
                Competições que não existem mais
              </h2>
              <p className="mt-1 text-sm text-fg-muted">Competições removidas pela organização. Ficam registradas aqui por transparência.</p>
            </div>
            {archived.length === 0 ? (
              <EmptyState variant="inline" icon={Archive} title="Nenhuma competição arquivada" />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {archived.map((t) => (
                  <li key={t.id} className="flex [&>*]:flex-1">
                    <ArchivedCard t={t} onRestore={isAdmin ? () => setRestoring(t) : undefined} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="canceladas">
            <h2 id="canceladas" className="mb-3 flex items-center gap-2 font-heading text-lg font-bold text-fg">
              <Ban className="size-5 text-fg-muted" aria-hidden />
              Canceladas
              {cancelled.length > 0 && <Tag size="sm">{cancelled.length}</Tag>}
            </h2>
            {cancelled.length === 0 ? (
              <EmptyState variant="inline" icon={Ban} title="Nenhuma competição cancelada" />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {cancelled.map((t) => (
                  <li key={t.id} className="flex [&>*]:flex-1">
                    <ArchivedCard t={t} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </TabPanel>

      <ConfirmDialog
        open={!!restoring}
        onClose={() => setRestoring(null)}
        onConfirm={confirmRestore}
        title={`Reativar ${restoring?.name ?? 'competição'}?`}
        description="A competição volta ao status anterior e reaparece para todos os jogadores. A ação fica registrada na auditoria."
        confirmLabel="Reativar"
        variant="primary"
        icon={ArchiveRestore}
      />
    </>
  )
}
