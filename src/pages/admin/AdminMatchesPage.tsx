import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Swords } from 'lucide-react'
import type { MatchStatus } from '@/domain/types'
import { Button, Card, EmptyState, Field, SearchInput, Select } from '@/components/ui'
import { PageHeader, StatusFilterChips } from '@/components/shared'
import { useMatch, useMatchesOf, useTeamsById, useTournaments } from '@/store/selectors'
import { useApp } from '@/store/useApp'
import { AdminMatchRow } from '@/features/admin-ops/AdminMatchRow'
import { MatchAdminSheet } from '@/features/admin-ops/MatchAdminSheet'

type StatusFilter = 'all' | 'action' | 'upcoming' | 'closed'

const STATUS_GROUPS: Record<Exclude<StatusFilter, 'all'>, MatchStatus[]> = {
  action: ['checkin', 'ready', 'awaiting_confirmation', 'disputed'],
  upcoming: ['pending', 'scheduled'],
  closed: ['finished', 'walkover', 'cancelled'],
}

const PAGE = 40

function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export default function AdminMatchesPage() {
  const [params, setParams] = useSearchParams()
  const [tournamentId, setTournamentId] = useState('')
  const [status, setStatus] = useState<StatusFilter>('action')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const tournaments = useTournaments()
  const tournamentsById = useApp((s) => s.db.tournaments)
  const teams = useTeamsById()
  const all = useMatchesOf(tournamentId ? { tournamentId } : {})

  const counts = useMemo(() => {
    const c = { all: all.length, action: 0, upcoming: 0, closed: 0 }
    for (const m of all)
      for (const k of ['action', 'upcoming', 'closed'] as const) if (STATUS_GROUPS[k].includes(m.status)) c[k]++
    return c
  }, [all])

  const filtered = useMemo(() => {
    const needle = normalize(search.trim())
    return all.filter((m) => {
      if (status !== 'all' && !STATUS_GROUPS[status].includes(m.status)) return false
      if (!needle) return true
      const names = [m.teamAId, m.teamBId]
        .map((id) => (id ? teams[id] : undefined))
        .map((t) => (t ? `${t.name} ${t.tag}` : ''))
        .join(' ')
      return normalize(names).includes(needle)
    })
  }, [all, status, search, teams])

  const openId = params.get('match')
  const openMatch = useMatch(openId)
  const setOpen = (id: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (id) next.set('match', id)
        else next.delete('match')
        return next
      },
      { replace: true },
    )

  const visible = filtered.slice(0, limit)

  return (
    <>
      <PageHeader title="Partidas" description="Resultados, W.O. e reagendamentos" admin />

      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:items-end">
        <Field label="Campeonato">
          <Select
            value={tournamentId}
            onChange={(e) => {
              setTournamentId(e.target.value)
              setLimit(PAGE)
            }}
            options={[{ value: '', label: 'Todos os campeonatos' }, ...tournaments.map((t) => ({ value: t.id, label: t.name }))]}
          />
        </Field>
        <Field label="Buscar por time" labelHidden>
          <SearchInput value={search} onChange={setSearch} label="Buscar por time" placeholder="Buscar por nome ou tag do time…" />
        </Field>
      </div>

      <StatusFilterChips
        className="mb-4"
        label="Filtrar por status"
        value={status}
        onChange={(v) => {
          setStatus(v)
          setLimit(PAGE)
        }}
        options={[
          { value: 'action', label: 'Em andamento', count: counts.action },
          { value: 'upcoming', label: 'Próximas', count: counts.upcoming },
          { value: 'closed', label: 'Encerradas', count: counts.closed },
          { value: 'all', label: 'Todas', count: counts.all },
        ]}
      />

      <Card padding="none">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Swords}
            title="Nenhuma partida encontrada"
            description="Ajuste o campeonato, o status ou a busca para ver outras partidas."
          />
        ) : (
          <>
            <p className="border-b border-line px-4 py-2.5 text-2xs text-fg-subtle">
              {filtered.length} {filtered.length === 1 ? 'partida' : 'partidas'}
            </p>
            <ul className="divide-y divide-line">
              {visible.map((m) => (
                <AdminMatchRow
                  key={m.id}
                  match={m}
                  teamA={m.teamAId ? teams[m.teamAId] : undefined}
                  teamB={m.teamBId ? teams[m.teamBId] : undefined}
                  tournament={tournamentsById[m.tournamentId]}
                  onManage={() => setOpen(m.id)}
                />
              ))}
            </ul>
            {filtered.length > limit && (
              <div className="border-t border-line p-3">
                <Button variant="ghost" block onClick={() => setLimit((l) => l + PAGE)}>
                  Mostrar mais ({filtered.length - limit})
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <MatchAdminSheet match={openMatch} open={!!openMatch} onClose={() => setOpen(null)} />
    </>
  )
}
