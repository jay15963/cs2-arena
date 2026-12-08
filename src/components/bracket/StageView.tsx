import { useId, useMemo, useState } from 'react'
import { CalendarClock, Clock, Trophy, type LucideIcon } from 'lucide-react'
import type { ID, Match, Stage, Team } from '@/domain/types'
import { ChipRail, FilterChip } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusPill } from '@/components/ui/StatusPill'
import { cn } from '@/lib/cn'
import { formatDateTimeAccessible, formatMatchDateTime, plural } from '@/lib/format'
import { useIsLgUp } from '@/lib/hooks/useMediaQuery'
import { stageFormatDescription, stageStatusLabel } from '@/lib/labels'
import { Bracket } from './Bracket'
import { GroupTable } from './GroupTable'
import { GslGroup } from './GslGroup'
import { StageSummary } from './StageSummary'
import { SwissBoard } from './SwissBoard'
import { isDoneMatch } from './utils'

export interface StageViewProps {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  /** Seu time: caminho na chave, linha marcada nas tabelas e grupo aberto por padrão. */
  highlightTeamId?: ID | null
  now?: number | Date
  /** Cabeçalho com resumo e status do estágio (padrão: sim). */
  showHeader?: boolean
  className?: string
}

const STAGE_STATUS: Record<Stage['status'], { tone: 'neutral' | 'info'; icon?: LucideIcon; dot?: 'static' }> = {
  pending: { tone: 'neutral', icon: Clock },
  ongoing: { tone: 'info', dot: 'static' },
  finished: { tone: 'neutral', icon: Trophy },
}

/**
 * Mostra um estágio no formato certo: chave (eliminação simples/dupla), tabela de grupos, suíço ou grupos GSL.
 * Grupos: chips no celular e tablet; grade de 2 colunas a partir de `lg`.
 */
export function StageView({ stage, matches, teams, highlightTeamId, now, showHeader = true, className }: StageViewProps) {
  const uid = useId().replace(/:/g, '')
  const own = useMemo(() => matches.filter((m) => m.stageId === stage.id), [matches, stage.id])
  const done = own.filter(isDoneMatch).length

  const header = showHeader ? (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 id={`${uid}-title`} className="font-heading text-h3">
          {stage.name}
        </h2>
        <StageSummary stage={stage} variant="text" className="mt-1" />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {own.length > 0 && (
          <span className="text-xs text-fg-subtle tabular-nums">
            {done} de {plural(own.length, 'partida', 'partidas')}
          </span>
        )}
        <StatusPill label={stageStatusLabel[stage.status]} {...STAGE_STATUS[stage.status]} />
      </div>
    </header>
  ) : null

  let body
  if (!own.length) {
    body = (
      <div className="rounded-2xl bg-surface-2 shadow-card">
        <EmptyState
          icon={CalendarClock}
          variant="inline"
          title={stage.status === 'pending' ? 'Este estágio ainda não começou' : 'Nenhuma partida neste estágio'}
          description={
            <>
              {stageFormatDescription[stage.format]}{' '}
              {stage.startsAt ? (
                <>
                  Início previsto:{' '}
                  <time dateTime={stage.startsAt} aria-label={formatDateTimeAccessible(stage.startsAt)}>
                    {formatMatchDateTime(stage.startsAt)}
                  </time>
                  .
                </>
              ) : (
                'As partidas aparecem aqui quando a organização gerar o estágio.'
              )}
            </>
          }
        />
      </div>
    )
  } else if (stage.format === 'single_elim' || stage.format === 'double_elim') {
    body = <Bracket stage={stage} matches={own} teams={teams} highlightTeamId={highlightTeamId} now={now} />
  } else if (stage.format === 'swiss') {
    body = <SwissBoard stage={stage} matches={own} teams={teams} highlightTeamId={highlightTeamId} now={now} />
  } else {
    body = <GroupsView stage={stage} matches={own} teams={teams} highlightTeamId={highlightTeamId} now={now} />
  }

  return (
    <section
      aria-labelledby={showHeader ? `${uid}-title` : undefined}
      aria-label={showHeader ? undefined : stage.name}
      className={cn('min-w-0', className)}
    >
      {header}
      {body}
    </section>
  )
}

/* ───────── grupos (round robin e GSL) ───────── */

function GroupsView({
  stage,
  matches,
  teams,
  highlightTeamId,
  now,
}: {
  stage: Stage
  matches: Match[]
  teams: Record<ID, Team>
  highlightTeamId?: ID | null
  now?: number | Date
}) {
  const isLg = useIsLgUp()
  const groups = stage.groups
  const mineGroup = highlightTeamId ? groups.find((g) => g.teamIds.includes(highlightTeamId))?.id : undefined
  const [selected, setSelected] = useState<ID | undefined>(mineGroup ?? groups[0]?.id)
  const gsl = stage.format === 'gsl'

  const render = (groupId: ID | undefined) =>
    gsl && groupId ? (
      <GslGroup key={groupId} stage={stage} matches={matches} teams={teams} groupId={groupId} highlightTeamId={highlightTeamId} now={now} />
    ) : (
      <GroupTable
        key={groupId ?? 'all'}
        stage={stage}
        matches={matches}
        teams={teams}
        groupId={groupId}
        highlightTeamId={highlightTeamId}
        now={now}
      />
    )

  if (groups.length <= 1) return render(groups[0]?.id)

  if (isLg) {
    return (
      <div className={cn('grid items-start gap-x-6 gap-y-8 lg:grid-cols-2', gsl && '3xl:grid-cols-4 3xl:gap-x-4')}>
        {groups.map((g) => render(g.id))}
      </div>
    )
  }

  const current = groups.find((g) => g.id === selected) ?? groups[0]
  return (
    <div>
      <ChipRail label="Grupos" className="mb-4">
        {groups.map((g) => (
          <FilterChip key={g.id} pressed={g.id === current?.id} onClick={() => setSelected(g.id)}>
            {g.name}
            {g.id === mineGroup && (
              <>
                <span aria-hidden className="size-1.5 rounded-full bg-brand" />
                <span className="sr-only">(grupo do seu time)</span>
              </>
            )}
          </FilterChip>
        ))}
      </ChipRail>
      {render(current?.id)}
    </div>
  )
}
