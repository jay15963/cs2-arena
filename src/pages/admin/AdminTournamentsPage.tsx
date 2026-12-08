import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarDays, MapPin, Plus, Settings2, Trophy, Users } from 'lucide-react'
import type { Tournament, TournamentStatus } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { PageHeader } from '@/components/shared/PageHeader'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/forms'
import { TournamentStatusPill } from '@/components/ui/StatusPill'
import { cn } from '@/lib/cn'
import { formatDateShort, plural } from '@/lib/format'
import { tierLabel, tournamentDisplayStatus, tournamentStatusLabel } from '@/lib/labels'
import { normalize, TournamentActionsMenu, useTournamentLifecycle } from '@/features/admin-tournaments/shared'

type StatusFilter = 'all' | TournamentStatus | 'archived'

const FILTERS: StatusFilter[] = ['all', 'draft', 'registration', 'registration_closed', 'ongoing', 'finished', 'cancelled', 'archived']

const ORDER: Record<TournamentStatus | 'archived', number> = {
  ongoing: 0,
  registration: 1,
  registration_closed: 2,
  draft: 3,
  finished: 4,
  cancelled: 5,
  archived: 6,
}

export default function AdminTournamentsPage() {
  const tournaments = useApp((s) => s.db.tournaments)
  const registrations = useApp((s) => s.db.registrations)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')

  const all = useMemo(
    () =>
      Object.values(tournaments).sort(
        (a, b) =>
          ORDER[tournamentDisplayStatus(a)] - ORDER[tournamentDisplayStatus(b)] || b.startsAt.localeCompare(a.startsAt),
      ),
    [tournaments],
  )

  const approvedCount = useMemo(() => {
    const map: Record<string, number> = {}
    for (const r of Object.values(registrations)) if (r.status === 'approved') map[r.tournamentId] = (map[r.tournamentId] ?? 0) + 1
    return map
  }, [registrations])

  const pendingCount = useMemo(() => {
    const map: Record<string, number> = {}
    for (const r of Object.values(registrations)) if (r.status === 'pending') map[r.tournamentId] = (map[r.tournamentId] ?? 0) + 1
    return map
  }, [registrations])

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: all.length, draft: 0, registration: 0, registration_closed: 0, ongoing: 0, finished: 0, cancelled: 0, archived: 0 }
    for (const t of all) c[tournamentDisplayStatus(t)]++
    return c
  }, [all])

  const visible = useMemo(() => {
    const q = normalize(search.trim())
    return all.filter(
      (t) =>
        (filter === 'all' || tournamentDisplayStatus(t) === filter) &&
        (!q || normalize(`${t.name} ${t.tagline ?? ''} ${t.region}`).includes(q)),
    )
  }, [all, filter, search])

  return (
    <>
      <PageHeader
        title="Campeonatos"
        description="Todos os campeonatos, inclusive rascunhos e arquivados"
        admin
        actions={
          <ButtonLink to="/admin/campeonatos/novo" variant="primary" icon={Plus}>
            Novo campeonato
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Buscar campeonatos"
          placeholder="Buscar por nome ou região…"
          wrapperClassName="w-full lg:max-w-sm"
        />
        <div role="group" aria-label="Filtrar por status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0 lg:pb-0">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ring-1 ring-inset transition-colors',
                filter === f ? 'bg-brand/15 text-brand-soft ring-brand/50' : 'text-fg-muted ring-line hover:bg-white/5 hover:text-fg',
              )}
            >
              {f === 'all' ? 'Todos' : tournamentStatusLabel(f)}
              <span className="tabular-nums text-fg-subtle">{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        {visible.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title={all.length === 0 ? 'Nenhum campeonato criado' : 'Nenhum campeonato encontrado'}
            description={all.length === 0 ? 'Crie o primeiro campeonato para abrir inscrições.' : 'Ajuste a busca ou o filtro de status.'}
            actions={
              all.length === 0 ? (
                <ButtonLink to="/admin/campeonatos/novo" variant="primary" icon={Plus}>
                  Novo campeonato
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3 xl:grid-cols-2">
            {visible.map((t) => (
              <li key={t.id}>
                <TournamentRow t={t} approved={approvedCount[t.id] ?? 0} pending={pendingCount[t.id] ?? 0} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

function TournamentRow({ t, approved, pending }: { t: Tournament; approved: number; pending: number }) {
  const { items, dialogs } = useTournamentLifecycle(t, { openAfterDuplicate: false })
  const archived = Boolean(t.deletedAt)
  const manage = `/admin/campeonatos/${t.id}`
  return (
    <Card padding="none" className={cn('flex h-full overflow-hidden', archived && 'opacity-75')}>
      <div aria-hidden className="w-1.5 shrink-0" style={{ background: `linear-gradient(180deg, ${t.bannerColors[0]}, ${t.bannerColors[1]})` }} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <TournamentStatusPill tournament={t} />
              <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{tierLabel[t.tier]}</span>
              {pending > 0 && !archived && (
                <span className="rounded-full bg-amber-400/12 px-2 py-0.5 text-xs font-semibold text-amber-300">
                  {plural(pending, 'inscrição pendente', 'inscrições pendentes')}
                </span>
              )}
            </div>
            <Link to={manage} className="block truncate font-heading text-lg font-bold text-fg hover:text-brand-soft">
              {t.name}
            </Link>
            {t.tagline && <p className="truncate text-sm text-fg-muted">{t.tagline}</p>}
          </div>
          <TournamentActionsMenu items={items} name={t.name} />
        </div>
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Início</dt>
            <CalendarDays className="size-4 text-fg-subtle" aria-hidden />
            <dd>{formatDateShort(t.startsAt)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Times aprovados</dt>
            <Users className="size-4 text-fg-subtle" aria-hidden />
            <dd className="tabular-nums">
              {approved}/{t.maxTeams} times
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Região</dt>
            <MapPin className="size-4 text-fg-subtle" aria-hidden />
            <dd>{t.region}</dd>
          </div>
        </dl>
        {archived && t.deletedReason && <p className="text-xs text-fg-subtle">Arquivado: {t.deletedReason}</p>}
        <div className="mt-auto flex flex-wrap gap-2">
          <ButtonLink to={manage} size="sm" variant="secondary" icon={Settings2}>
            Gerenciar
          </ButtonLink>
          {!archived && (
            <ButtonLink to={`${manage}/editar`} size="sm" variant="ghost">
              Editar
            </ButtonLink>
          )}
        </div>
      </div>
      {dialogs}
    </Card>
  )
}
