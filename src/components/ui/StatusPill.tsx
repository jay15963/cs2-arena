import type { ReactNode } from 'react'
import { CircleAlert, CircleDot, type LucideIcon } from 'lucide-react'
import type {
  DisputeStatus,
  ID,
  Match,
  RegistrationStatus,
  StandingRow,
  TicketStatus,
  Tournament,
  TournamentStatus,
} from '@/domain/types'
import { cn } from '@/lib/cn'
import { outline as outlineCls, solid as solidCls, tone as toneCls, type Tone } from '@/lib/tones'
import {
  disputeStatusMeta,
  matchStatusMeta,
  registrationStatusMeta,
  standingStatusMeta,
  ticketStatusMeta,
  tournamentDisplayStatus,
  tournamentStatusMeta,
} from '@/lib/labels'
import { deriveMatchState, type MatchUiState } from '@/lib/match'

export type PillDot = 'static' | 'ping' | 'urgent'

export interface StatusPillProps {
  label: ReactNode
  tone?: Tone
  /** Variante sólida (ex.: "Ao vivo"). */
  solid?: keyof typeof solidCls
  /** Contorno pendente ("aguardando o outro time"). */
  outlined?: boolean
  /** Rascunho: tracejado transparente. */
  dashed?: boolean
  icon?: LucideIcon
  dot?: PillDot
  strike?: boolean
  title?: string
  /** Substitui a cor calculada (classes completas). */
  colorClassName?: string
  /** Só ícone/ponto (containers estreitos): o rótulo vira texto para leitor de tela e tooltip. Nunca trunca. */
  iconOnly?: boolean
  className?: string
}

/** Base da pílula de status (DESIGN §5.4): sempre texto + ícone/ponto, nunca só cor. */
export function StatusPill({ label, tone = 'neutral', solid, outlined, dashed, icon: Icon, dot, strike, title, colorClassName, iconOnly, className }: StatusPillProps) {
  const color = colorClassName
    ? colorClassName
    : dashed
    ? 'bg-transparent text-fg-subtle border border-dashed border-white/20'
    : solid
      ? solidCls[solid]
      : outlined
        ? outlineCls.pending
        : toneCls[tone]
  if (iconOnly) {
    const text = typeof label === 'string' ? label : undefined
    const Glyph = Icon ?? CircleDot
    return (
      <span
        title={title ?? text}
        className={cn(
          'inline-grid size-6 shrink-0 place-items-center rounded-full forced-colors:outline forced-colors:outline-1',
          color,
          className,
        )}
      >
        {dot ? (
          <span aria-hidden className="relative inline-flex size-2">
            {dot === 'ping' && <span className="absolute inset-0 rounded-full bg-current animate-live-ping motion-reduce:hidden" />}
            <span className={cn('relative size-2 rounded-full bg-current', dot === 'urgent' && 'animate-urgent motion-reduce:animate-none')} />
          </span>
        ) : (
          <Glyph className="size-3.5" strokeWidth={2.25} aria-hidden />
        )}
        <span className="sr-only">{label}</span>
      </span>
    )
  }
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-5 max-w-full shrink-0 items-center gap-1.5 rounded-full px-2 text-3xs font-bold tracking-[0.06em] whitespace-nowrap uppercase forced-colors:outline forced-colors:outline-1',
        color,
        className,
      )}
    >
      {dot ? (
        <span aria-hidden className="relative inline-flex size-1.5 shrink-0">
          {dot === 'ping' && <span className="absolute inset-0 rounded-full bg-current animate-live-ping motion-reduce:hidden" />}
          <span className={cn('relative size-1.5 rounded-full bg-current', dot === 'urgent' && 'animate-urgent motion-reduce:animate-none')} />
        </span>
      ) : Icon ? (
        <Icon className="size-3 shrink-0" strokeWidth={2.25} aria-hidden />
      ) : null}
      <span className={cn('truncate', strike && 'line-through')}>{label}</span>
    </span>
  )
}

/* ───────── Partida ───────── */

export interface MatchStatusPillProps {
  match: Pick<Match, 'status' | 'scheduledAt' | 'reports' | 'teamAId' | 'teamBId' | 'result'>
  /** Time do usuário: deriva "Confirme o placar". */
  myTeamId?: ID | null
  now?: number
  /** Rótulo curto (containers estreitos). */
  short?: boolean
  /** Tag do vencedor para o tooltip de W.O. */
  walkoverWinnerTag?: string
  /** Só ícone com tooltip/aria (rótulo curto vira texto oculto). */
  iconOnly?: boolean
  className?: string
}

export function matchPillProps(state: MatchUiState, short = false, walkoverWinnerTag?: string): StatusPillProps {
  switch (state) {
    case 'live':
      return { label: 'Ao vivo', solid: 'live', dot: 'ping', title: 'Em andamento na GamersClub' }
    case 'awaiting_mine':
      return { label: short ? 'Confirmar' : 'Confirme o placar', tone: 'pending', icon: CircleAlert }
    case 'awaiting_other': {
      const m = matchStatusMeta.awaiting_confirmation
      return { label: short ? m.short : m.label, outlined: true, icon: m.icon }
    }
    case 'walkover': {
      const m = matchStatusMeta.walkover
      return {
        label: m.label,
        tone: m.tone,
        icon: m.icon,
        title: walkoverWinnerTag ? `Vitória de ${walkoverWinnerTag} por W.O.` : 'Walkover: vitória por ausência do adversário',
      }
    }
    default: {
      const m = matchStatusMeta[state]
      return { label: short ? m.short : m.label, tone: m.tone, icon: m.icon, dot: m.dot, strike: m.strike }
    }
  }
}

export function MatchStatusPill({ match, myTeamId, now, short, walkoverWinnerTag, iconOnly, className }: MatchStatusPillProps) {
  const state = deriveMatchState(match, { myTeamId, now })
  const props = matchPillProps(state, short || iconOnly, walkoverWinnerTag)
  if (state === 'walkover' && !match.result?.winnerId) props.title = 'Duplo W.O.'
  if (iconOnly) {
    // tooltip com o rótulo completo
    const full = matchPillProps(state, false, walkoverWinnerTag)
    props.title = props.title ?? (typeof full.label === 'string' ? full.label : undefined)
  }
  return <StatusPill {...props} iconOnly={iconOnly} className={className} />
}

/* ───────── Campeonato ───────── */

export function TournamentStatusPill({
  tournament,
  status,
  className,
}: {
  tournament?: Pick<Tournament, 'status' | 'deletedAt'>
  status?: TournamentStatus | 'archived'
  className?: string
}) {
  const s = status ?? (tournament ? tournamentDisplayStatus(tournament) : 'draft')
  const m = tournamentStatusMeta[s]
  return (
    <StatusPill
      label={m.label}
      tone={m.tone}
      icon={m.icon}
      dot={m.dot}
      dashed={s === 'draft'}
      strike={s === 'cancelled'}
      colorClassName={s === 'archived' ? 'bg-white/6 text-fg-subtle ring-1 ring-inset ring-white/10' : undefined}
      className={className}
    />
  )
}

/* ───────── Outros ───────── */

export function RegistrationStatusPill({ status, className }: { status: RegistrationStatus; className?: string }) {
  const m = registrationStatusMeta[status]
  return <StatusPill label={m.label} tone={m.tone} icon={m.icon} outlined={m.outline} className={className} />
}

export function DisputeStatusPill({ status, className }: { status: DisputeStatus; className?: string }) {
  const m = disputeStatusMeta[status]
  return <StatusPill label={m.label} tone={m.tone} icon={m.icon} className={className} />
}

export function TicketStatusPill({ status, className }: { status: TicketStatus; className?: string }) {
  const m = ticketStatusMeta[status]
  return <StatusPill label={m.label} tone={m.tone} icon={m.icon} dot={m.dot} className={className} />
}

export function StandingStatusPill({ status, className }: { status: NonNullable<StandingRow['status']>; className?: string }) {
  const m = standingStatusMeta[status]
  return <StatusPill label={m.label} tone={m.tone} className={className} />
}
