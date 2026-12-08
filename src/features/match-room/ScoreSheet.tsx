import { useState } from 'react'
import { ClipboardCheck, Flag, Plus, Trash2 } from 'lucide-react'
import type { CsMap, Match, Team } from '@/domain/types'
import { ACTIVE_MAP_POOL, validateScore, type MapScore } from '@/domain/score'
import { useApp } from '@/store/useApp'
import { Button, ResponsiveSheet, SheetError } from '@/components/ui'
import { Field, GcLinkField, NumberStepper, Select, Textarea, validateGcLink } from '@/components/ui/forms'
import { bestOfLabel } from '@/lib/labels'

export interface ScoreSheetProps {
  open: boolean
  onClose: () => void
  match: Match
  teamA?: Team
  teamB?: Team
  mode: 'report' | 'contest'
}

/** Folha para informar ou contestar o placar (MD1 em rounds; MD3/MD5 em mapas com rounds opcionais). */
export function ScoreSheet({ open, onClose, match, teamA, teamB, mode }: ScoreSheetProps) {
  const bo1 = match.bestOf === 1
  const [scoreA, setScoreA] = useState(bo1 ? 13 : 0)
  const [scoreB, setScoreB] = useState(0)
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [bo1Map, setBo1Map] = useState<CsMap | ''>('')
  const [maps, setMaps] = useState<MapScore[]>([])
  const [error, setError] = useState<string | null>(null)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const nameA = teamA?.name ?? 'Time A'
  const nameB = teamB?.name ?? 'Time B'
  const dirty = url !== '' || text !== '' || maps.length > 0 || scoreB !== 0

  function updateMap(i: number, patch: Partial<MapScore>) {
    setMaps((prev) => prev.map((m, j) => (j === i ? { ...m, ...patch } : m)))
  }

  function submit() {
    setError(null)
    const finalMaps: MapScore[] | undefined = bo1 ? (bo1Map ? [{ map: bo1Map, roundsA: scoreA, roundsB: scoreB }] : undefined) : maps.length ? maps : undefined
    const v = validateScore(match.bestOf, scoreA, scoreB, { maps: finalMaps })
    const linkErr = validateGcLink(url)
    setUrlError(linkErr)
    if (!v.ok) return setError(v.error)
    if (linkErr) return
    if (mode === 'contest' && text.trim().length < 5) return setError('Explique o motivo da contestação.')
    setLoading(true)
    const store = useApp.getState()
    const res =
      mode === 'report'
        ? store.reportScore(match.id, { scoreA, scoreB, matchUrl: url.trim(), maps: finalMaps, note: text.trim() || undefined })
        : store.contestScore(match.id, { scoreA, scoreB, matchUrl: url.trim(), maps: finalMaps, reason: text.trim() })
    setLoading(false)
    if (!res.ok) {
      setError(res.error)
      store.toast({ kind: 'error', title: mode === 'report' ? 'Não foi possível enviar o placar' : 'Não foi possível contestar', description: res.error })
      return
    }
    store.toast(
      mode === 'report'
        ? { kind: 'success', title: 'Placar enviado', description: 'O capitão adversário precisa confirmar.' }
        : { kind: 'success', title: 'Placar contestado', description: 'A organização vai conferir o link da partida.' },
    )
    onClose()
  }

  const unit = bo1 ? 'rounds' : 'mapas'
  const max = bo1 ? 40 : Math.ceil(match.bestOf / 2)

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      dirty={dirty}
      size="md"
      icon={mode === 'report' ? ClipboardCheck : Flag}
      iconTone={mode === 'report' ? 'brand' : 'dispute'}
      title={mode === 'report' ? 'Informar placar' : 'Contestar placar'}
      description={`${bestOfLabel(match.bestOf)} · placar em ${unit}${bo1 ? ' (ex.: 13–9)' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant={mode === 'report' ? 'primary' : 'danger'} loading={loading}>
            {mode === 'report' ? 'Enviar placar' : 'Enviar contestação'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
          <div className="min-w-0 text-center">
            <p className="mb-2 truncate text-sm font-semibold text-fg">{nameA}</p>
            <NumberStepper value={scoreA} onChange={setScoreA} min={0} max={max} size="lg" label={`${unit} de ${nameA}`} className="mx-auto" />
          </div>
          <span className="pb-3 font-heading text-xl text-fg-subtle" aria-hidden>
            ×
          </span>
          <div className="min-w-0 text-center">
            <p className="mb-2 truncate text-sm font-semibold text-fg">{nameB}</p>
            <NumberStepper value={scoreB} onChange={setScoreB} min={0} max={max} size="lg" label={`${unit} de ${nameB}`} className="mx-auto" />
          </div>
        </div>

        {bo1 ? (
          <Field label="Mapa" optional>
            <Select
              value={bo1Map}
              onChange={(e) => setBo1Map(e.target.value as CsMap | '')}
              placeholder="Selecione o mapa"
              options={ACTIVE_MAP_POOL.map((m) => ({ value: m, label: m }))}
            />
          </Field>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-fg">
                Rounds por mapa <span className="font-normal text-fg-subtle">(opcional)</span>
              </p>
              {maps.length < match.bestOf && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  icon={Plus}
                  onClick={() => {
                    const used = new Set(maps.map((m) => m.map))
                    const next = ACTIVE_MAP_POOL.find((m) => !used.has(m)) ?? ACTIVE_MAP_POOL[0]
                    setMaps((p) => [...p, { map: next as CsMap, roundsA: 13, roundsB: 0 }])
                  }}
                >
                  Adicionar mapa
                </Button>
              )}
            </div>
            {maps.map((m, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl bg-white/3 p-3 ring-1 ring-line sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                <Select
                  aria-label={`Mapa ${i + 1}`}
                  value={m.map}
                  onChange={(e) => updateMap(i, { map: e.target.value as CsMap })}
                  options={ACTIVE_MAP_POOL.map((x) => ({ value: x, label: x }))}
                />
                <Button type="button" size="sm" variant="ghost" icon={Trash2} aria-label={`Remover mapa ${i + 1}`} onClick={() => setMaps((p) => p.filter((_, j) => j !== i))} className="sm:order-last" />
                <NumberStepper value={m.roundsA} onChange={(v) => updateMap(i, { roundsA: v })} min={0} max={40} label={`Rounds de ${nameA} no mapa ${i + 1}`} />
                <NumberStepper value={m.roundsB} onChange={(v) => updateMap(i, { roundsB: v })} min={0} max={40} label={`Rounds de ${nameB} no mapa ${i + 1}`} />
              </div>
            ))}
          </div>
        )}

        <GcLinkField value={url} onChange={(v) => { setUrl(v); setUrlError(null) }} error={urlError} />

        <Field
          label={mode === 'report' ? 'Observação' : 'Motivo da contestação'}
          optional={mode === 'report'}
          required={mode === 'contest'}
          hint={mode === 'contest' ? 'Conte o que está errado no placar informado.' : undefined}
        >
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} showCount />
        </Field>

        {error && <SheetError>{error}</SheetError>}
      </div>
    </ResponsiveSheet>
  )
}
