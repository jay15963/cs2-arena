import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowLeftRight, ExternalLink, Lock, LogOut, Save, Search, ShieldCheck, UserRound, UserX, Users } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { FilterChip, GcChip, Tag } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Field, Fieldset, GcLinkField, Input, NumberStepper, Select, Textarea, validateGcLink } from '@/components/ui/forms'
import { TeamLogo } from '@/components/ui/TeamLogo'
import { PageHeader } from '@/components/shared/PageHeader'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { PositionBadges } from '@/components/shared/PositionBadges'
import { InstallCard } from '@/components/shared/InstallPrompt'
import { useShell } from '@/components/layout'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useIsCaptain, useMyTeam, useTeamLock } from '@/store/selectors'
import type { ProfilePatch } from '@/store/actions'
import type { PlayerPosition, User } from '@/domain/types'
import { BRAZIL_STATES, GC_LEVEL_MAX, GC_LEVEL_MIN, POSITIONS, positionDescription, positionLabel, userRoleLabel } from '@/lib/labels'
import { formatDateLong } from '@/lib/format'

const STATE_OPTIONS = BRAZIL_STATES.map((s) => ({ value: s.uf, label: `${s.uf} — ${s.name}` }))

interface FormState {
  nickname: string
  realName: string
  state: string
  bio: string
  positions: PlayerPosition[]
  gcLevel: number
  gcProfileUrl: string
}

function toForm(u: User): FormState {
  return {
    nickname: u.nickname,
    realName: u.realName ?? '',
    state: u.state ?? '',
    bio: u.bio ?? '',
    positions: [...u.positions],
    gcLevel: u.gcLevel,
    gcProfileUrl: u.gcProfileUrl ?? '',
  }
}

export default function ProfilePage() {
  const user = useCurrentUser()
  if (!user) return <PageHeader title="Meu perfil" description="Entre para ver e editar seu perfil" />
  return <ProfileContent key={user.id} user={user} />
}

function ProfileContent({ user }: { user: User }) {
  const team = useMyTeam()
  const isCaptain = useIsCaptain(team?.id)
  const lock = useTeamLock(team?.id)
  const shell = useShell()
  const updateProfile = useApp((s) => s.updateProfile)
  const leaveTeam = useApp((s) => s.leaveTeam)

  const [form, setForm] = useState<FormState>(() => toForm(user))
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [leaveOpen, setLeaveOpen] = useState(false)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(user))

  function togglePosition(p: PlayerPosition) {
    set('positions', form.positions.includes(p) ? form.positions.filter((x) => x !== p) : [...form.positions, p])
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    const nick = form.nickname.trim()
    if (nick.length < 2) next.nickname = 'O nickname precisa ter pelo menos 2 caracteres.'
    else if (nick.length > 24) next.nickname = 'O nickname pode ter no máximo 24 caracteres.'
    const gcErr = validateGcLink(form.gcProfileUrl.trim(), false)
    if (gcErr) next.gcProfileUrl = gcErr
    if (form.bio.length > 280) next.bio = 'A bio pode ter no máximo 280 caracteres.'
    setErrors(next)
    if (Object.values(next).some(Boolean)) return

    const patch: ProfilePatch = {
      nickname: nick,
      // '' limpa o campo no store (undefined = não alterar)
      realName: form.realName.trim(),
      state: form.state,
      bio: form.bio.trim(),
      positions: form.positions,
      gcLevel: form.gcLevel,
      gcProfileUrl: form.gcProfileUrl.trim(),
    }
    const res = updateProfile(patch)
    useApp.getState().toast(
      res.ok
        ? { kind: 'success', title: 'Perfil atualizado', description: 'Suas informações foram salvas.' }
        : { kind: 'error', title: 'Não foi possível salvar', description: res.error },
    )
  }

  function confirmLeave() {
    const res = leaveTeam()
    setLeaveOpen(false)
    useApp.getState().toast(
      res.ok
        ? { kind: 'success', title: 'Você saiu do time', description: team ? `Você não faz mais parte do ${team.name}.` : undefined }
        : { kind: 'error', title: 'Não foi possível sair do time', description: res.error },
    )
  }

  return (
    <>
      <PageHeader
        title="Meu perfil"
        description="Seus dados de jogador, time e preferências da conta"
        actions={
          <ButtonLink to={`/jogadores/${user.id}`} icon={UserRound}>
            Ver perfil público
          </ButtonLink>
        }
      />

      {/* Cabeçalho do jogador */}
      <Card className="mb-6 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <PlayerAvatar user={user} size={88} ring captain={isCaptain} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-heading text-2xl font-bold">{user.nickname}</h2>
              {user.role === 'admin' && (
                <Tag tone="admin" icon={ShieldCheck} size="sm">
                  {userRoleLabel.admin}
                </Tag>
              )}
              <GcChip level={user.gcLevel} />
            </div>
            {user.realName && <p className="text-sm text-fg-muted">{user.realName}</p>}
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs text-fg-subtle">Steam ID</dt>
                <dd className="truncate font-mono text-fg-muted">{user.steamId}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-fg-subtle">Time atual</dt>
                <dd>
                  {team ? (
                    <Link to={`/times/${team.id}`} className="inline-flex max-w-full items-center gap-2 font-semibold hover:text-brand-soft">
                      <TeamLogo team={team} size={20} />
                      <span className="truncate">{team.name}</span>
                    </Link>
                  ) : (
                    <span className="text-fg-muted">Sem time</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-fg-subtle">Estado</dt>
                <dd className="text-fg-muted">{user.state ?? 'Não informado'}</dd>
              </div>
              <div>
                <dt className="text-xs text-fg-subtle">Membro desde</dt>
                <dd className="text-fg-muted">{formatDateLong(user.createdAt)}</dd>
              </div>
            </dl>
            <div className="mt-3">
              {user.positions.length ? (
                <PositionBadges positions={user.positions} />
              ) : (
                <p className="text-sm text-fg-muted">Nenhuma posição definida</p>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {/* Formulário */}
        <Card as="section" aria-labelledby="editar-perfil">
          <CardHeader id="editar-perfil" as="h2" title="Editar perfil" />
          <form onSubmit={submit} noValidate className="mt-4 grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nickname" required error={errors.nickname}>
                <Input value={form.nickname} onChange={(e) => set('nickname', e.target.value)} maxLength={24} autoComplete="nickname" />
              </Field>
              <Field label="Nome real" optional hint="Visível só no seu perfil.">
                <Input value={form.realName} onChange={(e) => set('realName', e.target.value)} autoComplete="name" />
              </Field>
              <Field label="Estado (UF)" optional>
                <Select value={form.state} onChange={(e) => set('state', e.target.value)} placeholder="Selecione…" options={STATE_OPTIONS} />
              </Field>
              <Field label="Nível GamersClub" hint={`De ${GC_LEVEL_MIN} a ${GC_LEVEL_MAX}, autodeclarado.`}>
                <NumberStepper value={form.gcLevel} onChange={(v) => set('gcLevel', v)} min={GC_LEVEL_MIN} max={GC_LEVEL_MAX} />
              </Field>
            </div>

            <GcLinkField
              value={form.gcProfileUrl}
              onChange={(v) => set('gcProfileUrl', v)}
              label="Link do perfil na GamersClub"
              required={false}
              error={errors.gcProfileUrl}
            />

            <Fieldset legend="Posições" hint="Selecione todas as funções que você joga.">
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((p) => (
                  <FilterChip key={p} pressed={form.positions.includes(p)} onClick={() => togglePosition(p)} title={positionDescription[p]}>
                    {positionLabel[p]}
                  </FilterChip>
                ))}
              </div>
            </Fieldset>

            <Field label="Bio" optional error={errors.bio}>
              <Textarea
                value={form.bio}
                onChange={(e) => set('bio', e.target.value)}
                rows={4}
                maxLength={280}
                showCount
                placeholder="Conte um pouco sobre seu estilo de jogo e disponibilidade"
              />
            </Field>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" disabled={!dirty} onClick={() => { setForm(toForm(user)); setErrors({}) }}>
                Descartar alterações
              </Button>
              <Button type="submit" variant="primary" icon={Save} disabled={!dirty}>
                Salvar perfil
              </Button>
            </div>
          </form>
        </Card>

        {/* Coluna lateral */}
        <div className="grid content-start gap-6">
          <Card as="section" aria-labelledby="meu-time">
            <CardHeader id="meu-time" as="h2" title="Meu time" />
            {team ? (
              <div className="mt-4 grid gap-4">
                <Link to={`/times/${team.id}`} className="flex items-center gap-3 rounded-xl bg-white/4 p-3 ring-1 ring-line ring-inset hover:bg-white/8">
                  <TeamLogo team={team} size={44} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{team.name}</span>
                    <span className="block text-xs text-fg-muted">{isCaptain ? 'Você é o capitão' : 'Membro do elenco'}</span>
                  </span>
                </Link>
                {lock && (
                  <p className="flex items-start gap-2 text-xs text-fg-muted">
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    Elenco travado durante o campeonato {lock.name}.
                  </p>
                )}
                <Button variant="danger" icon={UserX} block onClick={() => setLeaveOpen(true)}>
                  Sair do time
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3">
                <p className="text-sm text-fg-muted">Você ainda não faz parte de um time. Encontre uma equipe ou crie a sua.</p>
                <ButtonLink to="/free-agents" variant="primary" icon={Search} block>
                  Procurar time nos free agents
                </ButtonLink>
                <ButtonLink to="/times/novo" icon={Users} block>
                  Criar time
                </ButtonLink>
              </div>
            )}
          </Card>

          <Card as="section" aria-labelledby="conta">
            <CardHeader id="conta" as="h2" title="Conta" />
            <div className="mt-4 grid gap-2">
              <Button icon={ArrowLeftRight} block onClick={shell.openSwitchAccount}>
                Trocar conta de demonstração
              </Button>
              <ButtonLink to={`/jogadores/${user.id}`} variant="ghost" icon={ExternalLink} block>
                Ver como os outros me veem
              </ButtonLink>
              <Button variant="ghost" icon={LogOut} block onClick={shell.logout}>
                Sair
              </Button>
            </div>
          </Card>

          <InstallCard hasTeam={!!team} />
        </div>
      </div>

      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={confirmLeave}
        title="Sair do time?"
        description={
          team
            ? `Você deixará o ${team.name}${isCaptain ? '. Como capitão, transfira a capitania antes se houver outros membros' : ''}. Para voltar, será preciso um novo convite.`
            : undefined
        }
        confirmLabel="Sair do time"
        variant="danger"
        icon={UserX}
        iconTone="loss"
      />
    </>
  )
}
