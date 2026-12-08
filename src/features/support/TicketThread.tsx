import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ExternalLink, Lock, MessageSquare, Send, Swords, Trophy } from 'lucide-react'
import type { SupportTicket } from '@/domain/types'
import type { Result } from '@/domain/result'
import { useApp } from '@/store/useApp'
import { useMatch, useTeamsById, useTournament, useUsersById } from '@/store/selectors'
import { Button, Card, ConfirmDialog, Tag, TicketStatusPill, Textarea } from '@/components/ui'
import { PlayerAvatar } from '@/components/shared'
import { cn, formatMatchDateTime, formatRelative, ticketCategoryLabel } from '@/lib'

/** Exibe toast de sucesso/erro para o resultado de uma ação do store. */
export function notifyResult(res: Result<unknown>, success: string, description?: string): boolean {
  const { toast } = useApp.getState()
  if (res.ok) toast({ kind: 'success', title: success, description })
  else toast({ kind: 'error', title: 'Não foi possível concluir', description: res.error })
  return res.ok
}

/** Linha de ticket para listas (meus tickets / caixa do admin). */
export function TicketRow({
  ticket,
  active,
  onSelect,
  showAuthor,
}: {
  ticket: SupportTicket
  active?: boolean
  onSelect: () => void
  showAuthor?: boolean
}) {
  const users = useUsersById()
  const author = users[ticket.userId]
  const last = ticket.messages[ticket.messages.length - 1]
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'w-full rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand',
        active ? 'border-brand/60 bg-brand/10' : 'border-line bg-white/[0.02] hover:bg-white/5',
        ticket.status === 'closed' && !active && 'opacity-70',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 truncate font-semibold text-fg">{ticket.subject}</p>
        <TicketStatusPill status={ticket.status} className="shrink-0" />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
        <Tag size="sm">{ticketCategoryLabel[ticket.category]}</Tag>
        {showAuthor && author && (
          <span className="inline-flex items-center gap-1">
            <PlayerAvatar user={author} size={16} />
            {author.nickname}
          </span>
        )}
        <span>Atualizado {formatRelative(ticket.updatedAt)}</span>
      </div>
      {last && <p className="mt-1.5 line-clamp-1 text-sm text-fg-subtle">{last.body}</p>}
    </button>
  )
}

/** Conversa de um ticket em bolhas + resposta + fechar. */
export function TicketThread({ ticket, asAdmin, className }: { ticket: SupportTicket; asAdmin?: boolean; className?: string }) {
  const users = useUsersById()
  const teams = useTeamsById()
  const myId = useApp((s) => s.session.userId)
  const replyTicket = useApp((s) => s.replyTicket)
  const closeTicket = useApp((s) => s.closeTicket)
  const match = useMatch(ticket.relatedMatchId)
  const tournament = useTournament(ticket.relatedTournamentId ?? match?.tournamentId)
  const [body, setBody] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const author = users[ticket.userId]
  const closed = ticket.status === 'closed'

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = body.trim()
    if (!text) return
    if (notifyResult(replyTicket(ticket.id, text), 'Resposta enviada')) setBody('')
  }

  const matchLabel = match
    ? `${teams[match.teamAId ?? '']?.tag ?? 'A definir'} x ${teams[match.teamBId ?? '']?.tag ?? 'A definir'}`
    : null

  return (
    <Card className={cn('flex flex-col gap-4', className)}>
      <header className="flex flex-col gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-bold text-fg break-words">{ticket.subject}</h2>
            <p className="mt-0.5 text-xs text-fg-muted">
              {ticketCategoryLabel[ticket.category]} · aberto {formatRelative(ticket.createdAt)}
              {asAdmin && author ? ` por ${author.nickname}` : ''}
            </p>
          </div>
          <TicketStatusPill status={ticket.status} />
        </div>
        {(match || tournament) && (
          <div className="flex flex-wrap gap-2">
            {match && (
              <Link
                to={`/partidas/${match.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-brand-soft ring-1 ring-line hover:bg-white/10"
              >
                <Swords className="size-3.5" aria-hidden />
                Partida {matchLabel}
                {match.scheduledAt && <span className="font-normal text-fg-muted">· {formatMatchDateTime(match.scheduledAt)}</span>}
                <ExternalLink className="size-3" aria-hidden />
              </Link>
            )}
            {tournament && (
              <Link
                to={`/campeonatos/${tournament.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-fg ring-1 ring-line hover:bg-white/10"
              >
                <Trophy className="size-3.5" aria-hidden />
                {tournament.name}
              </Link>
            )}
          </div>
        )}
      </header>

      <ol className="flex flex-col gap-3" aria-label="Mensagens do ticket">
        {ticket.messages.map((m) => {
          const u = users[m.authorId]
          const fromStaff = u?.role === 'admin'
          const mine = m.authorId === myId
          return (
            <li key={m.id} className={cn('flex gap-2', mine ? 'flex-row-reverse' : 'flex-row')}>
              {u && <PlayerAvatar user={u} size={32} className="mt-1 shrink-0" />}
              <div className={cn('flex max-w-[85%] min-w-0 flex-col', mine ? 'items-end' : 'items-start')}>
                <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
                  <span className="font-semibold text-fg">{u?.nickname ?? 'Usuário removido'}</span>
                  {fromStaff && <Tag size="sm" tone="brand">Organização</Tag>}
                  <time dateTime={m.at}>{formatRelative(m.at)}</time>
                </div>
                <p
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words',
                    mine ? 'rounded-tr-sm bg-brand/15 text-fg ring-1 ring-brand/30' : 'rounded-tl-sm bg-white/6 text-fg ring-1 ring-line',
                  )}
                >
                  {m.body}
                </p>
              </div>
            </li>
          )
        })}
      </ol>

      {closed ? (
        <p className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2.5 text-sm text-fg-muted ring-1 ring-line">
          <Lock className="size-4 shrink-0" aria-hidden />
          Ticket fechado. {asAdmin ? '' : 'Se precisar de mais ajuda, abra um novo ticket.'}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2 border-t border-line pt-4">
          <label htmlFor={`reply-${ticket.id}`} className="text-sm font-semibold text-fg">
            {asAdmin ? 'Responder como organização' : 'Sua resposta'}
          </label>
          <Textarea
            id={`reply-${ticket.id}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Escreva sua mensagem…"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" icon={Lock} onClick={() => setConfirmClose(true)}>
              Fechar ticket
            </Button>
            <Button type="submit" variant="primary" icon={Send} disabled={!body.trim()}>
              Enviar
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={() => {
          if (notifyResult(closeTicket(ticket.id), 'Ticket fechado')) setConfirmClose(false)
        }}
        title="Fechar este ticket?"
        description="A conversa fica arquivada e não aceita novas mensagens."
        confirmLabel="Fechar ticket"
        icon={Lock}
      />
    </Card>
  )
}

export function TicketThreadEmpty() {
  return (
    <Card className="flex min-h-64 flex-col items-center justify-center gap-2 text-center text-fg-muted">
      <MessageSquare className="size-8" aria-hidden />
      <p className="text-sm">Selecione um ticket para ver a conversa.</p>
    </Card>
  )
}
