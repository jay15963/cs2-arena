import { AlertTriangle, ArrowDown, ArrowUp, ChevronRight, Copy, Lock, Plus, Trophy, Trash2, Wand2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { stageDraft, type StageDraft, type StagePlanIssue, type StagePlanValidation, type TournamentDraft } from '@/domain'
import type { BestOf, SeedingMethod } from '@/domain/types'
import { Button, Card, ConfirmDialog, Field, IconButton, Input, NumberStepper, SegmentedControl, Select, SwitchField, Tag } from '@/components/ui'
import { SectionHeader } from '@/components/shared'
import { cn } from '@/lib/cn'
import { bestOfLabel, seedingMethodLabel, STAGE_FORMATS, stageFormatDescription, stageFormatIcon, stageFormatLabel } from '@/lib/labels'
import { changeStageFormat, STAGE_PRESETS } from './utils'

const BO_OPTIONS = ([1, 3, 5] as BestOf[]).map((b) => ({ value: String(b) as '1' | '3' | '5', label: bestOfLabel(b) }))
const SEEDINGS: SeedingMethod[] = ['elo', 'random', 'manual', 'previous_stage']

/* ───────── diagrama de fluxo ───────── */

export function StageFlow({ draft, plan, className }: { draft: TournamentDraft; plan: StagePlanValidation; className?: string }) {
  if (!draft.stages.length) return null
  return (
    <ol aria-label="Fluxo dos estágios" className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm', className)}>
      <li className="rounded-lg bg-white/6 px-2.5 py-1 font-semibold text-fg">{draft.maxTeams} times</li>
      {draft.stages.map((s, i) => {
        const Icon = stageFormatIcon[s.format]
        const out = plan.advanceFlow[i] ?? 0
        const isLast = i === draft.stages.length - 1
        return (
          <li key={i} className="flex items-center gap-1.5">
            <ChevronRight className="size-4 text-fg-faint" aria-hidden />
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand/12 px-2.5 py-1 text-brand-soft ring-1 ring-inset ring-brand/25">
              <Icon className="size-3.5" aria-hidden />
              <span className="font-semibold">{s.name.trim() || stageFormatLabel[s.format]}</span>
              <span className="text-fg-muted">
                {!isLast && out > 0 ? `(${out} avançam)` : bestOfLabel(s.config.finalBestOf ?? s.config.bestOf)}
              </span>
            </span>
          </li>
        )
      })}
      <li className="flex items-center gap-1.5">
        <ChevronRight className="size-4 text-fg-faint" aria-hidden />
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold/14 px-2.5 py-1 font-semibold text-gold ring-1 ring-inset ring-gold/30">
          <Trophy className="size-3.5" aria-hidden /> Campeão
        </span>
      </li>
    </ol>
  )
}

export function IssueList({ issues }: { issues: StagePlanIssue[] }) {
  if (!issues.length) return null
  return (
    <ul className="space-y-1.5">
      {issues.map((iss, i) => (
        <li
          key={i}
          className={cn(
            'flex gap-2 rounded-lg px-3 py-2 text-sm',
            iss.level === 'error' ? 'bg-danger/10 text-fg' : 'bg-pending/10 text-fg',
          )}
        >
          {iss.level === 'error' ? (
            <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Erro" />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-pending" aria-label="Aviso" />
          )}
          <span>{iss.message}</span>
        </li>
      ))}
    </ul>
  )
}

/* ───────── editor de um estágio ───────── */

function StageEditor({
  stage,
  index,
  total,
  locked,
  issues,
  incoming,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  stage: StageDraft
  index: number
  total: number
  locked: boolean
  issues: StagePlanIssue[]
  incoming: number | undefined
  onChange: (s: StageDraft) => void
  onMove: (dir: -1 | 1) => void
  onDuplicate: () => void
  onRemove: () => void
}) {
  const isLast = index === total - 1
  const c = stage.config
  const setConfig = (patch: Partial<StageDraft['config']>) => onChange({ ...stage, config: { ...c, ...patch } })
  const hasError = issues.some((i) => i.level === 'error')
  const elim = stage.format === 'single_elim' || stage.format === 'double_elim'
  const grouped = stage.format === 'round_robin' || stage.format === 'gsl'

  return (
    <Card variant={hasError ? 'base' : 'base'} className={cn('space-y-4', hasError && 'ring-1 ring-inset ring-danger/40')}>
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/6 font-heading text-base font-bold text-fg">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <Field label="Nome do estágio">
            <Input value={stage.name} maxLength={40} onChange={(e) => onChange({ ...stage, name: e.target.value })} />
          </Field>
          {incoming != null && <p className="mt-1 text-xs text-fg-subtle">Entram até {incoming} times neste estágio.</p>}
        </div>
        <div className="flex gap-1">
          <IconButton icon={ArrowUp} label={`Mover ${stage.name || 'estágio'} para cima`} disabled={locked || index === 0} onClick={() => onMove(-1)} />
          <IconButton icon={ArrowDown} label={`Mover ${stage.name || 'estágio'} para baixo`} disabled={locked || isLast} onClick={() => onMove(1)} />
          <IconButton icon={Copy} label={`Duplicar ${stage.name || 'estágio'}`} onClick={onDuplicate} />
          <IconButton icon={Trash2} label={`Remover ${stage.name || 'estágio'}`} disabled={locked || total === 1} onClick={onRemove} />
        </div>
      </div>

      {locked ? (
        <div className="flex gap-3 rounded-xl bg-white/4 p-3 text-sm text-fg-muted ring-1 ring-inset ring-line">
          <Lock className="mt-0.5 size-4 shrink-0 text-fg-subtle" aria-hidden />
          <p>
            Este estágio já foi gerado e tem partidas. Só o nome pode ser alterado: formato, configuração, ordem e seeding ficam travados para não
            invalidar os resultados. Formato atual: <strong className="text-fg">{stageFormatLabel[stage.format]}</strong>,{' '}
            {bestOfLabel(c.bestOf)}.
          </p>
        </div>
      ) : (
        <>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-fg">Formato</legend>
            <div role="radiogroup" aria-label="Formato do estágio" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {STAGE_FORMATS.map((f) => {
                const Icon = stageFormatIcon[f]
                const selected = stage.format === f
                return (
                  <button
                    key={f}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => !selected && onChange(changeStageFormat(stage, f, isLast))}
                    className={cn(
                      'flex gap-3 rounded-xl p-3 text-left ring-1 ring-inset transition',
                      selected ? 'bg-brand/12 ring-brand/60' : 'bg-white/3 ring-line hover:bg-white/6',
                    )}
                  >
                    <Icon className={cn('mt-0.5 size-5 shrink-0', selected ? 'text-brand-soft' : 'text-fg-muted')} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-fg">{f === 'round_robin' ? 'Grupos (todos contra todos)' : stageFormatLabel[f]}</span>
                      <span className="block text-xs text-fg-subtle">{stageFormatDescription[f]}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Partidas">
              <SegmentedControl
                label="Melhor de"
                block
                value={String(c.bestOf) as '1' | '3' | '5'}
                onChange={(v) => setConfig({ bestOf: Number(v) as BestOf })}
                options={BO_OPTIONS}
              />
            </Field>
            {elim && (
              <Field label="Final">
                <SegmentedControl
                  label="Melhor de na final"
                  block
                  value={String(c.finalBestOf ?? c.bestOf) as '1' | '3' | '5'}
                  onChange={(v) => setConfig({ finalBestOf: Number(v) as BestOf })}
                  options={BO_OPTIONS}
                />
              </Field>
            )}
            {grouped && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-fg">Grupos</span>
                <NumberStepper label="Número de grupos" value={c.groups} min={1} max={16} onChange={(groups) => setConfig({ groups })} />
              </div>
            )}
            {(grouped || stage.format === 'swiss' || (elim && !isLast)) && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-fg">
                  {grouped ? 'Avançam por grupo' : 'Avançam (total)'}
                  {isLast && <span className="block text-xs font-normal text-fg-subtle">Último estágio: use 0 para coroar o campeão.</span>}
                </span>
                <NumberStepper
                  label={grouped ? 'Times que avançam por grupo' : 'Times que avançam no total'}
                  value={c.advancePerGroup}
                  min={0}
                  max={64}
                  onChange={(advancePerGroup) => setConfig({ advancePerGroup })}
                />
              </div>
            )}
            {stage.format === 'swiss' && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-fg">Vitórias para classificar</span>
                  <NumberStepper label="Vitórias para classificar" value={c.swissWins ?? 3} min={1} max={5} onChange={(swissWins) => setConfig({ swissWins })} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-fg">Derrotas para eliminar</span>
                  <NumberStepper label="Derrotas para eliminar" value={c.swissLosses ?? 3} min={1} max={5} onChange={(swissLosses) => setConfig({ swissLosses })} />
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-fg">
                Intervalo entre rodadas
                <span className="block text-xs font-normal text-fg-subtle">Em minutos, para o agendamento automático.</span>
              </span>
              <NumberStepper
                label="Intervalo entre rodadas em minutos"
                value={c.roundIntervalMinutes}
                min={30}
                max={10080}
                step={30}
                onChange={(roundIntervalMinutes) => setConfig({ roundIntervalMinutes })}
              />
            </div>
            <Field label="Seeding">
              <Select
                value={stage.seeding}
                onChange={(e) => onChange({ ...stage, seeding: e.target.value as SeedingMethod })}
                options={SEEDINGS.map((s) => ({ value: s, label: seedingMethodLabel[s], disabled: s === 'previous_stage' && index === 0 }))}
              />
            </Field>
          </div>

          {(stage.format === 'single_elim' || stage.format === 'double_elim' || stage.format === 'round_robin') && (
            <div className="space-y-1 border-t border-line pt-3">
              {stage.format === 'single_elim' && (
                <SwitchField
                  label="Disputa de 3º lugar"
                  description="Os perdedores das semifinais jogam pelo terceiro lugar."
                  checked={!!c.thirdPlaceMatch}
                  onChange={(thirdPlaceMatch) => setConfig({ thirdPlaceMatch })}
                />
              )}
              {stage.format === 'double_elim' && (
                <SwitchField
                  label="Reset da grande final"
                  description="Se o time da chave inferior vencer, joga-se uma segunda final."
                  checked={!!c.grandFinalReset}
                  onChange={(grandFinalReset) => setConfig({ grandFinalReset })}
                />
              )}
              {stage.format === 'round_robin' && (
                <SwitchField
                  label="Ida e volta"
                  description="Cada time enfrenta os adversários do grupo duas vezes."
                  checked={!!c.doubleRoundRobin}
                  onChange={(doubleRoundRobin) => setConfig({ doubleRoundRobin })}
                />
              )}
            </div>
          )}
        </>
      )}
      <IssueList issues={issues} />
    </Card>
  )
}

/* ───────── passo 3 ───────── */

export function StagesStep({
  draft,
  update,
  plan,
  lockedIds,
}: {
  draft: TournamentDraft
  update: (patch: Partial<TournamentDraft>) => void
  plan: StagePlanValidation
  lockedIds: Set<string>
}) {
  const [pendingPreset, setPendingPreset] = useState<(typeof STAGE_PRESETS)[number] | null>(null)
  const [removeIndex, setRemoveIndex] = useState<number | null>(null)
  const stages = draft.stages
  const anyLocked = stages.some((s) => s.id && lockedIds.has(s.id))
  const setStages = (next: StageDraft[]) => update({ stages: next })

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    const target = stages[j]
    if (!target || (target.id && lockedIds.has(target.id))) return
    const next = [...stages]
    ;[next[i], next[j]] = [target, stages[i]!]
    setStages(next)
  }
  const duplicate = (i: number) => {
    const src = stages[i]
    if (!src) return
    const copy: StageDraft = { name: `${src.name} (cópia)`, format: src.format, config: { ...src.config }, seeding: src.seeding }
    setStages([...stages.slice(0, i + 1), copy, ...stages.slice(i + 1)])
  }
  const add = () => {
    const prevLast = stages[stages.length - 1]
    const next = stages.map((s, i) =>
      i === stages.length - 1 && !(s.id && lockedIds.has(s.id)) && s.config.advancePerGroup === 0 && s.format !== 'single_elim' && s.format !== 'double_elim'
        ? { ...s, config: { ...s.config, advancePerGroup: 2 } }
        : s,
    )
    setStages([...next, { ...stageDraft('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 3 }), seeding: prevLast ? 'previous_stage' : 'elo' }])
  }
  const globalIssues = plan.issues.filter((i) => i.stageIndex == null)

  return (
    <div className="space-y-5">
      {!anyLocked && (
        <Card className="space-y-3">
          <SectionHeader title="Começar de um modelo" />
          <div className="grid gap-2 sm:grid-cols-2">
            {STAGE_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPendingPreset(p)}
                className="flex gap-3 rounded-xl bg-white/3 p-3 text-left ring-1 ring-inset ring-line transition hover:bg-white/6 hover:ring-brand/40"
              >
                <Wand2 className="mt-0.5 size-5 shrink-0 text-brand-soft" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold text-fg">{p.label}</span>
                  <span className="block text-xs text-fg-subtle">{p.description}</span>
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-3">
        <SectionHeader
          title="Plano do campeonato"
          action={
            plan.ok ? (
              <Tag tone="success">Plano válido</Tag>
            ) : (
              <Tag tone="loss">{plan.errors.length} {plan.errors.length === 1 ? 'erro' : 'erros'}</Tag>
            )
          }
        />
        <StageFlow draft={draft} plan={plan} />
        <p className="text-xs text-fg-subtle">
          Simulado com {draft.maxTeams} times aprovados (máximo) e conferido para toda a faixa de {draft.minTeams} a {draft.maxTeams}.
        </p>
        <IssueList issues={globalIssues} />
      </Card>

      <ol className="space-y-4">
        {stages.map((s, i) => (
          <li key={s.id ?? `new-${i}`}>
            <StageEditor
              stage={s}
              index={i}
              total={stages.length}
              locked={!!s.id && lockedIds.has(s.id)}
              issues={plan.issues.filter((iss) => iss.stageIndex === i)}
              incoming={plan.teamFlow[i]}
              onChange={(next) => setStages(stages.map((x, idx) => (idx === i ? next : x)))}
              onMove={(dir) => move(i, dir)}
              onDuplicate={() => duplicate(i)}
              onRemove={() => setRemoveIndex(i)}
            />
          </li>
        ))}
      </ol>

      <Button variant="outline" block icon={Plus} onClick={add}>
        Adicionar estágio
      </Button>

      <ConfirmDialog
        open={pendingPreset != null}
        onClose={() => setPendingPreset(null)}
        onConfirm={() => {
          if (pendingPreset) update({ stages: pendingPreset.stages(), minTeams: pendingPreset.minTeams, maxTeams: pendingPreset.maxTeams })
          setPendingPreset(null)
        }}
        variant="primary"
        icon={Wand2}
        title={`Aplicar "${pendingPreset?.label ?? ''}"?`}
        description={`Os estágios atuais serão substituídos e as vagas ajustadas para ${pendingPreset?.minTeams ?? 0}–${pendingPreset?.maxTeams ?? 0} times.`}
        confirmLabel="Aplicar modelo"
      />
      <ConfirmDialog
        open={removeIndex != null}
        onClose={() => setRemoveIndex(null)}
        onConfirm={() => {
          if (removeIndex != null) setStages(stages.filter((_, idx) => idx !== removeIndex))
          setRemoveIndex(null)
        }}
        title="Remover estágio?"
        description={`"${removeIndex != null ? stages[removeIndex]?.name ?? '' : ''}" e a configuração dele serão descartados deste rascunho.`}
        confirmLabel="Remover estágio"
        icon={Trash2}
      />
    </div>
  )
}
