import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Check, Hourglass, ListOrdered, Lock, Users, X } from 'lucide-react'
import type { Registration, RegistrationStatus, Stage, Tournament } from '@/domain/types'
import type { RegistrationEntry } from '@/store/queries'
import { useApp } from '@/store/useApp'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { RegistrationStatusPill } from '@/components/ui/StatusPill'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { formatDateShort, formatNumber } from '@/lib/format'
import { runAction } from './shared'

type Filter = 'pending' | 'approved' | 'waitlist' | 'rejected' | 'all'

const FILTER_LABEL: Record<Filter, string> = {
  pending: 'Pendentes',
  approved: 'Aprovadas',
  waitlist: 'Espera',
  rejected: 'Recusadas',
  all: 'Todas',
}

export function RegistrationsPanel({ t, entries, firstStage }: { t: Tournament; entries: RegistrationEntry[]; firstStage?: Stage }) {
  const [filter, setFilter] = useState<Filter>(() => (entries.some((e) => e.registration.status === 'pending') ? 'pending' : 'approved'))
  const [rejecting, setRejecting] = useState<RegistrationEntry | null>(null)

  const editable = !t.deletedAt && (t.status === 'draft' || t.status === 'registration' || t.status === 'registration_closed')
  const seedsLocked = Boolean(t.deletedAt) || (firstStage ? firstStage.status !== 'pending' : false) || t.status === 'finished' || t.status === 'cancelled'

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { pending: 0, approved: 0, waitlist: 0, rejected: 0, all: entries.length }
    for (const e of entries) if (e.registration.status in c) c[e.registration.status as Filter]++
    return c
  }, [entries])

  const shown = filter === 'all' ? entries : entries.filter((e) => e.registration.status === filter)
  const approved = useMemo(() => entries.filter((e) => e.registration.status === 'approved'), [entries])

  const setStatus = (r: Registration, status: RegistrationStatus, title: string) =>
    runAction(useApp.getState().adminSetRegistrationStatus(r.id, status), title)

  const saveSeeds = (ids: string[], title = 'Seeds atualizados') => runAction(useApp.getState().adminSetSeeds(t.id, ids), title)

  const move = (index: number, delta: number) => {
    const ids = approved.map((e) => e.registration.teamId)
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target]!, ids[index]!]
    saveSeeds(ids)
  }

  const sortByElo = () => {
    const ids = [...approved].sort((a, b) => (b.team?.elo ?? 0) - (a.team?.elo ?? 0)).map((e) => e.registration.teamId)
    saveSeeds(ids, 'Seeds ordenados por ELO')
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader title="Inscrições" as="h2" />
        <SegmentedControl
          label="Filtrar inscrições por status"
          value={filter}
          onChange={setFilter}
          block
          className="mb-4"
          options={(Object.keys(FILTER_LABEL) as Filter[]).map((f) => ({ value: f, label: `${FILTER_LABEL[f]} ${counts[f]}` }))}
        />
        {shown.length === 0 ? (
          <EmptyState variant="inline" icon={Users} title="Nenhuma inscrição aqui" description="Quando os times se inscreverem, eles aparecem nesta lista." />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((e) => {
              const r = e.registration
              return (
                <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <TeamLogo team={e.team} size={40} />
                    <div className="min-w-0">
                      {e.team ? (
                        <Link to={`/times/${e.team.id}`} className="block truncate font-semibold text-fg hover:text-brand-soft">
                          {e.team.name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-fg-muted">Time removido</span>
                      )}
                      <p className="text-xs text-fg-subtle">
                        {e.team && <>ELO {formatNumber(e.team.elo)} · </>}
                        {r.rosterUserIds.length} jogadores · {formatDateShort(r.createdAt)}
                      </p>
                    </div>
                    <RegistrationStatusPill status={r.status} className="ml-auto sm:hidden" />
                  </div>
                  <RegistrationStatusPill status={r.status} className="hidden sm:inline-flex" />
                  {editable && r.status !== 'withdrawn' && (
                    <div className="flex flex-wrap gap-2">
                      {r.status !== 'approved' && (
                        <Button size="sm" variant="success" icon={Check} onClick={() => setStatus(r, 'approved', 'Inscrição aprovada')}>
                          Aprovar
                        </Button>
                      )}
                      {r.status !== 'waitlist' && (
                        <Button size="sm" variant="secondary" icon={Hourglass} onClick={() => setStatus(r, 'waitlist', 'Movida para lista de espera')}>
                          Espera
                        </Button>
                      )}
                      {r.status !== 'rejected' && (
                        <Button size="sm" variant="ghost" icon={X} onClick={() => setRejecting(e)}>
                          Rejeitar
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card className="min-w-0">
        <CardHeader
          title="Seeds"
          as="h2"
          action={
            !seedsLocked && approved.length > 1 ? (
              <Button size="sm" variant="ghost" icon={ListOrdered} onClick={sortByElo}>
                Ordenar por ELO
              </Button>
            ) : undefined
          }
        />
        {seedsLocked && (
          <p className="mb-3 flex items-center gap-2 text-sm text-fg-muted">
            <Lock className="size-4" aria-hidden /> O primeiro estágio já foi gerado: os seeds estão travados.
          </p>
        )}
        {approved.length === 0 ? (
          <EmptyState variant="inline" icon={ListOrdered} title="Sem times aprovados" description="Aprove inscrições para definir a ordem dos seeds." />
        ) : (
          <ol className="flex flex-col gap-1.5">
            {approved.map((e, i) => (
              <li key={e.registration.id} className="flex items-center gap-3 rounded-xl bg-white/3 px-3 py-2">
                <span className="w-6 text-center font-heading text-sm font-bold tabular-nums text-fg-muted">{i + 1}</span>
                <TeamLogo team={e.team} size={24} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{e.team?.name ?? 'Time removido'}</span>
                <span className="hidden text-xs tabular-nums text-fg-subtle sm:inline">{e.team ? formatNumber(e.team.elo) : ''}</span>
                {!seedsLocked && (
                  <span className="flex gap-1">
                    <IconButton label={`Subir ${e.team?.name ?? 'time'}`} icon={ArrowUp} size="sm" disabled={i === 0} onClick={() => move(i, -1)} />
                    <IconButton
                      label={`Descer ${e.team?.name ?? 'time'}`}
                      icon={ArrowDown}
                      size="sm"
                      disabled={i === approved.length - 1}
                      onClick={() => move(i, 1)}
                    />
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <ConfirmDialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        onConfirm={() => {
          const e = rejecting
          setRejecting(null)
          if (e) setStatus(e.registration, 'rejected', 'Inscrição recusada')
        }}
        title={`Recusar ${rejecting?.team?.name ?? 'inscrição'}?`}
        description="O capitão é avisado e o time deixa de ocupar vaga neste campeonato."
        confirmLabel="Recusar inscrição"
        icon={X}
      />
    </div>
  )
}
