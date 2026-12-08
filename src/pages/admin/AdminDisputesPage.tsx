import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Gavel, MousePointerClick } from 'lucide-react'
import type { Dispute } from '@/domain/types'
import { Card, EmptyState, StatusPill, TeamLogo } from '@/components/ui'
import { PageHeader, StatusFilterChips } from '@/components/shared'
import { useDispute, useDisputes, useTeamsById } from '@/store/selectors'
import { useApp } from '@/store/useApp'
import { disputeStatusMeta } from '@/lib/labels'
import { useMediaQuery, MQ, useNow } from '@/lib/hooks'
import { cn } from '@/lib/cn'
import { ageLabel } from '@/features/admin-ops/helpers'
import { DisputeDetail } from '@/features/admin-ops/DisputeDetail'

type Filter = 'active' | 'open' | 'in_review' | 'resolved'

function DisputeItem({ dispute, active, now }: { dispute: Dispute; active: boolean; now: number }) {
  const match = useApp((s) => s.db.matches[dispute.matchId])
  const tournament = useApp((s) => s.db.tournaments[dispute.tournamentId])
  const teams = useTeamsById()
  const a = match?.teamAId ? teams[match.teamAId] : undefined
  const b = match?.teamBId ? teams[match.teamBId] : undefined
  const meta = disputeStatusMeta[dispute.status]
  const hours = (now - new Date(dispute.createdAt).getTime()) / 3_600_000
  const stale = dispute.status !== 'resolved' && hours >= 24
  return (
    <li>
      <Link
        to={`/admin/disputas/${dispute.id}`}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'block px-4 py-3 transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04]',
          active && 'bg-brand/8 shadow-[inset_3px_0_0_var(--color-brand)]',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <StatusPill label={meta.label} tone={meta.tone} icon={meta.icon} />
          <span className={cn('text-2xs tabular-nums', stale ? 'font-semibold text-loss-fg' : 'text-fg-subtle')}>
            {dispute.status === 'resolved' ? 'Resolvida' : `há ${ageLabel(dispute.createdAt, now)}`}
          </span>
        </div>
        <div className="mt-2 flex min-w-0 items-center gap-2">
          <TeamLogo team={a} size={20} />
          <span className="min-w-0 truncate text-sm font-semibold">{a?.tag ?? 'A definir'}</span>
          <span className="text-2xs text-fg-faint">vs</span>
          <span className="min-w-0 truncate text-sm font-semibold">{b?.tag ?? 'A definir'}</span>
          <TeamLogo team={b} size={20} />
        </div>
        <p className="mt-1 truncate text-2xs text-fg-subtle">{[tournament?.name, match?.label].filter(Boolean).join(' · ')}</p>
        <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{dispute.reason}</p>
      </Link>
    </li>
  )
}

export default function AdminDisputesPage() {
  const { id } = useParams()
  const now = useNow(60_000)
  const isDesktop = useMediaQuery(MQ.lg)
  const [filter, setFilter] = useState<Filter>('active')
  const all = useDisputes('all')
  const list = useDisputes(filter)
  const selected = useDispute(id)

  const counts = useMemo(() => {
    const c = { active: 0, open: 0, in_review: 0, resolved: 0 }
    for (const d of all) {
      c[d.status]++
      if (d.status !== 'resolved') c.active++
    }
    return c
  }, [all])

  const showList = isDesktop || !id
  const showDetail = isDesktop || !!id

  return (
    <>
      <PageHeader
        title="Disputas"
        description="Reportes em conflito aguardando decisão"
        admin
        back={id && !isDesktop ? '/admin/disputas' : undefined}
      />

      <div className={cn('grid gap-4', isDesktop && 'grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] items-start')}>
        {showList && (
          <section aria-label="Fila de disputas" className="min-w-0 lg:sticky lg:top-(--sticky-top)">
            <StatusFilterChips
              className="mb-3"
              label="Filtrar disputas"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'active', label: 'Ativas', count: counts.active },
                { value: 'open', label: 'Abertas', count: counts.open },
                { value: 'in_review', label: 'Em análise', count: counts.in_review },
                { value: 'resolved', label: 'Resolvidas', count: counts.resolved },
              ]}
            />
            <Card padding="none" className="overflow-hidden">
              {list.length === 0 ? (
                <EmptyState
                  icon={Gavel}
                  title={filter === 'resolved' ? 'Nenhuma disputa resolvida' : 'Nenhuma disputa pendente'}
                  description={filter === 'resolved' ? 'Decisões aparecem aqui.' : 'Quando os reportes não baterem, a disputa aparece aqui.'}
                />
              ) : (
                <ul className="divide-y divide-line lg:max-h-[calc(100svh-14rem)] lg:overflow-y-auto">
                  {list.map((d) => (
                    <DisputeItem key={d.id} dispute={d} active={d.id === id} now={now} />
                  ))}
                </ul>
              )}
            </Card>
          </section>
        )}

        {showDetail && (
          <section aria-label="Detalhe da disputa" className="min-w-0">
            {!isDesktop && id && (
              <Link to="/admin/disputas" className="mb-3 inline-flex items-center gap-1 text-sm text-brand-soft hover:underline">
                <ArrowLeft className="size-4" aria-hidden /> Voltar à fila
              </Link>
            )}
            {selected ? (
              <DisputeDetail dispute={selected} now={now} />
            ) : (
              <Card>
                <EmptyState
                  icon={id ? Gavel : MousePointerClick}
                  title={id ? 'Disputa não encontrada' : 'Selecione uma disputa'}
                  description={id ? 'Ela pode ter sido removida junto com o campeonato.' : 'Escolha um item da fila para ver os reportes e decidir.'}
                />
              </Card>
            )}
          </section>
        )}
      </div>
    </>
  )
}
