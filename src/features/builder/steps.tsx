import { Check, Plus, RotateCcw, Star, Trash2 } from 'lucide-react'
import { DEFAULT_PLACEMENT_POINTS, GC_LEVEL_MAX, GC_LEVEL_MIN, type TournamentDraft } from '@/domain'
import type { Tournament } from '@/domain/types'
import { Button, Card, Field, IconButton, Input, NumberStepper, SegmentedControl, Select, SwitchField, Textarea } from '@/components/ui'
import { SectionHeader } from '@/components/shared'
import { cn } from '@/lib/cn'
import { formatPlacementRange, plural } from '@/lib/format'
import { tierLabel } from '@/lib/labels'
import { useSeasons } from '@/store'
import { BANNER_SWATCHES, isoToLocalInput, localInputToIso } from './utils'

export interface StepProps {
  draft: TournamentDraft
  update: (patch: Partial<TournamentDraft>) => void
}

const TIERS: Tournament['tier'][] = ['open', 'amateur', 'pro', 'invitational']

/* ───────── 1. Informações ───────── */

export function InfoStep({ draft, update, slug }: StepProps & { slug: string }) {
  const seasons = useSeasons()
  const [c1, c2] = draft.bannerColors
  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <SectionHeader title="Identidade" />
        <Field label="Nome do campeonato" required hint={`Endereço: /campeonatos/${slug || 'nome-do-campeonato'}`}>
          <Input
            value={draft.name}
            maxLength={60}
            placeholder="Ex.: Copa Arena #4 — Sudeste"
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>
        <Field label="Chamada" optional hint="Aparece no card do campeonato.">
          <Input
            value={draft.tagline ?? ''}
            maxLength={90}
            placeholder="Ex.: 16 times, suíço e playoffs MD3"
            onChange={(e) => update({ tagline: e.target.value })}
          />
        </Field>
        <Field label="Descrição" optional>
          <Textarea
            rows={4}
            maxLength={2000}
            showCount
            value={draft.description}
            placeholder="Conte o que torna este campeonato especial: formato, transmissão, premiação."
            onChange={(e) => update({ description: e.target.value })}
          />
        </Field>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Categoria e região" />
        <Field label="Nível">
          <SegmentedControl
            label="Nível do campeonato"
            block
            value={draft.tier}
            onChange={(tier) => update({ tier })}
            options={TIERS.map((t) => ({ value: t, label: tierLabel[t] }))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Região">
            <Input value={draft.region} maxLength={40} placeholder="Brasil" onChange={(e) => update({ region: e.target.value })} />
          </Field>
          <Field label="Temporada">
            <Select
              value={draft.seasonId}
              onChange={(e) => update({ seasonId: e.target.value })}
              options={seasons.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Premiação" />
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <Field label="Prêmio" optional hint="Como aparece para os jogadores.">
            <Input
              value={draft.prize ?? ''}
              maxLength={80}
              placeholder="Ex.: R$ 2.000 + medalhas"
              onChange={(e) => update({ prize: e.target.value })}
            />
          </Field>
          <Field label="Valor total (R$)" optional hint="Usado para ordenar.">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              value={draft.prizePool ?? ''}
              onChange={(e) => {
                const v = e.target.value === '' ? undefined : Math.max(0, Number(e.target.value))
                update({ prizePool: v })
              }}
            />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Banner" />
        <div
          className="banner-generated relative h-24 overflow-hidden rounded-xl ring-1 ring-inset ring-white/10"
          style={{ '--c1': c1, '--c2': c2 } as React.CSSProperties}
          aria-hidden
        >
          <span className="absolute bottom-3 left-4 font-heading text-lg font-bold text-white drop-shadow">
            {draft.name.trim() || 'Nome do campeonato'}
          </span>
        </div>
        <div role="radiogroup" aria-label="Combinações de cores" className="flex flex-wrap gap-2">
          {BANNER_SWATCHES.map(([a, b]) => {
            const selected = a.toLowerCase() === c1.toLowerCase() && b.toLowerCase() === c2.toLowerCase()
            return (
              <button
                key={a + b}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`Degradê ${a} para ${b}`}
                onClick={() => update({ bannerColors: [a, b] })}
                className={cn(
                  'relative grid size-11 place-items-center rounded-xl ring-2 ring-offset-2 ring-offset-surface-2 transition',
                  selected ? 'ring-fg' : 'ring-transparent hover:ring-line-strong',
                )}
                style={{ backgroundImage: `linear-gradient(135deg, ${a}, ${b})` }}
              >
                {selected && <Check className="size-5 text-white drop-shadow" aria-hidden />}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Cor inicial">
            <Input type="color" value={c1} className="h-11 p-1" onChange={(e) => update({ bannerColors: [e.target.value, c2] })} />
          </Field>
          <Field label="Cor final">
            <Input type="color" value={c2} className="h-11 p-1" onChange={(e) => update({ bannerColors: [c1, e.target.value] })} />
          </Field>
        </div>
        <SwitchField
          label={
            <span className="inline-flex items-center gap-1.5">
              <Star className="size-4 text-gold" aria-hidden /> Destacar na página inicial
            </span>
          }
          description="Campeonatos em destaque aparecem no topo do início e da lista."
          checked={!!draft.featured}
          onChange={(featured) => update({ featured })}
        />
      </Card>
    </div>
  )
}

/* ───────── 2. Inscrições e regras ───────── */

function DateField({ label, value, onChange, hint }: { label: string; value: string; onChange: (iso: string) => void; hint?: string }) {
  return (
    <Field label={label} required hint={hint}>
      <Input type="datetime-local" value={isoToLocalInput(value)} onChange={(e) => onChange(localInputToIso(e.target.value))} />
    </Field>
  )
}

function StepperField({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
}: {
  label: string
  hint?: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-fg">{label}</p>
        {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
      </div>
      <NumberStepper label={label} value={value} onChange={onChange} min={min} max={max} step={step} />
    </div>
  )
}

export function RulesStep({ draft, update }: StepProps) {
  const gcOptions = [
    { value: '', label: 'Sem mínimo' },
    ...Array.from({ length: GC_LEVEL_MAX - GC_LEVEL_MIN + 1 }, (_, i) => ({ value: String(i + GC_LEVEL_MIN), label: `GC ${i + GC_LEVEL_MIN}+` })),
  ]
  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <SectionHeader title="Vagas e elenco" />
        <div className="grid gap-4 md:grid-cols-2">
          <StepperField label="Mínimo de times" hint="Abaixo disso o campeonato não começa." value={draft.minTeams} min={2} max={128} onChange={(minTeams) => update({ minTeams })} />
          <StepperField label="Máximo de times" hint="Vagas disponíveis." value={draft.maxTeams} min={2} max={128} onChange={(maxTeams) => update({ maxTeams })} />
          <StepperField label="Elenco mínimo" hint="Titulares obrigatórios." value={draft.minRoster} min={5} max={8} onChange={(minRoster) => update({ minRoster })} />
          <StepperField label="Elenco máximo" hint="Com reservas e técnico." value={draft.maxRoster} min={5} max={8} onChange={(maxRoster) => update({ maxRoster })} />
        </div>
        <Field label="Nível GC mínimo" optional hint="Cada jogador do elenco precisa ter pelo menos este nível.">
          <Select
            value={draft.minGcLevel != null ? String(draft.minGcLevel) : ''}
            onChange={(e) => update({ minGcLevel: e.target.value ? Number(e.target.value) : undefined })}
            options={gcOptions}
          />
        </Field>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Datas" />
        <div className="grid gap-4 md:grid-cols-3">
          <DateField label="Abertura das inscrições" value={draft.registrationOpensAt} onChange={(registrationOpensAt) => update({ registrationOpensAt })} />
          <DateField label="Fim das inscrições" value={draft.registrationClosesAt} onChange={(registrationClosesAt) => update({ registrationClosesAt })} />
          <DateField label="Início do campeonato" value={draft.startsAt} onChange={(startsAt) => update({ startsAt })} />
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Check-in e placares" />
        <div className="grid gap-4 md:grid-cols-2">
          <StepperField
            label="Check-in abre"
            hint="Minutos antes de cada partida."
            value={draft.checkInOpensMinutes}
            min={5}
            max={240}
            step={5}
            onChange={(checkInOpensMinutes) => update({ checkInOpensMinutes })}
          />
          <StepperField
            label="Check-in fecha"
            hint="Minutos antes; depois disso é W.O."
            value={draft.checkInClosesMinutes}
            min={0}
            max={120}
            step={1}
            onChange={(checkInClosesMinutes) => update({ checkInClosesMinutes })}
          />
          <StepperField
            label="Prazo para confirmar placar"
            hint="Minutos até o placar ser confirmado automaticamente."
            value={draft.reportConfirmMinutes}
            min={5}
            max={1440}
            step={5}
            onChange={(reportConfirmMinutes) => update({ reportConfirmMinutes })}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionHeader title="Regulamento" />
        <Field label="Regras" hint="Uma regra por linha. Os capitães aceitam o regulamento ao inscrever o time.">
          <Textarea rows={10} maxLength={8000} value={draft.rules} onChange={(e) => update({ rules: e.target.value })} />
        </Field>
      </Card>
    </div>
  )
}

/* ───────── 4. Pontuação ───────── */

export function PointsStep({ draft, update }: StepProps) {
  const rows = draft.placementPoints
  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) =>
    update({ placementPoints: rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) })
  const addRow = () => {
    const last = rows[rows.length - 1]
    const from = last ? last.to + 1 : 1
    update({ placementPoints: [...rows, { from, to: from, points: last ? Math.max(0, Math.floor(last.points / 2)) : 100 }] })
  }
  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Pontos por colocação"
        action={
          <Button
            size="sm"
            variant="ghost"
            icon={RotateCcw}
            onClick={() => update({ placementPoints: DEFAULT_PLACEMENT_POINTS.map((p) => ({ ...p })) })}
          >
            Restaurar padrão
          </Button>
        }
      />
      <p className="text-sm text-fg-muted">Os pontos entram no ranking da temporada quando o campeonato é finalizado.</p>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-white/4 p-4 text-sm text-fg-muted">Nenhuma faixa: o campeonato não vai somar pontos no ranking.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_1fr_1.3fr_auto] items-end gap-2 rounded-xl bg-white/3 p-3 ring-1 ring-inset ring-line">
              <Field label="De">
                <Input type="number" min={1} value={r.from} onChange={(e) => setRow(i, { from: Math.max(1, Number(e.target.value) || 1) })} />
              </Field>
              <Field label="Até">
                <Input type="number" min={1} value={r.to} onChange={(e) => setRow(i, { to: Math.max(1, Number(e.target.value) || 1) })} />
              </Field>
              <Field label="Pontos">
                <Input type="number" min={0} step={10} value={r.points} onChange={(e) => setRow(i, { points: Math.max(0, Number(e.target.value) || 0) })} />
              </Field>
              <IconButton
                icon={Trash2}
                label={`Remover faixa ${formatPlacementRange(r.from, r.to)}`}
                onClick={() => update({ placementPoints: rows.filter((_, idx) => idx !== i) })}
              />
            </li>
          ))}
        </ol>
      )}
      <Button variant="secondary" icon={Plus} onClick={addRow}>
        Adicionar faixa
      </Button>
      <p className="text-xs text-fg-subtle">{plural(rows.length, 'faixa configurada', 'faixas configuradas')}.</p>
    </Card>
  )
}
