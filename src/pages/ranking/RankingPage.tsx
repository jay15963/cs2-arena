import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { HelpCircle, Crosshair, Trophy, BarChart3 } from 'lucide-react'
import { PageHeader, PodiumTop3, TeamLogo, type PodiumEntry } from '@/components/shared'
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FormTracker,
  ResponsiveSheet,
  SearchInput,
  SegmentedControl,
  Select,
  type DataColumn,
} from '@/components/ui'
import { useActiveSeason, useMyTeam, useRanking, useSeasons, useTeamsById } from '@/store'
import { cn } from '@/lib/cn'
import { DEFAULT_PLACEMENT_POINTS } from '@/lib/labels'
import { formatNumber, formatOrdinal, formatRecord, formatSigned } from '@/lib/format'
import type { Team, TeamRankingRow } from '@/domain/types'

type SortBy = 'points' | 'elo'
type Row = TeamRankingRow & { team: Team; rank: number }

const MY_TEAM_ATTR = 'data-my-team-row'

function PositionChange({ row }: { row: TeamRankingRow }) {
  if (row.previousPosition == null)
    return <span className="rounded bg-info/15 px-1.5 py-0.5 text-[11px] font-semibold uppercase text-info-fg">novo</span>
  const diff = row.previousPosition - row.position
  if (diff === 0) return <span className="text-fg-subtle" aria-label="Sem variação">–</span>
  const up = diff > 0
  return (
    <span className={cn('font-semibold tabular-nums', up ? 'text-win-fg' : 'text-loss-fg')} aria-label={`${up ? 'Subiu' : 'Caiu'} ${Math.abs(diff)} posições`}>
      {up ? '▲' : '▼'} {Math.abs(diff)}
    </span>
  )
}

function EloCell({ row }: { row: TeamRankingRow }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 tabular-nums">
      <span className="font-semibold">{formatNumber(row.elo)}</span>
      {row.eloDelta !== 0 && (
        <span className={cn('text-xs', row.eloDelta > 0 ? 'text-win-fg' : 'text-loss-fg')}>{formatSigned(row.eloDelta)}</span>
      )}
    </span>
  )
}

export default function RankingPage() {
  const seasons = useSeasons()
  const active = useActiveSeason()
  const [seasonId, setSeasonId] = useState<string>(active?.id ?? 'all')
  const ranking = useRanking(seasonId)
  const teams = useTeamsById()
  const myTeam = useMyTeam()
  const [sortBy, setSortBy] = useState<SortBy>('points')
  const [search, setSearch] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)

  const rows = useMemo<Row[]>(() => {
    const withTeam = ranking.filter((r) => teams[r.teamId]).map((r) => ({ ...r, team: teams[r.teamId]!, rank: r.position }))
    if (sortBy === 'elo') {
      withTeam.sort((a, b) => b.elo - a.elo || a.position - b.position)
      withTeam.forEach((r, i) => (r.rank = i + 1))
    }
    return withTeam
  }, [ranking, teams, sortBy])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => r.team.name.toLowerCase().includes(q) || r.team.tag.toLowerCase().includes(q))
  }, [rows, search])

  const myRow = myTeam ? rows.find((r) => r.teamId === myTeam.id) : undefined

  const podium: PodiumEntry[] = rows.slice(0, 3).map((r) => ({
    id: r.teamId,
    place: r.rank as 1 | 2 | 3,
    team: r.team,
    value: sortBy === 'points' ? `${formatNumber(r.points)} pts` : `Elo ${formatNumber(r.elo)}`,
    detail: sortBy === 'points' ? `Elo ${formatNumber(r.elo)} · ${formatRecord(r.wins, r.losses)}` : `${formatNumber(r.points)} pts · ${formatRecord(r.wins, r.losses)}`,
    to: `/times/${r.teamId}`,
  }))

  const goToMyTeam = () => {
    setSearch('')
    requestAnimationFrame(() => {
      const els = Array.from(document.querySelectorAll<HTMLElement>(`[${MY_TEAM_ATTR}]`))
      const el = els.find((e) => e.offsetParent !== null) ?? els[0]
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const columns: DataColumn<Row>[] = [
    {
      id: 'rank',
      header: '#',
      headerTitle: 'Posição',
      align: 'center',
      cell: (r) => <span className="font-heading text-base font-bold tabular-nums">{r.rank}</span>,
      className: 'w-12',
    },
    {
      id: 'change',
      header: 'Var.',
      headerTitle: 'Variação de posição',
      align: 'center',
      priority: 2,
      cell: (r) => <PositionChange row={r} />,
      className: 'w-16',
    },
    {
      id: 'team',
      header: 'Time',
      rowHeader: true,
      mobile: 'primary',
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-3" {...(r.teamId === myTeam?.id ? { [MY_TEAM_ATTR]: '' } : {})}>
          <TeamLogo team={r.team} size={32} />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-fg">{r.team.name}</span>
            <span className="block text-xs text-fg-muted">
              {r.team.tag}
              {r.teamId === myTeam?.id && <span className="ml-2 font-semibold text-brand-soft">Meu time</span>}
            </span>
          </span>
        </span>
      ),
    },
    {
      id: 'points',
      header: 'Pts',
      headerTitle: 'Pontos da temporada',
      align: 'right',
      mobile: 'trailing',
      cell: (r) => <span className={cn('tabular-nums', sortBy === 'points' ? 'font-bold text-fg' : 'text-fg-muted')}>{formatNumber(r.points)}</span>,
    },
    { id: 'elo', header: 'Elo', align: 'right', cell: (r) => <EloCell row={r} /> },
    {
      id: 'record',
      header: 'V-D',
      headerTitle: 'Vitórias e derrotas',
      align: 'center',
      priority: 2,
      cell: (r) => <span className="tabular-nums">{formatRecord(r.wins, r.losses)}</span>,
    },
    {
      id: 'titles',
      header: 'Títulos',
      align: 'center',
      priority: 3,
      cell: (r) =>
        r.titles ? (
          <span className="inline-flex items-center gap-1 font-semibold text-gold">
            <Trophy className="size-3.5" aria-hidden /> {r.titles}
          </span>
        ) : (
          <span className="text-fg-subtle">–</span>
        ),
    },
    {
      id: 'form',
      header: 'Forma',
      headerTitle: 'Últimos 5 resultados',
      priority: 3,
      cell: (r) => (r.form.length ? <FormTracker results={r.form} /> : <span className="text-fg-subtle">–</span>),
    },
  ]

  const renderMobileRow = (r: Row) => (
    <div className="flex items-center gap-3" {...(r.teamId === myTeam?.id ? { [MY_TEAM_ATTR]: '' } : {})}>
      <div className="flex w-9 flex-col items-center gap-0.5">
        <span className="font-heading text-lg font-bold tabular-nums">{r.rank}</span>
        <span className="text-[11px]">
          <PositionChange row={r} />
        </span>
      </div>
      <TeamLogo team={r.team} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {r.team.name}
          {r.teamId === myTeam?.id && <span className="ml-2 text-xs font-semibold text-brand-soft">Meu time</span>}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
          <EloCell row={r} />
          <span>{formatRecord(r.wins, r.losses)}</span>
          {r.titles > 0 && <span className="text-gold">{r.titles}× campeão</span>}
        </p>
        {r.form.length > 0 && <FormTracker className="mt-1.5" results={r.form} />}
      </div>
      <div className="text-right">
        <p className="font-heading text-base font-bold tabular-nums">{formatNumber(sortBy === 'points' ? r.points : r.elo)}</p>
        <p className="text-[11px] uppercase text-fg-muted">{sortBy === 'points' ? 'pts' : 'Elo'}</p>
      </div>
    </div>
  )

  const seasonOptions = [...seasons.map((s) => ({ value: s.id, label: s.active ? `${s.name} (atual)` : s.name })), { value: 'all', label: 'Todas as temporadas' }]

  return (
    <>
      <PageHeader
        title="Ranking"
        description="Pontos por colocação e Elo dos times na temporada"
        actions={
          <Button variant="ghost" icon={HelpCircle} onClick={() => setHelpOpen(true)}>
            Como funcionam os pontos
          </Button>
        }
      />

      <div className="grid gap-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Select aria-label="Temporada" wrapperClassName="lg:w-64" value={seasonId} onChange={(e) => setSeasonId(e.target.value)} options={seasonOptions} />
          <SegmentedControl<SortBy>
            label="Ordenar ranking por"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'points', label: 'Pontos', icon: BarChart3 },
              { value: 'elo', label: 'Elo', icon: Crosshair },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} label="Buscar time no ranking" placeholder="Buscar time…" wrapperClassName="lg:ml-auto lg:w-64" />
        </div>

        {myTeam && (
          <Card variant="highlight" className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <TeamLogo team={myTeam} size={40} />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Meu time</p>
                <p className="truncate font-semibold">
                  {myTeam.name}
                  {myRow ? (
                    <span className="ml-2 text-fg-muted">
                      {formatOrdinal(myRow.rank)} · {formatNumber(myRow.points)} pts · Elo {formatNumber(myRow.elo)}
                    </span>
                  ) : (
                    <span className="ml-2 text-fg-muted">sem pontuação nesta temporada</span>
                  )}
                </p>
              </div>
            </div>
            {myRow ? (
              <Button variant="outline" onClick={goToMyTeam}>
                Ir para meu time
              </Button>
            ) : (
              <Link to={`/times/${myTeam.id}`} className="text-sm font-semibold text-brand-soft hover:underline">
                Ver página do time
              </Link>
            )}
          </Card>
        )}

        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon={BarChart3}
              title="Ranking ainda vazio"
              description="Os pontos aparecem aqui quando os primeiros campeonatos desta temporada forem finalizados."
            />
          </Card>
        ) : (
          <>
            {!search && rows.length >= 3 && <PodiumTop3 entries={podium} label={sortBy === 'points' ? 'Top 3 em pontos' : 'Top 3 em Elo'} />}
            <DataTable
              key={`${seasonId}-${sortBy}`}
              caption="Ranking de times"
              rows={visible}
              columns={columns}
              getRowKey={(r) => r.teamId}
              rowHref={(r) => `/times/${r.teamId}`}
              rowClassName={(r) => (r.teamId === myTeam?.id ? 'bg-brand/8' : undefined)}
              renderMobileRow={renderMobileRow}
              empty={<EmptyState icon={BarChart3} variant="inline" title="Nenhum time encontrado" description="Tente outro nome ou tag." />}
              legend="Pts pontos · Var. variação desde o último ranking · V-D vitórias e derrotas"
            />
          </>
        )}
      </div>

      <ResponsiveSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Como funcionam os pontos"
        description="Cada campeonato finalizado distribui pontos pela colocação final do time."
        icon={HelpCircle}
      >
        <div className="grid gap-4 text-sm">
          <table className="w-full text-left">
            <caption className="sr-only">Pontos por colocação</caption>
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-fg-muted">
                <th scope="col" className="py-2">Colocação</th>
                <th scope="col" className="py-2 text-right">Pontos</th>
              </tr>
            </thead>
            <tbody>
              {DEFAULT_PLACEMENT_POINTS.map((p) => (
                <tr key={p.from} className="border-b border-line/60">
                  <td className="py-2">
                    {p.to >= 256 ? `${formatOrdinal(p.from)} em diante` : p.from === p.to ? formatOrdinal(p.from) : `${formatOrdinal(p.from)} a ${formatOrdinal(p.to)}`}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{formatNumber(p.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-fg-muted">
            Esta é a tabela padrão; alguns campeonatos podem usar valores próprios, informados na página do campeonato. O ranking ordena por
            pontos e usa o Elo como desempate.
          </p>
          <p className="text-fg-muted">
            O <strong className="text-fg">Elo</strong> começa em 1.000 e muda a cada partida: vencer adversários mais fortes rende mais. Vitórias
            por 2–0 em MD3 valem um pouco mais.
          </p>
        </div>
      </ResponsiveSheet>
    </>
  )
}
