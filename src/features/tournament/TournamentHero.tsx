import { useState } from 'react'
import { Archive, CalendarDays, Coins, Gauge, MapPin, Settings2, Swords, UserPlus, Users, Network, LogOut } from 'lucide-react'
import type { Match, Registration, Team, Tournament } from '@/domain/types'
import { TournamentBanner } from '@/components/shared'
import { Button, ButtonLink, ConfirmDialog, RegistrationStatusPill, Tag, TournamentStatusPill } from '@/components/ui'
import { useApp } from '@/store/useApp'
import { formatCurrency, formatDateLong, formatOverlineDate } from '@/lib/format'
import { tierLabel } from '@/lib/labels'

interface Props {
  tournament: Tournament
  archived: boolean
  slots: { approved: number; max: number; pending: number; waitlist: number }
  myTeam: Team | undefined
  isCaptain: boolean
  isAdmin: boolean
  loggedIn: boolean
  registration: Registration | undefined
  nextMatch: Match | undefined
  onShowBracket: () => void
}

export function TournamentHero({ tournament: t, archived, slots, myTeam, isCaptain, isAdmin, loggedIn, registration, nextMatch, onShowBracket }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const canWithdraw = !!registration && isCaptain && (t.status === 'registration' || t.status === 'registration_closed') && !archived

  const withdraw = () => {
    if (!registration) return
    const res = useApp.getState().withdrawRegistration(registration.id)
    if (res.ok) useApp.getState().toast({ kind: 'success', title: 'Inscrição retirada', description: `${myTeam?.name ?? 'Seu time'} saiu de ${t.name}.` })
    else useApp.getState().toast({ kind: 'error', title: 'Não foi possível retirar a inscrição', description: res.error })
    setConfirmOpen(false)
  }

  const dates = t.endsAt ? `${formatDateLong(t.startsAt)} – ${formatDateLong(t.endsAt)}` : `Início em ${formatDateLong(t.startsAt)}`

  return (
    <section aria-labelledby="tournament-title" className="space-y-4">
      {archived && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-inset ring-line-strong">
          <Archive className="mt-0.5 size-5 shrink-0 text-fg-muted" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold">Competição arquivada</p>
            <p className="text-sm text-fg-muted">
              {t.deletedReason ? `Motivo: ${t.deletedReason}` : 'Esta competição foi arquivada pela organização.'}
              {t.deletedAt && ` · Arquivada em ${formatDateLong(t.deletedAt)}`}
            </p>
          </div>
        </div>
      )}

      <TournamentBanner tournament={t} className="hud-corners flex min-h-56 flex-col justify-end rounded-2xl p-5 md:min-h-72 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <TournamentStatusPill tournament={t} />
          <Tag size="sm">{tierLabel[t.tier]}</Tag>
          {t.minGcLevel != null && <Tag size="sm" icon={Gauge}>GC {t.minGcLevel}+</Tag>}
        </div>
        <h1 id="tournament-title" data-page-hero className="mt-3 font-heading text-h1 leading-tight break-words">
          {t.name}
        </h1>
        {t.tagline && <p className="mt-1 max-w-2xl text-sm text-fg-muted md:text-base">{t.tagline}</p>}

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
          <HeroFact icon={CalendarDays} label="Datas" value={dates} />
          <HeroFact icon={Coins} label="Premiação" value={t.prize ?? (t.prizePool ? formatCurrency(t.prizePool) : 'Sem premiação')} />
          <HeroFact icon={Users} label="Vagas" value={`${slots.approved}/${slots.max} times`} />
          <HeroFact icon={MapPin} label="Região" value={t.region} />
        </dl>
      </TournamentBanner>

      <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-sm">
          {registration ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-fg-muted">{myTeam?.name ?? 'Seu time'}:</span>
              <RegistrationStatusPill status={registration.status} />
            </div>
          ) : t.status === 'registration' && !archived ? (
            <p className="text-fg-muted">
              Inscrições até <span className="text-fg">{formatOverlineDate(t.registrationClosesAt)}</span>
              {slots.pending > 0 && ` · ${slots.pending} aguardando aprovação`}
            </p>
          ) : (
            <p className="text-fg-muted">
              {t.status === 'finished' ? 'Campeonato encerrado.' : t.status === 'ongoing' ? 'Campeonato em andamento.' : 'Inscrições encerradas.'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <ButtonLink to={`/admin/campeonatos/${t.id}`} variant="secondary" icon={Settings2}>
              Gerenciar
            </ButtonLink>
          )}
          {canWithdraw && (
            <Button variant="ghost" icon={LogOut} onClick={() => setConfirmOpen(true)}>
              Retirar inscrição
            </Button>
          )}
          {nextMatch && (
            <ButtonLink to={`/partidas/${nextMatch.id}`} variant="primary" icon={Swords}>
              Minha próxima partida
            </ButtonLink>
          )}
          {!archived && !registration && t.status === 'registration' && (!loggedIn || !myTeam || isCaptain) && (
            <ButtonLink
              to={!loggedIn || isCaptain ? `/campeonatos/${t.id}/inscricao` : '/times'}
              variant="primary"
              icon={UserPlus}
            >
              {myTeam || !loggedIn ? 'Inscrever time' : 'Encontrar um time'}
            </ButtonLink>
          )}
          {!archived && !registration && t.status === 'registration' && loggedIn && myTeam && !isCaptain && (
            <p className="self-center text-sm text-fg-muted">Só o capitão pode inscrever o time.</p>
          )}
          {!nextMatch && (t.status === 'ongoing' || t.status === 'finished') && (
            <Button variant={isAdmin ? 'outline' : 'primary'} icon={Network} onClick={onShowBracket}>
              Ver chave
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={withdraw}
        title="Retirar inscrição?"
        description={`${myTeam?.name ?? 'Seu time'} deixará de participar de ${t.name}. Para voltar, será preciso se inscrever de novo enquanto houver vagas.`}
        confirmLabel="Retirar inscrição"
        variant="danger"
        icon={LogOut}
      />
    </section>
  )
}

function HeroFact({ icon: Icon, label, value }: { icon: typeof Coins; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-fg-muted">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="mt-0.5 truncate font-semibold">{value}</dd>
    </div>
  )
}
