import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { MapPin, Plus, Trophy, UserPlus, Users } from 'lucide-react'
import { PageHeader, TeamLogo } from '@/components/shared'
import { ButtonLink, Card, EmptyState, SearchInput, Select, SegmentedControl, StatusPill } from '@/components/ui'
import { BRAZIL_STATES, cn, formatNumber, formatOrdinal, teamColor } from '@/lib'
import type { Team, TeamRankingRow } from '@/domain/types'
import { useCurrentUser, useMyTeam, useTeams } from '@/store/selectors'
import { useRankingByTeam, useRecruitingTeamIds, useTitleCounts } from '@/features/team/teamDirectory'

type SortKey = 'elo' | 'name' | 'titles'

export default function TeamsPage() {
  const [search, setSearch] = useState('')
  const [uf, setUf] = useState('')
  const [sort, setSort] = useState<SortKey>('elo')
  const me = useCurrentUser()
  const myTeam = useMyTeam()
  const teams = useTeams({ search, state: uf || undefined, sort: sort === 'name' ? 'name' : 'elo' })
  const titles = useTitleCounts()
  const ranking = useRankingByTeam()
  const recruiting = useRecruitingTeamIds()

  const list = useMemo(() => {
    if (sort !== 'titles') return teams
    return [...teams].sort((a, b) => (titles[b.id] ?? 0) - (titles[a.id] ?? 0) || b.elo - a.elo)
  }, [teams, sort, titles])

  const filtered = search.trim() !== '' || uf !== ''
  const showMine = myTeam && !filtered

  return (
    <>
      <PageHeader
        title="Times"
        description="Diretório de times da comunidade: encontre adversários, rivais e times recrutando."
        actions={
          me && !me.teamId ? (
            <ButtonLink to="/times/novo" variant="primary" icon={Plus}>
              Criar time
            </ButtonLink>
          ) : undefined
        }
      />

      {showMine && (
        <section aria-labelledby="meu-time" className="mb-6">
          <h2 id="meu-time" className="mb-2 text-xs font-semibold tracking-[0.12em] text-fg-subtle uppercase">
            Meu time
          </h2>
          <TeamCard team={myTeam} titles={titles[myTeam.id] ?? 0} rank={ranking[myTeam.id]} recruiting={recruiting.has(myTeam.id)} mine wide />
        </section>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_12rem_auto]">
        <SearchInput value={search} onChange={setSearch} label="Buscar times" placeholder="Buscar por nome ou tag…" />
        <Select
          aria-label="Filtrar por estado"
          value={uf}
          onChange={(e) => setUf(e.target.value)}
          options={[{ value: '', label: 'Todos os estados' }, ...BRAZIL_STATES.map((s) => ({ value: s.uf, label: `${s.uf} · ${s.name}` }))]}
        />
        <SegmentedControl
          label="Ordenar por"
          value={sort}
          onChange={setSort}
          className="sm:col-span-2 lg:col-span-1"
          options={[
            { value: 'elo', label: 'Elo' },
            { value: 'name', label: 'Nome' },
            { value: 'titles', label: 'Títulos' },
          ]}
        />
      </div>

      <p className="mb-3 text-sm text-fg-muted" aria-live="polite">
        {list.length === 1 ? '1 time encontrado' : `${formatNumber(list.length)} times encontrados`}
      </p>

      {list.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nenhum time encontrado"
          description="Ajuste a busca ou o filtro de estado para ver mais times."
          actions={
            filtered ? (
              <button
                type="button"
                className="text-sm font-medium text-brand-soft hover:underline"
                onClick={() => {
                  setSearch('')
                  setUf('')
                }}
              >
                Limpar filtros
              </button>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <li key={t.id} className="min-w-0">
              <TeamCard
                team={t}
                titles={titles[t.id] ?? 0}
                rank={ranking[t.id]}
                recruiting={recruiting.has(t.id)}
                mine={t.id === myTeam?.id}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function TeamCard({
  team,
  titles,
  rank,
  recruiting,
  mine,
  wide,
}: {
  team: Team
  titles: number
  rank?: TeamRankingRow
  recruiting: boolean
  mine?: boolean
  wide?: boolean
}) {
  const color = teamColor(team.color, team.id)
  return (
    <Card variant={mine ? 'highlight' : undefined} padding="none" interactive className="h-full overflow-hidden">
      <div aria-hidden className="h-1 w-full" style={{ background: color }} />
      <div className={cn('flex gap-4 p-4', wide && 'sm:items-center lg:p-5')}>
        <TeamLogo team={team} size={wide ? 64 : 52} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={`/times/${team.id}`}
              className="min-w-0 truncate font-heading text-lg font-bold after:absolute after:inset-0 hover:text-brand-soft"
            >
              {team.name}
            </Link>
            <span className="shrink-0 font-score text-xs text-fg-subtle">[{team.tag}]</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
            {team.state && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden />
                {team.state}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {team.members.length} {team.members.length === 1 ? 'membro' : 'membros'}
            </span>
            {titles > 0 && (
              <span className="inline-flex items-center gap-1 text-gold">
                <Trophy className="size-3.5" aria-hidden />
                {titles} {titles === 1 ? 'título' : 'títulos'}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mine && <StatusPill label="Meu time" tone="brand" />}
            {recruiting && <StatusPill label="Recrutando" tone="success" icon={UserPlus} />}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-score text-xl leading-none font-bold">{formatNumber(team.elo)}</div>
          <div className="mt-0.5 text-[11px] tracking-wide text-fg-subtle uppercase">Elo</div>
          {rank && <div className="mt-2 font-score text-sm text-fg-muted">{formatOrdinal(rank.position)}</div>}
        </div>
      </div>
    </Card>
  )
}
