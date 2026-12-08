import { useState } from 'react'
import { Link } from 'react-router'
import { Dices, FlaskConical, Layers, Play } from 'lucide-react'
import type { ID, Match, Stage, Team, Tournament } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { StageView } from '@/components/bracket'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { StatusPill } from '@/components/ui/StatusPill'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { plural } from '@/lib/format'
import { bestOfLabel, stageFormatLabel, stageStatusLabel } from '@/lib/labels'
import { isSettled } from './NextStepCard'
import { runAction } from './shared'

interface Props {
  t: Tournament
  stages: Stage[]
  matches: Match[]
  teams: Record<ID, Team>
  now: number
}

export function StagesPanel({ t, stages, matches, teams, now }: Props) {
  const initial = stages.find((s) => s.status === 'ongoing') ?? [...stages].reverse().find((s) => s.status === 'finished') ?? stages[0]
  const [selected, setSelected] = useState<ID | undefined>(initial?.id)
  const [simRound, setSimRound] = useState(false)
  const stage = stages.find((s) => s.id === selected) ?? initial

  if (!stage) {
    return <EmptyState icon={Layers} title="Nenhum estágio configurado" description="Edite o campeonato para adicionar estágios." />
  }

  const stageMatches = matches.filter((m) => m.stageId === stage.id)
  const playable = stageMatches.filter((m) => !isSettled(m) && m.teamAId && m.teamBId)
  const canSimulate = !t.deletedAt && t.status === 'ongoing' && stage.status === 'ongoing'

  const simulateMatch = (m: Match) => runAction(useApp.getState().adminSimulateMatch(m.id), 'Partida simulada', 'Resultado gerado para demonstração.')

  return (
    <div className="flex flex-col gap-4">
      {stages.length > 1 && (
        <SegmentedControl
          label="Escolher estágio"
          value={stage.id}
          onChange={setSelected}
          className="max-w-full overflow-x-auto"
          options={stages.map((s, i) => ({ value: s.id, label: `${i + 1}. ${s.name}` }))}
        />
      )}

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <StatusPill
              label={stageStatusLabel[stage.status]}
              tone={stage.status === 'ongoing' ? 'info' : 'neutral'}
              dot={stage.status === 'ongoing' ? 'static' : undefined}
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
              {stageFormatLabel[stage.format]} · {bestOfLabel(stage.config.bestOf)}
            </span>
          </div>
          <h2 className="font-heading text-lg font-bold text-fg">{stage.name}</h2>
          <p className="text-sm text-fg-muted">
            {stage.status === 'pending'
              ? 'Ainda não gerado. Use o próximo passo acima quando chegar a vez deste estágio.'
              : `${plural(stage.participantIds.length, 'time', 'times')} · ${stageMatches.filter(isSettled).length}/${stageMatches.length} partidas decididas`}
          </p>
        </div>
        {canSimulate && playable.length > 0 && (
          <Button variant="secondary" icon={Dices} onClick={() => setSimRound(true)}>
            Simular rodada
            <span className="ml-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">demo</span>
          </Button>
        )}
      </Card>

      {canSimulate && playable.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FlaskConical className="size-4 text-amber-300" aria-hidden />
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-fg">Simular partidas (demonstração)</h3>
          </div>
          <p className="mb-3 text-sm text-fg-muted">Gera um placar aleatório para testar o fluxo. Use só em campeonatos de demonstração.</p>
          <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {playable.map((m) => {
              const a = m.teamAId ? teams[m.teamAId] : undefined
              const b = m.teamBId ? teams[m.teamBId] : undefined
              return (
                <li key={m.id} className="flex items-center gap-2 rounded-xl bg-white/3 px-3 py-2">
                  <Link to={`/partidas/${m.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm hover:text-brand-soft">
                    <TeamLogo team={a} size={20} />
                    <span className="truncate font-semibold">{a?.tag ?? 'A definir'}</span>
                    <span className="text-fg-subtle">vs</span>
                    <TeamLogo team={b} size={20} />
                    <span className="truncate font-semibold">{b?.tag ?? 'A definir'}</span>
                    <span className="ml-auto hidden truncate text-xs text-fg-subtle sm:inline">{m.label}</span>
                  </Link>
                  <Button size="sm" variant="ghost" icon={Play} onClick={() => simulateMatch(m)} aria-label={`Simular ${m.label}`}>
                    Simular
                  </Button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {stage.status === 'pending' && stageMatches.length === 0 ? (
        <EmptyState icon={Layers} title="Chave ainda não gerada" description="As partidas aparecem aqui assim que o estágio for gerado." />
      ) : (
        <div className="min-w-0">
          <StageView stage={stage} matches={stageMatches} teams={teams} now={now} showHeader={false} />
        </div>
      )}

      <ConfirmDialog
        open={simRound}
        onClose={() => setSimRound(false)}
        onConfirm={() => {
          setSimRound(false)
          runAction(useApp.getState().adminSimulateRound(stage.id), 'Rodada simulada', 'Resultados gerados para demonstração.')
        }}
        title="Simular rodada?"
        description={`Gera placares aleatórios para as ${plural(playable.length, 'partida disponível', 'partidas disponíveis')} de ${stage.name}. Recurso de demonstração: os resultados contam como oficiais.`}
        confirmLabel="Simular rodada"
        variant="primary"
        icon={Dices}
      />
    </div>
  )
}
