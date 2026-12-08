import { useMemo, useState } from 'react'
import { ArrowLeft, Inbox } from 'lucide-react'
import type { TicketStatus } from '@/domain/types'
import { useTickets, useUsersById } from '@/store/selectors'
import { Button, EmptyState, SearchInput, SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/components/shared'
import { TicketRow, TicketThread, TicketThreadEmpty } from '@/features/support/TicketThread'

type StatusFilter = TicketStatus | 'all'

export default function AdminSupportPage() {
  const tickets = useTickets('all')
  const users = useUsersById()
  const [status, setStatus] = useState<StatusFilter>('open')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const c = { open: 0, answered: 0, closed: 0 }
    for (const t of tickets) c[t.status]++
    return c
  }, [tickets])

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return tickets.filter(
      (t) =>
        (status === 'all' || t.status === status) &&
        (!needle || `${t.subject} ${users[t.userId]?.nickname ?? ''}`.toLowerCase().includes(needle)),
    )
  }, [tickets, status, search, users])

  const selected = tickets.find((t) => t.id === selectedId) ?? null

  return (
    <>
      <PageHeader title="Suporte" description="Tickets de todos os jogadores" admin />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section aria-label="Caixa de tickets" className={selected ? 'hidden lg:block' : undefined}>
          <div className="mb-3 flex flex-col gap-2">
            <SegmentedControl<StatusFilter>
              label="Filtrar por status"
              block
              value={status}
              onChange={setStatus}
              options={[
                { value: 'open', label: `Abertos (${counts.open})` },
                { value: 'answered', label: `Respondidos (${counts.answered})` },
                { value: 'closed', label: `Fechados (${counts.closed})` },
                { value: 'all', label: 'Todos' },
              ]}
            />
            <SearchInput value={search} onChange={setSearch} label="Buscar tickets" placeholder="Buscar por assunto ou jogador…" />
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={status === 'open' ? 'Caixa zerada' : 'Nenhum ticket aqui'}
              description={status === 'open' ? 'Nenhum ticket aguardando resposta.' : 'Ajuste os filtros para ver outros tickets.'}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((t) => (
                <li key={t.id}>
                  <TicketRow ticket={t} showAuthor active={t.id === selectedId} onSelect={() => setSelectedId(t.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Conversa" className={selected ? undefined : 'hidden lg:block'}>
          {selected ? (
            <div className="lg:sticky lg:top-20">
              <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-2 lg:hidden" onClick={() => setSelectedId(null)}>
                Voltar à caixa
              </Button>
              <TicketThread ticket={selected} asAdmin />
            </div>
          ) : (
            <TicketThreadEmpty />
          )}
        </section>
      </div>
    </>
  )
}
