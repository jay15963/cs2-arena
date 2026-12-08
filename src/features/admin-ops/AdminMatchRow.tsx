import { Settings2 } from 'lucide-react'
import type { Match, Team, Tournament } from '@/domain/types'
import { Button, MatchStatusPill, TeamLogo } from '@/components/ui'
import { formatMatchDateTime } from '@/lib/format'
import { cn } from '@/lib/cn'

/** Linha de partida no admin: confronto, placar, status e botão de operar. */
export function AdminMatchRow({
  match,
  teamA,
  teamB,
  tournament,
  onManage,
  manageLabel = 'Gerenciar',
}: {
  match: Match
  teamA?: Team
  teamB?: Team
  tournament?: Tournament
  onManage: () => void
  manageLabel?: string
}) {
  const r = match.result
  const winA = !!r?.winnerId && r.winnerId === match.teamAId
  const winB = !!r?.winnerId && r.winnerId === match.teamBId
  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate text-2xs text-fg-subtle">
          {[tournament?.name, match.label, match.scheduledAt ? formatMatchDateTime(match.scheduledAt) : 'Sem horário'].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-1.5 flex min-w-0 items-center gap-2">
          <TeamLogo team={teamA} size={24} />
          <span className={cn('min-w-0 truncate text-sm font-semibold', winB && 'text-fg-muted')}>{teamA?.name ?? 'A definir'}</span>
          <span className="shrink-0 font-score text-sm tabular-nums text-fg">
            {r ? (
              <>
                <span className={winA ? 'text-win-fg' : undefined}>{r.scoreA}</span>
                <span className="mx-1 text-fg-faint">×</span>
                <span className={winB ? 'text-win-fg' : undefined}>{r.scoreB}</span>
              </>
            ) : (
              <span className="text-fg-faint">vs</span>
            )}
          </span>
          <span className={cn('min-w-0 truncate text-sm font-semibold', winA && 'text-fg-muted')}>{teamB?.name ?? 'A definir'}</span>
          <TeamLogo team={teamB} size={24} />
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        <MatchStatusPill match={match} short />
        <Button size="sm" variant="secondary" icon={Settings2} onClick={onManage} aria-label={`${manageLabel}: ${teamA?.name ?? 'A definir'} vs ${teamB?.name ?? 'A definir'}`}>
          {manageLabel}
        </Button>
      </div>
    </li>
  )
}
