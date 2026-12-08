import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowLeft, CircleHelp, LifeBuoy, Plus } from 'lucide-react'
import type { TicketCategory } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useMatch, useMatchesOf, useMyTeam, useTeamsById, useTickets } from '@/store/selectors'
import { Button, Card, CardHeader, EmptyState, Field, Input, ResponsiveSheet, Select, SheetError, Textarea } from '@/components/ui'
import { PageHeader } from '@/components/shared'
import { TICKET_CATEGORIES, formatMatchDateTime, ticketCategoryLabel } from '@/lib'
import { TicketRow, TicketThread, TicketThreadEmpty, notifyResult } from '@/features/support/TicketThread'

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Como funciona o check-in?',
    a: 'O check-in abre alguns minutos antes de cada partida (o prazo aparece na sala da partida). O capitão ou um titular confirma presença pelo botão "Fazer check-in".',
  },
  {
    q: 'O que é W.O.?',
    a: 'Se um time não fizer check-in até o fechamento da janela, o adversário vence por W.O. Se nenhum dos dois fizer, a organização decide o resultado.',
  },
  {
    q: 'Discordo do placar reportado. E agora?',
    a: 'Na sala da partida, clique em "Contestar" e informe o placar correto com o link da partida. Uma disputa é aberta e a organização analisa as provas.',
  },
  {
    q: 'Onde pego o link da partida?',
    a: 'Após o jogo, copie o link da partida no site da GamersClub (página da partida finalizada) e cole ao reportar o placar.',
  },
]

export default function SupportPage() {
  const tickets = useTickets('mine')
  const [params, setParams] = useSearchParams()
  const presetMatchId = params.get('partida') ?? undefined
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(!!presetMatchId)

  useEffect(() => {
    if (presetMatchId) setSheetOpen(true)
  }, [presetMatchId])

  const selected = tickets.find((t) => t.id === selectedId) ?? null

  function closeSheet() {
    setSheetOpen(false)
    if (presetMatchId) {
      const next = new URLSearchParams(params)
      next.delete('partida')
      setParams(next, { replace: true })
    }
  }

  return (
    <>
      <PageHeader
        title="Suporte"
        description="Fale com a organização sobre partidas, disputas, conta ou time."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setSheetOpen(true)}>
            Abrir ticket
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.9fr)]">
        <section aria-labelledby="meus-tickets" className={selected ? 'hidden lg:block' : undefined}>
          <h2 id="meus-tickets" className="mb-3 font-heading text-sm font-bold tracking-wide text-fg-muted uppercase">
            Meus tickets {tickets.length > 0 && <span className="text-fg-subtle">({tickets.length})</span>}
          </h2>
          {tickets.length === 0 ? (
            <EmptyState
              icon={LifeBuoy}
              title="Nenhum ticket ainda"
              description="Teve algum problema? Abra um ticket e a organização responde por aqui."
              actions={
                <Button variant="primary" icon={Plus} onClick={() => setSheetOpen(true)}>
                  Abrir ticket
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {tickets.map((t) => (
                <li key={t.id}>
                  <TicketRow ticket={t} active={t.id === selectedId} onSelect={() => setSelectedId(t.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Conversa" className={selected ? undefined : 'hidden lg:block'}>
          {selected ? (
            <>
              <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-2 lg:hidden" onClick={() => setSelectedId(null)}>
                Voltar aos tickets
              </Button>
              <TicketThread ticket={selected} />
            </>
          ) : (
            <TicketThreadEmpty />
          )}
        </section>

        <aside className="lg:col-span-2 xl:col-span-1">
          <Card>
            <CardHeader title="Dúvidas frequentes" />
            <div className="mt-3 flex flex-col divide-y divide-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-fg">
                    <CircleHelp className="size-4 shrink-0 text-brand-soft" aria-hidden />
                    {f.q}
                  </summary>
                  <p className="mt-2 pl-6 text-sm text-fg-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </Card>
        </aside>
      </div>

      <OpenTicketSheet
        open={sheetOpen}
        onClose={closeSheet}
        presetMatchId={presetMatchId}
        onCreated={(id) => {
          closeSheet()
          setSelectedId(id)
        }}
      />
    </>
  )
}

function OpenTicketSheet({
  open,
  onClose,
  presetMatchId,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  presetMatchId?: string
  onCreated: (id: string) => void
}) {
  const openTicket = useApp((s) => s.openTicket)
  const me = useCurrentUser()
  const myTeam = useMyTeam()
  const teams = useTeamsById()
  const myMatches = useMatchesOf({ teamId: myTeam?.id ?? '__none__' })
  const presetMatch = useMatch(presetMatchId)
  const [category, setCategory] = useState<TicketCategory>(presetMatchId ? 'match' : 'other')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [matchId, setMatchId] = useState(presetMatchId ?? '')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open && presetMatchId) {
      setMatchId(presetMatchId)
      setCategory('match')
    }
  }, [open, presetMatchId])

  const matchOptions = useMemo(() => {
    const list = myTeam ? [...myMatches] : []
    if (presetMatch && !list.some((m) => m.id === presetMatch.id)) list.unshift(presetMatch)
    return list.map((m) => ({
      value: m.id,
      label: `${teams[m.teamAId ?? '']?.tag ?? 'A definir'} x ${teams[m.teamBId ?? '']?.tag ?? 'A definir'}${
        m.scheduledAt ? ` · ${formatMatchDateTime(m.scheduledAt)}` : ''
      }`,
    }))
  }, [myMatches, myTeam, presetMatch, teams])

  const dirty = subject.trim() !== '' || message.trim() !== ''

  function reset() {
    setSubject('')
    setMessage('')
    setMatchId('')
    setCategory('other')
    setError(null)
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (subject.trim().length < 4) return setError('Informe um assunto com pelo menos 4 caracteres.')
    if (message.trim().length < 10) return setError('Descreva o problema com pelo menos 10 caracteres.')
    const res = openTicket({
      category,
      subject: subject.trim(),
      message: message.trim(),
      relatedMatchId: matchId || undefined,
    })
    if (notifyResult(res, 'Ticket aberto', 'A organização vai responder por aqui.') && res.ok) {
      reset()
      onCreated(res.value)
    } else if (!res.ok) setError(res.error)
  }

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="Abrir ticket"
      description={me ? `Você está abrindo como ${me.nickname}.` : undefined}
      icon={LifeBuoy}
      dirty={dirty}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Enviar ticket
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <SheetError>{error}</SheetError>}
        <Field label="Categoria" required>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as TicketCategory)}
            options={TICKET_CATEGORIES.map((c) => ({ value: c, label: ticketCategoryLabel[c] }))}
          />
        </Field>
        <Field label="Assunto" required>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={80} placeholder="Ex.: Adversário não apareceu no lobby" />
        </Field>
        <Field label="Partida relacionada" optional hint={matchOptions.length === 0 ? 'Nenhuma partida do seu time encontrada.' : undefined}>
          <Select value={matchId} onChange={(e) => setMatchId(e.target.value)} options={[{ value: '', label: 'Nenhuma' }, ...matchOptions]} />
        </Field>
        <Field label="Mensagem" required>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            maxLength={2000}
            showCount
            placeholder="Conte o que aconteceu, com horários e links se tiver."
          />
        </Field>
      </div>
    </ResponsiveSheet>
  )
}
