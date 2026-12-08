import { useMemo, useState } from 'react'
import { CalendarClock, History, Radio, Star, Trophy, UserPlus, Users } from 'lucide-react'
import { PageHeader, SectionHeader, StatusFilterChips, TournamentCard, type StatusFilterOption } from '@/components/shared'
import { ButtonLink, EmptyState, SearchInput, Select, Button } from '@/components/ui'
import { useApp } from '@/store/useApp'
import { useClock, useIsCaptain, useMyTeam, useTournamentPhaseCounts, useTournaments } from '@/store/selectors'
import { getTeamRegistration, tournamentPhase, type TournamentFilter } from '@/store/queries'
import { tierLabel } from '@/lib/labels'
import type { StageFormat, Tournament } from '@/domain/types'

type PhaseFilter = 'all' | 'open' | 'live' | 'upcoming' | 'finished'
type TierFilter = 'all' | Tournament['tier']
type SortKey = NonNullable<TournamentFilter['sort']>

const VISIBLE_PHASES = ['open', 'live', 'upcoming', 'finished'] as const

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'smart', label: 'Relevância' },
  { value: 'start_asc', label: 'Data de início (mais próxima)' },
  { value: 'start_desc', label: 'Data de início (mais distante)' },
  { value: 'recent', label: 'Adicionados recentemente' },
]

const TIER_OPTIONS: { value: TierFilter; label: string }[] = [
  { value: 'all', label: 'Todos os níveis' },
  ...(Object.keys(tierLabel) as Tournament['tier'][]).map((t) => ({ value: t, label: tierLabel[t] })),
]

export default function TournamentsPage() {
  const [phase, setPhase] = useState<PhaseFilter>('all')
  const [tier, setTier] = useState<TierFilter>('all')
  const [sort, setSort] = useState<SortKey>('smart')
  const [search, setSearch] = useState('')

  const now = useClock()
  const counts = useTournamentPhaseCounts()
  const list = useTournaments({
    phase: phase === 'all' ? VISIBLE_PHASES : phase,
    search: search.trim() || undefined,
    sort,
  })
  const stages = useApp((s) => s.db.stages)
  const registrations = useApp((s) => s.db.registrations)
  const myTeam = useMyTeam()
  const isCaptain = useIsCaptain(myTeam?.id)

  const filtered = useMemo(() => (tier === 'all' ? list : list.filter((t) => t.tier === tier)), [list, tier])

  const showFeatured = phase === 'all' && !search.trim() && tier === 'all'
  const featured = useMemo(
    () => (showFeatured ? filtered.filter((t) => t.featured && tournamentPhase(t, now) !== 'finished').slice(0, 2) : []),
    [filtered, showFeatured, now],
  )
  const rest = useMemo(() => filtered.filter((t) => !featured.includes(t)), [filtered, featured])

  const registeredCount = useMemo(() => {
    const map: Record<string, number> = {}
    for (const r of Object.values(registrations)) {
      if (r.status === 'approved' || r.status === 'pending') map[r.tournamentId] = (map[r.tournamentId] ?? 0) + 1
    }
    return map
  }, [registrations])

  const formatsOf = (t: Tournament): StageFormat[] =>
    t.stageIds.map((id) => stages[id]?.format).filter((f): f is StageFormat => !!f)

  const actionFor = (t: Tournament) => {
    if (!myTeam || !isCaptain || tournamentPhase(t, now) !== 'open') return undefined
    if (getTeamRegistration({ registrations }, t.id, myTeam.id)) {
      return (
        <ButtonLink to={`/campeonatos/${t.id}`} variant="secondary" block>
          Time inscrito · ver detalhes
        </ButtonLink>
      )
    }
    return (
      <ButtonLink to={`/campeonatos/${t.id}/inscricao`} variant="primary" icon={UserPlus} block>
        Inscrever time
      </ButtonLink>
    )
  }

  const total = VISIBLE_PHASES.reduce((n, p) => n + counts[p], 0)
  const options: StatusFilterOption<PhaseFilter>[] = [
    { value: 'all', label: 'Todos', count: total },
    { value: 'open', label: 'Inscrições abertas', count: counts.open, icon: UserPlus },
    { value: 'live', label: 'Em andamento', count: counts.live, icon: Radio },
    { value: 'upcoming', label: 'Em breve', count: counts.upcoming, icon: CalendarClock },
    { value: 'finished', label: 'Finalizados', count: counts.finished, icon: Trophy },
  ]

  const hasFilters = phase !== 'all' || tier !== 'all' || !!search.trim()
  const clearFilters = () => {
    setPhase('all')
    setTier('all')
    setSearch('')
  }

  return (
    <>
      <PageHeader
        title="Campeonatos"
        description="Encontre sua próxima competição de CS2: inscreva seu time, acompanhe as chaves e dispute o título."
        actions={
          <ButtonLink to="/historico" variant="ghost" icon={History}>
            Histórico de competições
          </ButtonLink>
        }
      />

      <section aria-label="Filtros" className="mb-6 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            label="Buscar campeonatos"
            placeholder="Buscar por nome ou região…"
            wrapperClassName="md:flex-1"
          />
          <div className="grid grid-cols-2 gap-3 md:flex md:w-auto">
            <Select
              aria-label="Filtrar por nível"
              value={tier}
              onChange={(e) => setTier(e.target.value as TierFilter)}
              options={TIER_OPTIONS}
              wrapperClassName="md:w-48"
            />
            <Select
              aria-label="Ordenar campeonatos"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              options={SORT_OPTIONS}
              wrapperClassName="md:w-60"
            />
          </div>
        </div>
        <StatusFilterChips label="Filtrar campeonatos por status" options={options} value={phase} onChange={setPhase} />
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading" className="mb-8">
          <SectionHeader id="featured-heading" title={<span className="inline-flex items-center gap-2"><Star className="size-4 text-brand" aria-hidden />Em destaque</span>} />
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {featured.map((t) => (
              <TournamentCard
                key={t.id}
                tournament={t}
                formats={formatsOf(t)}
                registeredCount={registeredCount[t.id] ?? 0}
                action={actionFor(t)}
                headingLevel="h2"
              />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="all-heading">
        <SectionHeader id="all-heading" title={featured.length > 0 ? 'Todos os campeonatos' : 'Campeonatos'} count={rest.length} />
        {rest.length === 0 ? (
          <EmptyState
            className="mt-3"
            icon={Users}
            title={hasFilters ? 'Nenhum campeonato encontrado' : 'Nenhum campeonato publicado'}
            description={
              hasFilters
                ? 'Tente outro termo de busca ou remova os filtros aplicados.'
                : 'Assim que a organização publicar novos campeonatos eles aparecem aqui.'
            }
            actions={
              hasFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <ButtonLink to="/historico" variant="secondary" icon={History}>
                  Ver histórico
                </ButtonLink>
              )
            }
          />
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((t) => (
              <TournamentCard
                key={t.id}
                tournament={t}
                formats={formatsOf(t)}
                registeredCount={registeredCount[t.id] ?? 0}
                action={actionFor(t)}
              />
            ))}
          </div>
        )}
      </section>

      <div className="mt-10 flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-fg">Procurando competições antigas?</p>
          <p className="text-sm text-fg-muted">Campeões, colocações e competições arquivadas ficam no histórico.</p>
        </div>
        <ButtonLink to="/historico" variant="outline" icon={History}>
          Abrir histórico
        </ButtonLink>
      </div>
    </>
  )
}
