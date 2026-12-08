import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Check, ClipboardCheck, ScrollText, ShieldAlert, Trophy, UserPlus, Users, X } from 'lucide-react'
import { PageHeader, PlayerAvatar, TeamLogo, TournamentMark } from '@/components/shared'
import { Button, ButtonLink, Card, Checkbox, EmptyState, GcChip, Tag } from '@/components/ui'
import { useApp } from '@/store/useApp'
import { useClock, useCurrentUser, useIsCaptain, useMyTeam, useTeamMembers, useTeamRegistration, useTournament, useTournamentSlots } from '@/store/selectors'
import { MIN_PLAYERS_TO_REGISTER } from '@/domain/constants'
import { rosterSlotLabel, rosterSlotPluralLabel, tierLabel } from '@/lib/labels'
import { formatMatchDateTime, plural } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { RosterSlot } from '@/domain/types'

const SLOTS: RosterSlot[] = ['starter', 'reserve', 'coach']

interface CheckItem {
  ok: boolean
  label: string
  detail?: string
}

export default function RegisterTeamPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const now = useClock()
  const me = useCurrentUser()
  const tournament = useTournament(id)
  const team = useMyTeam()
  const isCaptain = useIsCaptain(team?.id)
  const members = useTeamMembers(team?.id)
  const existing = useTeamRegistration(id, team?.id)
  const slots = useTournamentSlots(id)

  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Seleção padrão: titulares e coach (sem banidos)
  const defaultSelection = useMemo(
    () => new Set(members.filter((m) => m.member.slot !== 'reserve' && !m.user.bannedAt).map((m) => m.user.id)),
    [members],
  )
  const chosen = selected ?? defaultSelection

  if (!tournament || tournament.deletedAt) {
    return (
      <>
        <PageHeader title="Inscrição" back="/campeonatos" />
        <EmptyState
          variant="page"
          icon={Trophy}
          title="Campeonato não encontrado"
          description="Ele pode ter sido removido ou o link está incorreto."
          actions={<ButtonLink to="/campeonatos" variant="primary">Ver campeonatos</ButtonLink>}
        />
      </>
    )
  }

  const header = (
    <PageHeader
      title="Inscrição"
      description={`Inscreva seu time na ${tournament.name}`}
      back={`/campeonatos/${tournament.id}`}
      breadcrumb={[
        { label: 'Campeonatos', to: '/campeonatos' },
        { label: tournament.name, to: `/campeonatos/${tournament.id}` },
        { label: 'Inscrição' },
      ]}
    />
  )

  if (!me || !team) {
    return (
      <>
        {header}
        <EmptyState
          variant="page"
          invite
          icon={Users}
          title="Você precisa de um time"
          description="Somente capitães podem inscrever times em campeonatos. Crie seu time ou encontre um que esteja procurando jogadores."
          actions={
            <>
              <ButtonLink to="/times/novo" variant="primary" icon={UserPlus}>
                Criar time
              </ButtonLink>
              <ButtonLink to="/free-agents" variant="secondary">
                Procurar time
              </ButtonLink>
            </>
          }
        />
      </>
    )
  }

  if (!isCaptain) {
    return (
      <>
        {header}
        <EmptyState
          variant="page"
          icon={ShieldAlert}
          title="Apenas o capitão pode inscrever o time"
          description={`Peça ao capitão do ${team.name} para fazer a inscrição neste campeonato.`}
          actions={
            <>
              <ButtonLink to={`/times/${team.id}`} variant="primary">
                Ver meu time
              </ButtonLink>
              <ButtonLink to={`/campeonatos/${tournament.id}`} variant="secondary">
                Voltar ao campeonato
              </ButtonLink>
            </>
          }
        />
      </>
    )
  }

  const t = tournament
  const slotOf = new Map(members.map((m) => [m.user.id, m.member.slot]))
  const chosenMembers = members.filter((m) => chosen.has(m.user.id))
  const countBySlot = (slot: RosterSlot) => chosenMembers.filter((m) => m.member.slot === slot).length
  const players = chosenMembers.filter((m) => slotOf.get(m.user.id) !== 'coach')
  const minPlayers = Math.max(MIN_PLAYERS_TO_REGISTER, t.minRoster)
  const opensAt = Date.parse(t.registrationOpensAt)
  const closesAt = Date.parse(t.registrationClosesAt)
  const regOpen = t.status === 'registration' && now >= opensAt && now <= closesAt
  const belowGc = t.minGcLevel ? players.filter((m) => m.user.gcLevel < (t.minGcLevel ?? 0)) : []
  const banned = chosenMembers.filter((m) => !!m.user.bannedAt)

  const checks: CheckItem[] = [
    {
      ok: regOpen,
      label: 'Inscrições abertas',
      detail: regOpen
        ? `Até ${formatMatchDateTime(t.registrationClosesAt)}`
        : t.status === 'registration' && now < opensAt
          ? `Abrem em ${formatMatchDateTime(t.registrationOpensAt)}`
          : 'O período de inscrição não está aberto',
    },
    {
      ok: true,
      label: 'Vagas',
      detail: slots.full
        ? `Vagas preenchidas (${slots.approved}/${slots.max}): sua inscrição entra na lista de espera`
        : `${slots.approved}/${slots.max} times aprovados`,
    },
    { ok: !existing, label: 'Time ainda não inscrito', detail: existing ? 'Seu time já tem uma inscrição ativa' : undefined },
    { ok: !team.bannedAt, label: 'Time sem suspensão', detail: team.bannedAt ? 'Seu time está suspenso' : undefined },
    {
      ok: players.length >= minPlayers,
      label: `Mínimo de ${minPlayers} jogadores`,
      detail: `${plural(players.length, 'jogador selecionado', 'jogadores selecionados')} (sem contar o coach)`,
    },
    {
      ok: chosenMembers.length <= t.maxRoster,
      label: `Máximo de ${plural(t.maxRoster, 'pessoa', 'pessoas')} no elenco`,
      detail: `${chosenMembers.length}/${t.maxRoster} selecionados`,
    },
    {
      ok: belowGc.length === 0,
      label: t.minGcLevel ? `Nível GC mínimo ${t.minGcLevel}` : 'Sem nível GC mínimo',
      detail: belowGc.length ? `Abaixo do mínimo: ${belowGc.map((m) => m.user.nickname).join(', ')}` : undefined,
    },
    {
      ok: banned.length === 0,
      label: 'Nenhum jogador suspenso',
      detail: banned.length ? `Suspensos: ${banned.map((m) => m.user.nickname).join(', ')}` : undefined,
    },
  ]
  const allOk = checks.every((c) => c.ok)
  const canSubmit = allOk && accepted && !submitting

  const toggle = (userId: string) => {
    const next = new Set(chosen)
    if (next.has(userId)) next.delete(userId)
    else next.add(userId)
    setSelected(next)
  }

  const submit = () => {
    setSubmitting(true)
    const res = useApp.getState().registerTeam(t.id, [...chosen])
    setSubmitting(false)
    if (res.ok) {
      useApp.getState().toast({
        kind: 'success',
        title: 'Inscrição enviada',
        description: slots.full
          ? `O ${team.name} entrou na lista de espera da ${t.name}.`
          : `O ${team.name} foi inscrito na ${t.name} e aguarda aprovação da organização.`,
      })
      navigate(`/campeonatos/${t.id}`)
    } else {
      useApp.getState().toast({ kind: 'error', title: 'Não foi possível inscrever', description: res.error })
    }
  }

  return (
    <>
      {header}

      <Card className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <TournamentMark tournament={t} size={48} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-fg">{t.name}</p>
            <p className="text-sm text-fg-muted">
              {tierLabel[t.tier]} · {t.region} · início {formatMatchDateTime(t.startsAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <TeamLogo team={team} size={40} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-fg">{team.name}</p>
            <p className="text-sm text-fg-muted">Você é o capitão</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-fg">
                <Users className="size-5 text-brand" aria-hidden />
                Elenco inscrito
              </h2>
              <div className="flex flex-wrap gap-2" aria-live="polite">
                {SLOTS.map((s) => (
                  <Tag key={s} size="sm" tone="neutral">
                    {rosterSlotPluralLabel[s]}: {countBySlot(s)}
                  </Tag>
                ))}
                <Tag size="sm" tone={chosenMembers.length > t.maxRoster ? 'loss' : 'info'}>
                  Total {chosenMembers.length}/{t.maxRoster}
                </Tag>
              </div>
            </div>
            <div className="space-y-5">
              {SLOTS.map((slot) => {
                const group = members.filter((m) => m.member.slot === slot)
                if (group.length === 0) return null
                return (
                  <fieldset key={slot}>
                    <legend className="mb-2 text-xs font-semibold tracking-wider text-fg-subtle uppercase">
                      {rosterSlotPluralLabel[slot]}
                    </legend>
                    <ul className="space-y-2">
                      {group.map((m) => {
                        const isOn = chosen.has(m.user.id)
                        const lowGc = slot !== 'coach' && !!t.minGcLevel && m.user.gcLevel < t.minGcLevel
                        return (
                          <li
                            key={m.user.id}
                            className={cn(
                              'flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors',
                              isOn ? 'border-brand/40 bg-brand/5' : 'border-line bg-white/2',
                            )}
                          >
                            <Checkbox
                              checked={isOn}
                              onChange={() => toggle(m.user.id)}
                              aria-label={`Incluir ${m.user.nickname} no elenco`}
                            />
                            <PlayerAvatar user={m.user} size={32} captain={m.isCaptain} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-fg">{m.user.nickname}</p>
                              <p className="text-xs text-fg-muted">
                                {rosterSlotLabel[slot]}
                                {m.isCaptain ? ' · Capitão' : ''}
                                {m.user.bannedAt ? ' · Suspenso' : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {lowGc && (
                                <Tag size="sm" tone="loss">
                                  Abaixo do mínimo
                                </Tag>
                              )}
                              <GcChip level={m.user.gcLevel} />
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </fieldset>
                )
              })}
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg">
              <ScrollText className="size-5 text-brand" aria-hidden />
              Regras do campeonato
            </h2>
            <ul className="mb-3 grid gap-2 text-sm text-fg-muted sm:grid-cols-2">
              <li>Elenco: {minPlayers} a {t.maxRoster} pessoas (coach incluso no máximo)</li>
              <li>{t.minGcLevel ? `Nível GC mínimo: ${t.minGcLevel}` : 'Sem nível GC mínimo'}</li>
              <li>Check-in abre {t.checkInOpensMinutes} min antes de cada partida</li>
              <li>W.O. se o check-in não for feito até {t.checkInClosesMinutes} min antes</li>
              <li>Placar confirmado automaticamente após {t.reportConfirmMinutes} min</li>
              <li>Partidas jogadas na GamersClub</li>
            </ul>
            {t.rules && (
              <div className="max-h-56 overflow-y-auto rounded-xl bg-white/3 p-3 text-sm whitespace-pre-line text-fg-muted">
                {t.rules}
              </div>
            )}
            <Checkbox
              className="mt-4"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              label="Li e aceito as regras do campeonato"
              description="O elenco fica travado enquanto o time estiver disputando o campeonato."
            />
          </Card>
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start" aria-label="Checklist de inscrição">
          <Card variant={allOk ? 'highlight' : 'base'}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg">
              <ClipboardCheck className="size-5 text-brand" aria-hidden />
              Checklist
            </h2>
            <ul className="space-y-3">
              {checks.map((c) => (
                <li key={c.label} className="flex gap-3">
                  <span
                    className={cn(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
                      c.ok ? 'bg-win/20 text-win' : 'bg-loss/20 text-loss-fg',
                    )}
                  >
                    {c.ok ? <Check className="size-3.5" aria-label="Ok" /> : <X className="size-3.5" aria-label="Pendente" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', c.ok ? 'text-fg' : 'text-loss-fg')}>{c.label}</p>
                    {c.detail && <p className="text-xs text-fg-muted">{c.detail}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <Button
              className="mt-5"
              variant="primary"
              icon={UserPlus}
              block
              disabled={!canSubmit}
              loading={submitting}
              onClick={submit}
            >
              Confirmar inscrição
            </Button>
            {allOk && !accepted && <p className="mt-2 text-center text-xs text-fg-muted">Aceite as regras para confirmar.</p>}
            {existing && (
              <ButtonLink className="mt-2" to={`/campeonatos/${t.id}`} variant="ghost" block>
                Ver inscrição no campeonato
              </ButtonLink>
            )}
          </Card>
        </aside>
      </div>
    </>
  )
}
