import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Check, Hash, Shield, Users } from 'lucide-react'
import { PageHeader, TeamLogo } from '@/components/shared'
import { Button, ButtonLink, Card, EmptyState, Field, Input, Select, Textarea } from '@/components/ui'
import { BRAZIL_STATES, cn, normalizeHex, readableTextOn } from '@/lib'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useMyTeam } from '@/store/selectors'

const SWATCHES = ['#FFB21A', '#FF5A36', '#E5383B', '#D6336C', '#9B5DE5', '#4361EE', '#00A6FB', '#06D6A0', '#2DC653', '#8D99AE']
const TAG_PATTERN = /^[A-Z0-9]{2,5}$/

export default function CreateTeamPage() {
  const navigate = useNavigate()
  const me = useCurrentUser()
  const myTeam = useMyTeam()
  const [name, setName] = useState('')
  const [tag, setTag] = useState('')
  const [color, setColor] = useState(SWATCHES[0])
  const [colorText, setColorText] = useState(SWATCHES[0])
  const [state, setState] = useState(me?.state ?? '')
  const [bio, setBio] = useState('')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  const trimmedName = name.trim().replace(/\s+/g, ' ')
  const nameError = trimmedName.length < 3 || trimmedName.length > 24 ? 'Use de 3 a 24 caracteres.' : undefined
  const tagError = !TAG_PATTERN.test(tag) ? 'Use de 2 a 5 letras maiúsculas ou números.' : undefined
  const colorError = normalizeHex(colorText) ? undefined : 'Informe uma cor em hexadecimal (ex.: #FFB21A).'

  if (myTeam) {
    return (
      <>
        <PageHeader title="Criar time" back="/times" />
        <EmptyState
          variant="page"
          icon={Shield}
          title="Você já faz parte de um time"
          description={`Você está no ${myTeam.name}. Saia dele para criar um time novo.`}
          actions={
            <ButtonLink to={`/times/${myTeam.id}`} variant="primary">
              Ver meu time
            </ButtonLink>
          }
        />
      </>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (nameError || tagError || colorError) return
    setSaving(true)
    const res = useApp.getState().createTeam({ name: trimmedName, tag, color, state: state || undefined, bio: bio.trim() || undefined })
    setSaving(false)
    if (res.ok) {
      useApp.getState().toast({ kind: 'success', title: 'Time criado', description: `${trimmedName} está pronto. Convide seus jogadores.` })
      navigate(`/times/${res.value}`, { replace: true })
    } else {
      useApp.getState().toast({ kind: 'error', title: 'Não foi possível criar o time', description: res.error })
    }
  }

  const preview = { name: trimmedName || 'Seu time', tag: tag || '??', color }
  const ink = readableTextOn(color)

  return (
    <>
      <PageHeader title="Criar time" description="Monte sua equipe, convide jogadores e dispute campeonatos." back="/times" />
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="grid gap-5">
          <Field label="Nome do time" required hint="De 3 a 24 caracteres." error={touched ? nameError : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} icon={Users} maxLength={24} autoComplete="off" />
          </Field>
          <Field label="Tag" required hint="De 2 a 5 caracteres, aparece nas chaves e placares." error={touched || tag ? tagError : undefined}>
            <Input
              value={tag}
              onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
              icon={Hash}
              maxLength={5}
              autoComplete="off"
              className="font-score tracking-widest uppercase"
            />
          </Field>
          <fieldset>
            <legend className="mb-1.5 block text-sm font-medium text-fg">Cor do time</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cores sugeridas">
              {SWATCHES.map((c) => {
                const active = c.toUpperCase() === color.toUpperCase()
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`Cor ${c}`}
                    onClick={() => {
                      setColor(c)
                      setColorText(c)
                    }}
                    className={cn(
                      'grid size-9 place-items-center rounded-lg ring-2 ring-offset-2 ring-offset-surface-2 transition',
                      active ? 'ring-fg' : 'ring-transparent hover:ring-line-strong',
                    )}
                    style={{ background: c }}
                  >
                    {active && <Check className="size-4" style={{ color: readableTextOn(c) }} aria-hidden />}
                  </button>
                )
              })}
            </div>
            <Field label="Cor personalizada" hint="Hexadecimal, ex.: #FFB21A." error={colorError} className="mt-3 max-w-60">
              <Input
                value={colorText}
                maxLength={7}
                onChange={(e) => {
                  const v = e.target.value
                  setColorText(v)
                  const hex = normalizeHex(v)
                  if (hex) setColor(hex)
                }}
                trailing={<span aria-hidden className="size-5 rounded" style={{ background: color }} />}
              />
            </Field>
          </fieldset>
          <Field label="Estado" optional>
            <Select
              value={state}
              onChange={(e) => setState(e.target.value)}
              options={[{ value: '', label: 'Não informar' }, ...BRAZIL_STATES.map((s) => ({ value: s.uf, label: `${s.uf} · ${s.name}` }))]}
            />
          </Field>
          <Field label="Sobre o time" optional>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} showCount rows={3} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" loading={saving}>
              Criar time
            </Button>
            <ButtonLink to="/times" variant="ghost">
              Cancelar
            </ButtonLink>
          </div>
        </Card>

        <aside aria-label="Prévia do time" className="lg:sticky lg:top-24 lg:self-start">
          <Card padding="none" className="overflow-hidden">
            <div className="relative h-20" style={{ background: `linear-gradient(135deg, ${color}, ${color}33)` }}>
              <span className="absolute top-2 right-3 text-[11px] font-semibold tracking-[0.12em] uppercase" style={{ color: ink }}>
                Prévia
              </span>
            </div>
            <div className="-mt-10 flex flex-col items-center gap-2 px-4 pb-5 text-center">
              <TeamLogo team={preview} size={80} ring />
              <div className="min-w-0">
                <p className="truncate font-heading text-xl font-bold">{preview.name}</p>
                <p className="font-score text-sm text-fg-subtle">
                  [{preview.tag}]{state && ` · ${state}`}
                </p>
              </div>
              <div className="mt-1 flex items-center gap-3">
                <TeamLogo team={preview} size={32} />
                <TeamLogo team={preview} size={24} round />
              </div>
            </div>
          </Card>
        </aside>
      </form>
    </>
  )
}
