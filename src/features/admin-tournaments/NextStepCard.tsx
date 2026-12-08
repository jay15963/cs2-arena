import { useState } from 'react'
import { ArrowRight, Ban, CheckCircle2, DoorClosed, DoorOpen, FastForward, Flag, Hourglass, Layers, RotateCcw, Trophy, type LucideIcon } from 'lucide-react'
import type { Match, Stage, Team, Tournament, TournamentStatus } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/format'
import { runAction } from './shared'

export const isSettled = (m: Match) => m.status === 'finished' || m.status === 'walkover' || m.status === 'cancelled'

interface Step {
  key: string
  label: string
  title: string
  description: string
  confirmLabel: string
  confirmTitle: string
  confirmDescription: string
  icon: LucideIcon
  variant: 'primary' | 'success' | 'danger'
  run: () => void
  disabledReason?: string
}

interface Props {
  t: Tournament
  stages: Stage[]
  matches: Match[]
  approved: number
  pending: number
  champion?: Team
}

const PIPELINE: { key: string; label: string }[] = [
  { key: 'draft', label: 'Rascunho' },
  { key: 'registration', label: 'Inscrições' },
  { key: 'registration_closed', label: 'Inscrições fechadas' },
  { key: 'ongoing', label: 'Estágios' },
  { key: 'finished', label: 'Finalizado' },
]

export function NextStepCard({ t, stages, matches, approved, pending, champion }: Props) {
  const [confirming, setConfirming] = useState<Step | null>(null)
  const [reopen, setReopen] = useState(false)
  const s = useApp.getState
  const setStatus = (status: TournamentStatus, title: string, desc?: string) => runAction(s().adminSetTournamentStatus(t.id, status), title, desc)

  let step: Step | null = null
  let info: { icon: LucideIcon; title: string; description: string } | null = null

  if (t.deletedAt) {
    info = { icon: Ban, title: 'Campeonato arquivado', description: 'Reative o campeonato para voltar a gerenciá-lo.' }
  } else if (t.status === 'draft') {
    step = {
      key: 'open',
      label: 'Abrir inscrições',
      title: 'Próximo passo: abrir inscrições',
      description: 'O campeonato fica visível e os capitães podem inscrever seus times.',
      confirmLabel: 'Abrir inscrições',
      confirmTitle: 'Abrir inscrições?',
      confirmDescription: `${t.name} será publicado e os times poderão se inscrever até o fechamento.`,
      icon: DoorOpen,
      variant: 'primary',
      run: () => setStatus('registration', 'Inscrições abertas'),
    }
  } else if (t.status === 'registration') {
    step = {
      key: 'close',
      label: 'Fechar inscrições',
      title: 'Próximo passo: fechar inscrições',
      description: `${plural(approved, 'time aprovado', 'times aprovados')} de ${t.maxTeams} (mínimo ${t.minTeams}).${pending ? ` ${plural(pending, 'inscrição aguarda', 'inscrições aguardam')} análise.` : ''}`,
      confirmLabel: 'Fechar inscrições',
      confirmTitle: 'Fechar inscrições?',
      confirmDescription: 'Novos times não poderão se inscrever. Depois você define os seeds e gera o primeiro estágio.',
      icon: DoorClosed,
      variant: 'primary',
      run: () => setStatus('registration_closed', 'Inscrições fechadas', 'Defina os seeds e gere o primeiro estágio.'),
    }
  } else if (t.status === 'registration_closed') {
    const first = stages[0]
    step = first
      ? {
          key: 'generate',
          label: `Gerar ${first.name}`,
          title: `Próximo passo: gerar ${first.name}`,
          description: `Monta a chave com ${plural(approved, 'time aprovado', 'times aprovados')} na ordem dos seeds e inicia o campeonato.`,
          confirmLabel: 'Gerar estágio',
          confirmTitle: `Gerar ${first.name}?`,
          confirmDescription: 'Os seeds ficam travados e as partidas são criadas. O campeonato passa para "Em andamento".',
          icon: Layers,
          variant: 'primary',
          run: () => runAction(s().adminGenerateStage(first.id), 'Estágio gerado', `${first.name} está em andamento.`),
          disabledReason: approved < 2 ? 'É preciso ter pelo menos 2 times aprovados.' : undefined,
        }
      : null
    if (!first) info = { icon: Layers, title: 'Nenhum estágio configurado', description: 'Edite o campeonato e adicione ao menos um estágio.' }
  } else if (t.status === 'ongoing') {
    const current = stages.find((st) => st.status === 'ongoing')
    const nextPending = stages.find((st) => st.status === 'pending')
    if (current) {
      const stageMatches = matches.filter((m) => m.stageId === current.id)
      const open = stageMatches.filter((m) => !isSettled(m)).length
      const isLast = stages[stages.length - 1]?.id === current.id
      if (open > 0) {
        info = {
          icon: Hourglass,
          title: `${current.name} em andamento`,
          description: `${plural(open, 'partida pendente', 'partidas pendentes')} de ${stageMatches.length}. Quando todas terminarem, o próximo passo é liberado.`,
        }
      } else if (isLast) {
        step = finishStep()
      } else {
        step = advanceStep(nextPending)
      }
    } else if (nextPending) {
      step = advanceStep(nextPending)
    } else {
      step = finishStep()
    }
  } else if (t.status === 'finished') {
    info = { icon: Trophy, title: 'Campeonato finalizado', description: champion ? `Campeão: ${champion.name}.` : 'Colocações e pontos de ranking registrados.' }
  } else {
    info = { icon: Ban, title: 'Campeonato cancelado', description: 'Partidas pendentes foram canceladas e os times avisados.' }
  }

  function advanceStep(next: Stage | undefined): Step {
    return {
      key: 'advance',
      label: next ? `Avançar para ${next.name}` : 'Avançar estágio',
      title: next ? `Próximo passo: avançar para ${next.name}` : 'Próximo passo: avançar estágio',
      description: 'Todas as partidas do estágio atual terminaram. Os classificados seguem para o próximo estágio.',
      confirmLabel: 'Avançar estágio',
      confirmTitle: 'Avançar estágio?',
      confirmDescription: 'O estágio atual é encerrado e os classificados são distribuídos no próximo, que é gerado automaticamente.',
      icon: FastForward,
      variant: 'primary',
      run: () => runAction(s().adminAdvanceStage(t.id), 'Estágio avançado'),
    }
  }

  function finishStep(): Step {
    return {
      key: 'finish',
      label: 'Finalizar campeonato',
      title: 'Próximo passo: finalizar campeonato',
      description: 'Todas as partidas terminaram. Finalize para registrar campeão, colocações e pontos de ranking.',
      confirmLabel: 'Finalizar campeonato',
      confirmTitle: 'Finalizar campeonato?',
      confirmDescription: 'O campeão e as colocações são registrados e os pontos entram no ranking. Não dá para desfazer.',
      icon: Flag,
      variant: 'success',
      run: () => runAction(s().adminFinishTournament(t.id), 'Campeonato finalizado', 'Campeão e ranking atualizados.'),
    }
  }

  const statusIndex = t.status === 'cancelled' ? -1 : PIPELINE.findIndex((p) => p.key === t.status)
  const Icon = step?.icon ?? info?.icon ?? CheckCircle2

  return (
    <Card variant={step ? 'highlight' : 'base'} className="flex flex-col gap-4">
      <ol aria-label="Etapas do campeonato" className="flex items-center gap-1 overflow-x-auto pb-1 text-xs font-semibold">
        {PIPELINE.map((p, i) => {
          const done = statusIndex > i
          const current = statusIndex === i
          return (
            <li key={p.key} className="flex shrink-0 items-center gap-1" aria-current={current ? 'step' : undefined}>
              <span
                className={cn(
                  'rounded-full px-2.5 py-1',
                  current ? 'bg-brand/15 text-brand-soft ring-1 ring-inset ring-brand/50' : done ? 'text-fg-muted' : 'text-fg-subtle',
                )}
              >
                {done && <CheckCircle2 className="mr-1 inline size-3.5 align-[-2px] text-win" aria-hidden />}
                {p.label}
              </span>
              {i < PIPELINE.length - 1 && <ArrowRight className="size-3.5 text-fg-subtle" aria-hidden />}
            </li>
          )
        })}
      </ol>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', step ? 'bg-brand/15 text-brand-soft' : 'bg-white/6 text-fg-muted')}>
            {t.status === 'finished' && champion ? <TeamLogo team={champion} size={32} /> : <Icon className="size-5" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="font-heading text-base font-bold text-fg">{step?.title ?? info?.title}</p>
            <p className="text-sm text-fg-muted">{step?.description ?? info?.description}</p>
            {step?.disabledReason && <p className="mt-1 text-sm text-amber-300">{step.disabledReason}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {t.status === 'registration_closed' && !t.deletedAt && (
            <Button variant="ghost" icon={RotateCcw} onClick={() => setReopen(true)}>
              Reabrir inscrições
            </Button>
          )}
          {step && (
            <Button variant={step.variant} icon={step.icon} disabled={Boolean(step.disabledReason)} onClick={() => setConfirming(step)}>
              {step.label}
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          const current = confirming
          setConfirming(null)
          current?.run()
        }}
        title={confirming?.confirmTitle ?? ''}
        description={confirming?.confirmDescription}
        confirmLabel={confirming?.confirmLabel ?? 'Confirmar'}
        variant={confirming?.variant ?? 'primary'}
        icon={confirming?.icon}
      />
      <ConfirmDialog
        open={reopen}
        onClose={() => setReopen(false)}
        onConfirm={() => {
          setReopen(false)
          setStatus('registration', 'Inscrições reabertas')
        }}
        title="Reabrir inscrições?"
        description="Novos times voltam a poder se inscrever até você fechar de novo."
        confirmLabel="Reabrir inscrições"
        variant="primary"
        icon={RotateCcw}
      />
    </Card>
  )
}
