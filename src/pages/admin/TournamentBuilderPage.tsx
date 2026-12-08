import { ArrowLeft, ArrowRight, Check, FileQuestion, Lock, Pencil, Rocket, Save, ShieldAlert, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  createTournamentDraft,
  slugify,
  tournamentToDraft,
  validateTournamentDraft,
  type StagePlanValidation,
  type TournamentDraft,
} from '@/domain'
import { Button, ButtonLink, Card, EmptyState, Progress, Tag, TournamentStatusPill } from '@/components/ui'
import { PageHeader, SectionHeader, TournamentCard } from '@/components/shared'
import { cn } from '@/lib/cn'
import { formatDateTimeAccessible, formatPlacementRange, formatNumber, plural } from '@/lib/format'
import { bestOfLabel, seedingMethodLabel, stageFormatLabel, tierLabel } from '@/lib/labels'
import { useActiveSeason, useApp, useIsAdmin, useSeasons, useStagesOf, useTournament } from '@/store'
import { InfoStep, PointsStep, RulesStep } from '@/features/builder/steps'
import { IssueList, StageFlow, StagesStep } from '@/features/builder/StagesStep'
import { BUILDER_STEPS, draftToPreviewTournament } from '@/features/builder/utils'

export default function TournamentBuilderPage() {
  const { id } = useParams()
  const isAdmin = useIsAdmin()
  const existing = useTournament(id)
  const seasons = useSeasons()
  const activeSeason = useActiveSeason()

  if (!isAdmin) {
    return (
      <>
        <PageHeader title="Construtor de campeonato" admin />
        <EmptyState icon={ShieldAlert} title="Acesso restrito" description="Só administradores podem criar ou editar campeonatos." />
      </>
    )
  }
  if (id && !existing) {
    return (
      <>
        <PageHeader title="Editar campeonato" admin back="/admin/campeonatos" />
        <EmptyState
          icon={FileQuestion}
          title="Campeonato não encontrado"
          description="Ele pode ter sido removido. Volte para a lista e escolha outro."
          actions={<ButtonLink to="/admin/campeonatos" variant="primary">Ver campeonatos</ButtonLink>}
        />
      </>
    )
  }
  if (existing?.status === 'finished') {
    return (
      <>
        <PageHeader title={`Editar ${existing.name}`} admin back={`/admin/campeonatos/${existing.id}`} />
        <EmptyState
          icon={Lock}
          title="Campeonato finalizado"
          description="Campeonatos finalizados não podem mais ser editados: resultados e pontos já foram computados."
          actions={<ButtonLink to={`/admin/campeonatos/${existing.id}`} variant="primary">Voltar para a gestão</ButtonLink>}
        />
      </>
    )
  }
  const seasonId = activeSeason?.id ?? seasons[0]?.id ?? ''
  return <Builder key={id ?? 'new'} editingId={id} seasonId={seasonId} />
}

function Builder({ editingId, seasonId }: { editingId: string | undefined; seasonId: string }) {
  const navigate = useNavigate()
  const existing = useTournament(editingId)
  const existingStages = useStagesOf(editingId)
  const [draft, setDraft] = useState<TournamentDraft>(() => {
    const db = useApp.getState().db
    return (editingId && tournamentToDraft(db, editingId)) || createTournamentDraft({ now: new Date(), seasonId })
  })
  const [stepIndex, setStepIndex] = useState(0)
  const [visited, setVisited] = useState(() => new Set<number>([0]))
  const [saving, setSaving] = useState<null | 'save' | 'publish'>(null)

  const update = (patch: Partial<TournamentDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const slug = draft.slug ?? slugify(draft.name)
  const lockedIds = useMemo(() => new Set(existingStages.filter((s) => s.status !== 'pending').map((s) => s.id)), [existingStages])
  const validation = useMemo(() => validateTournamentDraft(draft, { publishing: true }), [draft])
  const draftCheck = useMemo(() => validateTournamentDraft(draft, { publishing: false }), [draft])
  const preview = useMemo(() => draftToPreviewTournament(draft, slug), [draft, slug])
  const formats = draft.stages.map((s) => s.format)

  const isNew = !editingId
  const currentStatus = existing?.status ?? 'draft'
  const canPublish = currentStatus === 'draft'
  const step = BUILDER_STEPS[stepIndex]!
  const isLastStep = stepIndex === BUILDER_STEPS.length - 1

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(BUILDER_STEPS.length - 1, i))
    setStepIndex(next)
    setVisited((v) => new Set(v).add(next))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const save = (publish: boolean) => {
    setSaving(publish ? 'publish' : 'save')
    const input: TournamentDraft = { ...draft, status: publish ? 'registration' : isNew ? 'draft' : currentStatus }
    if (isNew) delete input.slug
    const res = useApp.getState().adminSaveTournament(input)
    setSaving(null)
    const { toast } = useApp.getState()
    if (!res.ok) {
      toast({ kind: 'error', title: publish ? 'Não foi possível publicar' : 'Não foi possível salvar', description: res.error })
      return
    }
    toast({
      kind: 'success',
      title: publish ? 'Campeonato publicado' : isNew ? 'Rascunho salvo' : 'Alterações salvas',
      description: publish ? 'As inscrições já estão abertas para os times.' : `${draft.name.trim()} foi salvo.`,
    })
    navigate(`/admin/campeonatos/${res.value}`)
  }

  const stepHasErrors = (key: string) => {
    if (key === 'stages') return !validation.stagePlan.ok || draft.stages.length === 0
    if (key === 'info') return draft.name.trim().length < 3
    return false
  }

  return (
    <div className="pb-cta-safe lg:pb-0">
      <PageHeader
        title={isNew ? 'Novo campeonato' : `Editar ${existing?.name ?? 'campeonato'}`}
        description={isNew ? 'Monte o campeonato em 5 passos. Nada fica visível para os jogadores até você publicar.' : 'Ajuste as informações e o plano de estágios.'}
        admin
        back={isNew ? '/admin/campeonatos' : `/admin/campeonatos/${editingId}`}
        actions={existing ? <TournamentStatusPill status={existing.status} /> : undefined}
      />

      {/* progresso mobile */}
      <div className="mb-4 lg:hidden">
        <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-fg">{step.label}</span>
          <span className="text-fg-subtle">
            Passo {stepIndex + 1} de {BUILDER_STEPS.length}
          </span>
        </div>
        <Progress value={stepIndex + 1} max={BUILDER_STEPS.length} label="Progresso do construtor" valueText={`Passo ${stepIndex + 1} de ${BUILDER_STEPS.length}`} size="sm" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_320px]">
        {/* passos laterais (desktop) */}
        <nav aria-label="Passos do construtor" className="hidden lg:block">
          <ol className="sticky top-24 space-y-1">
            {BUILDER_STEPS.map((s, i) => {
              const current = i === stepIndex
              const error = visited.has(i) && stepHasErrors(s.key)
              const done = visited.has(i) && !current && !error
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={current ? 'step' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition',
                      current ? 'bg-brand/12 ring-1 ring-inset ring-brand/40' : 'hover:bg-white/5',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                        current ? 'bg-brand text-brand-ink' : error ? 'bg-danger/20 text-danger' : done ? 'bg-win/20 text-win' : 'bg-white/8 text-fg-muted',
                      )}
                    >
                      {error ? <XCircle className="size-4" aria-label="Com erros" /> : done ? <Check className="size-4" aria-label="Visto" /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={cn('block text-sm font-semibold', current ? 'text-fg' : 'text-fg-muted')}>{s.label}</span>
                      <span className="block truncate text-xs text-fg-subtle">{s.hint}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        <section aria-labelledby="builder-step-title" className="min-w-0">
          <h2 id="builder-step-title" className="mb-4 hidden font-heading text-xl font-bold text-fg lg:block">
            {stepIndex + 1}. {step.label}
          </h2>
          {step.key === 'info' && <InfoStep draft={draft} update={update} slug={slug} />}
          {step.key === 'rules' && <RulesStep draft={draft} update={update} />}
          {step.key === 'stages' && <StagesStep draft={draft} update={update} plan={validation.stagePlan} lockedIds={lockedIds} />}
          {step.key === 'points' && <PointsStep draft={draft} update={update} />}
          {step.key === 'review' && (
            <ReviewStep
              draft={draft}
              plan={validation.stagePlan}
              slug={slug}
              errors={validation.errors}
              draftErrors={draftCheck.errors}
              goTo={goTo}
              isNew={isNew}
              canPublish={canPublish}
              saving={saving}
              onSave={save}
            />
          )}

          {/* navegação desktop */}
          <div className="mt-6 hidden items-center justify-between gap-3 lg:flex">
            <Button variant="ghost" icon={ArrowLeft} disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)}>
              Voltar
            </Button>
            {!isLastStep && (
              <Button variant="primary" iconRight={ArrowRight} onClick={() => goTo(stepIndex + 1)}>
                Continuar para {BUILDER_STEPS[stepIndex + 1]!.label.toLowerCase()}
              </Button>
            )}
          </div>
        </section>

        {/* prévia ao vivo */}
        <aside aria-label="Prévia do card" className="hidden xl:block">
          <div className="sticky top-24 space-y-3">
            <p className="text-xs font-semibold tracking-wider text-fg-subtle uppercase">Prévia ao vivo</p>
            <TournamentCard tournament={preview} formats={formats} registeredCount={0} />
            <Card className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-fg-subtle uppercase">Plano</p>
              <StageFlow draft={draft} plan={validation.stagePlan} className="text-xs" />
              {validation.stagePlan.ok ? (
                <Tag tone="success">Estágios válidos</Tag>
              ) : (
                <Tag tone="loss">{plural(validation.stagePlan.errors.length, 'erro nos estágios', 'erros nos estágios')}</Tag>
              )}
            </Card>
          </div>
        </aside>
      </div>

      {/* barra fixa mobile */}
      <div className="glass fixed inset-x-0 bottom-above-nav z-30 px-gutter lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2 rounded-2xl p-2">
          <Button variant="secondary" icon={ArrowLeft} disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)} className="shrink-0">
            Voltar
          </Button>
          {isLastStep ? (
            canPublish ? (
              <Button variant="primary" block icon={Rocket} loading={saving === 'publish'} disabled={!!saving} onClick={() => save(true)}>
                Publicar
              </Button>
            ) : (
              <Button variant="primary" block icon={Save} loading={saving === 'save'} disabled={!!saving} onClick={() => save(false)}>
                Salvar alterações
              </Button>
            )
          ) : (
            <Button variant="primary" block iconRight={ArrowRight} onClick={() => goTo(stepIndex + 1)}>
              Continuar
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ───────── 5. Revisão ───────── */

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="text-sm text-fg-subtle sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-sm text-fg">{children}</dd>
    </div>
  )
}

function ReviewStep({
  draft,
  plan,
  slug,
  errors,
  draftErrors,
  goTo,
  isNew,
  canPublish,
  saving,
  onSave,
}: {
  draft: TournamentDraft
  plan: StagePlanValidation
  slug: string
  errors: string[]
  draftErrors: string[]
  goTo: (i: number) => void
  isNew: boolean
  canPublish: boolean
  saving: null | 'save' | 'publish'
  onSave: (publish: boolean) => void
}) {
  const editButton = (i: number) => (
    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => goTo(i)}>
      Editar
    </Button>
  )
  return (
    <div className="space-y-5">
      {errors.length > 0 ? (
        <Card className="space-y-3 ring-1 ring-inset ring-danger/40">
          <SectionHeader title={draftErrors.length ? 'Corrija antes de salvar' : 'Corrija antes de publicar'} />
          <ul className="space-y-1.5">
            {errors.map((e) => (
              <li key={e} className="flex gap-2 text-sm text-fg">
                <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                {e}
              </li>
            ))}
          </ul>
          {draftErrors.length === 0 && (
            <p className="text-xs text-fg-subtle">Você já pode salvar como rascunho e terminar os estágios depois.</p>
          )}
        </Card>
      ) : (
        <Card variant="highlight" className="flex items-center gap-3">
          <Check className="size-6 shrink-0 text-win" aria-hidden />
          <p className="text-sm text-fg">Tudo certo. {canPublish ? 'Publique para abrir as inscrições ou salve como rascunho.' : 'Salve para aplicar as alterações.'}</p>
        </Card>
      )}

      <Card>
        <SectionHeader title="Informações" action={editButton(0)} />
        <dl className="divide-y divide-line">
          <ReviewRow label="Nome">{draft.name.trim() || <span className="text-danger">Sem nome</span>}</ReviewRow>
          <ReviewRow label="Endereço">/campeonatos/{slug || '—'}</ReviewRow>
          {draft.tagline && <ReviewRow label="Chamada">{draft.tagline}</ReviewRow>}
          <ReviewRow label="Nível e região">
            {tierLabel[draft.tier]} · {draft.region}
          </ReviewRow>
          <ReviewRow label="Prêmio">
            {draft.prize || 'Sem premiação'}
            {draft.prizePool ? ` (R$ ${formatNumber(draft.prizePool)})` : ''}
          </ReviewRow>
          <ReviewRow label="Destaque">{draft.featured ? 'Sim, aparece no início' : 'Não'}</ReviewRow>
        </dl>
      </Card>

      <Card>
        <SectionHeader title="Inscrições e regras" action={editButton(1)} />
        <dl className="divide-y divide-line">
          <ReviewRow label="Vagas">
            {draft.minTeams === draft.maxTeams ? `${draft.maxTeams} times` : `De ${draft.minTeams} a ${draft.maxTeams} times`}
          </ReviewRow>
          <ReviewRow label="Elenco">
            {draft.minRoster} a {draft.maxRoster} jogadores{draft.minGcLevel ? ` · GC ${draft.minGcLevel}+` : ''}
          </ReviewRow>
          <ReviewRow label="Inscrições">
            {draft.registrationOpensAt ? formatDateTimeAccessible(draft.registrationOpensAt) : '—'} até{' '}
            {draft.registrationClosesAt ? formatDateTimeAccessible(draft.registrationClosesAt) : '—'}
          </ReviewRow>
          <ReviewRow label="Início">{draft.startsAt ? formatDateTimeAccessible(draft.startsAt) : '—'}</ReviewRow>
          <ReviewRow label="Check-in">
            Abre {draft.checkInOpensMinutes} min e fecha {draft.checkInClosesMinutes} min antes de cada partida
          </ReviewRow>
          <ReviewRow label="Confirmação de placar">{draft.reportConfirmMinutes} minutos</ReviewRow>
        </dl>
      </Card>

      <Card className="space-y-3">
        <SectionHeader title="Estágios" action={editButton(2)} />
        <StageFlow draft={draft} plan={plan} />
        <ol className="space-y-2">
          {draft.stages.map((s, i) => (
            <li key={s.id ?? i} className="rounded-xl bg-white/3 px-3 py-2 text-sm ring-1 ring-inset ring-line">
              <span className="font-semibold text-fg">
                {i + 1}. {s.name}
              </span>{' '}
              <span className="text-fg-muted">
                · {stageFormatLabel[s.format]} · {bestOfLabel(s.config.bestOf)}
                {s.config.finalBestOf && s.config.finalBestOf !== s.config.bestOf ? ` (final ${bestOfLabel(s.config.finalBestOf)})` : ''} ·{' '}
                {seedingMethodLabel[s.seeding]}
              </span>
            </li>
          ))}
        </ol>
        <IssueList issues={plan.warnings} />
      </Card>

      <Card>
        <SectionHeader title="Pontuação" action={editButton(3)} />
        {draft.placementPoints.length ? (
          <ul className="flex flex-wrap gap-2">
            {draft.placementPoints.map((p, i) => (
              <li key={i}>
                <Tag>
                  {formatPlacementRange(p.from, p.to)}: {formatNumber(p.points)} pts
                </Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">Sem pontos no ranking.</p>
        )}
      </Card>

      <div className="hidden flex-wrap justify-end gap-3 lg:flex">
        <Button
            variant={canPublish ? 'secondary' : 'primary'}
            icon={Save}
            loading={saving === 'save'}
            disabled={!!saving || draftErrors.length > 0}
            onClick={() => onSave(false)}
          >
            {isNew ? 'Salvar rascunho' : 'Salvar alterações'}
          </Button>
        {canPublish && (
          <Button variant="primary" icon={Rocket} loading={saving === 'publish'} disabled={!!saving || errors.length > 0} onClick={() => onSave(true)}>
            Publicar e abrir inscrições
          </Button>
        )}
      </div>
      {/* mobile: salvar rascunho fica aqui; publicar fica na barra fixa */}
      {canPublish && (
        <div className="lg:hidden">
          <Button variant="secondary" block icon={Save} loading={saving === 'save'} disabled={!!saving || draftErrors.length > 0} onClick={() => onSave(false)}>
            {isNew ? 'Salvar rascunho' : 'Salvar alterações'}
          </Button>
        </div>
      )}
    </div>
  )
}
