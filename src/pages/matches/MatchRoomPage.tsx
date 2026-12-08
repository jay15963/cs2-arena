import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Flag,
  Gavel,
  Hourglass,
  KeyRound,
  LifeBuoy,
  Link2,
  Settings2,
  Share2,
  ShieldCheck,
  Swords,
  Trophy,
  UserX,
} from 'lucide-react'
import type { Match, ScoreReport, Team, User } from '@/domain/types'
import { useApp } from '@/store/useApp'
import {
  useCurrentUserId,
  useDispute,
  useIsAdmin,
  useMatch,
  useMatchRoster,
  useStage,
  useTeam,
  useTournament,
  useUsersById,
} from '@/store/selectors'
import { Button, ButtonAnchor, ButtonLink, Card, CardHeader, ConfirmDialog, Countdown, DisputeStatusPill, EmptyState, EventTimeline, MatchStatusPill } from '@/components/ui'
import { Input } from '@/components/ui/forms'
import { PageHeader, PlayerAvatar, TeamLogo } from '@/components/shared'
import { ScoreSheet } from '@/features/match-room/ScoreSheet'
import { cn } from '@/lib/cn'
import { formatMatchDateTime, formatSigned } from '@/lib/format'
import { bestOfLabel, bestOfLongLabel, resultSourceLabel } from '@/lib/labels'
import { autoConfirmAt, checkInClosesAt, checkInOpensAt, displayScore, isHttpUrl, reporterSide, sideOf, winnerSide, type MatchSide } from '@/lib/match'
import { copyText, shareRoute } from '@/lib/share'
import { useNow } from '@/lib/hooks'

const GC_HOME = 'https://gamersclub.com.br'

function toastResult(res: { ok: boolean; error?: string }, success: string, description?: string) {
  const { toast } = useApp.getState()
  if (res.ok) toast({ kind: 'success', title: success, description })
  else toast({ kind: 'error', title: 'Não foi possível concluir', description: res.error })
}

export default function MatchRoomPage() {
  const { id } = useParams()
  const match = useMatch(id)
  const tournament = useTournament(match?.tournamentId)
  const stage = useStage(match?.stageId)
  const teamA = useTeam(match?.teamAId)
  const teamB = useTeam(match?.teamBId)
  const rosterA = useMatchRoster(match, 'A')
  const rosterB = useMatchRoster(match, 'B')
  const users = useUsersById()
  const userId = useCurrentUserId()
  const isAdmin = useIsAdmin()
  const now = useNow(1000)
  const [sheet, setSheet] = useState<'report' | 'contest' | null>(null)

  if (!match) {
    return (
      <>
        <PageHeader title="Sala da partida" back="/minhas-partidas" />
        <EmptyState
          variant="page"
          icon={Swords}
          title="Partida não encontrada"
          description="O link pode estar errado ou a partida foi removida."
          actions={<ButtonLink to="/minhas-partidas" variant="primary">Minhas partidas</ButtonLink>}
        />
      </>
    )
  }

  const me = userId ? users[userId] : undefined
  const mySide: MatchSide | null = sideOf(match, me?.teamId)
  const myTeam = mySide === 'A' ? teamA : mySide === 'B' ? teamB : undefined
  const isCaptain = !!myTeam && myTeam.captainId === userId
  const title = `${teamA?.name ?? 'A definir'} x ${teamB?.name ?? 'A definir'}`

  async function share() {
    const out = await shareRoute({ title, path: `/partidas/${match!.id}`, text: tournament ? `${title} · ${tournament.name}` : title })
    if (out === 'copied') useApp.getState().toast({ kind: 'success', title: 'Link copiado' })
    else if (out === 'failed') useApp.getState().toast({ kind: 'error', title: 'Não foi possível compartilhar' })
  }

  return (
    <>
      <PageHeader
        title="Sala da partida"
        subtitle={title}
        back={tournament ? `/campeonatos/${tournament.id}` : true}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" icon={Share2} onClick={share}>
              Compartilhar
            </Button>
            {isAdmin && (
              <ButtonLink to={`/admin/partidas?match=${match.id}`} variant="outline" size="sm" icon={Settings2}>
                Gerenciar partida
              </ButtonLink>
            )}
          </div>
        }
      />

      <Hero match={match} teamA={teamA} teamB={teamB} tournamentName={tournament?.name} tournamentId={tournament?.id} stageName={stage?.name} now={now} />

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:gap-6">
        <div className="min-w-0 space-y-4 lg:space-y-6">
          <ActionPanel
            match={match}
            teamA={teamA}
            teamB={teamB}
            mySide={mySide}
            isCaptain={isCaptain}
            isAdmin={isAdmin}
            users={users}
            now={now}
            opensMin={tournament?.checkInOpensMinutes ?? 30}
            closesMin={tournament?.checkInClosesMinutes ?? 5}
            confirmMin={tournament?.reportConfirmMinutes ?? 60}
            onReport={() => setSheet('report')}
            onContest={() => setSheet('contest')}
          />
        </div>
        <aside className="min-w-0 space-y-4 lg:space-y-6" aria-label="Elencos e linha do tempo">
          <RosterCard team={teamA} roster={rosterA} side="A" />
          <RosterCard team={teamB} roster={rosterB} side="B" />
          <Card>
            <CardHeader title="Linha do tempo" />
            {match.events.length ? (
              <EventTimeline
                events={match.events}
                newestFirst
                now={now}
                renderActor={(e) => (e.actorId && users[e.actorId] ? users[e.actorId]!.nickname : null)}
              />
            ) : (
              <p className="text-sm text-fg-muted">Nenhum evento registrado ainda.</p>
            )}
          </Card>
        </aside>
      </div>

      {sheet && <ScoreSheet open onClose={() => setSheet(null)} match={match} teamA={teamA} teamB={teamB} mode={sheet} />}
    </>
  )
}

/* ───────────────────────── Herói ───────────────────────── */

function Hero({
  match,
  teamA,
  teamB,
  tournamentName,
  tournamentId,
  stageName,
  now,
}: {
  match: Match
  teamA?: Team
  teamB?: Team
  tournamentName?: string
  tournamentId?: string
  stageName?: string
  now: number
}) {
  const score = displayScore(match)
  const winner = winnerSide(match)
  const startsAt = match.scheduledAt ? new Date(match.scheduledAt).getTime() : null
  const upcoming = startsAt != null && startsAt > now && ['scheduled', 'checkin', 'ready', 'pending'].includes(match.status)
  const live = match.status === 'ready' && startsAt != null && startsAt <= now

  return (
    <Card variant={live ? 'live' : match.status === 'checkin' ? 'highlight' : 'base'} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-fg-muted sm:text-sm">
        {tournamentId ? (
          <Link to={`/campeonatos/${tournamentId}`} className="font-semibold text-brand-soft hover:underline">
            {tournamentName}
          </Link>
        ) : null}
        {stageName && (
          <>
            <span aria-hidden>·</span>
            <Link to={`/campeonatos/${tournamentId}?aba=chaves`} className="hover:text-fg hover:underline">
              {stageName}
            </Link>
          </>
        )}
        <span aria-hidden>·</span>
        <span>{match.label}</span>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
        <HeroTeam team={teamA} dim={winner === 'B'} win={winner === 'A'} />
        <div className="flex flex-col items-center gap-2 text-center">
          {score ? (
            <p
              className={cn('font-heading text-4xl font-bold tabular-nums tracking-tight sm:text-6xl', score.provisional && 'text-fg-muted')}
              aria-label={`Placar ${score.a} a ${score.b}${score.provisional ? ', provisório' : ''}`}
            >
              <span className={cn(winner === 'A' && 'text-win')}>{score.a}</span>
              <span className="mx-1 text-fg-subtle sm:mx-2">:</span>
              <span className={cn(winner === 'B' && 'text-win')}>{score.b}</span>
            </p>
          ) : (
            <p className="font-heading text-3xl font-bold text-fg-subtle sm:text-5xl">VS</p>
          )}
          {score?.provisional && <span className="text-[11px] uppercase tracking-wider text-fg-subtle">Provisório</span>}
          <MatchStatusPill match={match} now={now} />
          <span className="rounded-md bg-white/6 px-2 py-0.5 text-xs font-semibold text-fg-muted" title={bestOfLongLabel(match.bestOf)}>
            {bestOfLabel(match.bestOf)}
          </span>
        </div>
        <HeroTeam team={teamB} dim={winner === 'A'} win={winner === 'B'} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-4 text-sm text-fg-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-4" aria-hidden />
          {match.scheduledAt ? formatMatchDateTime(match.scheduledAt) : 'Horário a definir'}
        </span>
        {upcoming && startsAt != null && <Countdown to={startsAt} label="Começa em" />}
      </div>
    </Card>
  )
}

function HeroTeam({ team, dim, win }: { team?: Team; dim: boolean; win: boolean }) {
  const body = (
    <div className={cn('flex min-w-0 flex-col items-center gap-2 text-center', dim && 'opacity-55')}>
      <div className="relative">
        <TeamLogo team={team} size={72} className="sm:hidden" />
        <TeamLogo team={team} size={104} className="hidden sm:flex" />
        {win && (
          <span className="absolute -right-1 -top-1 grid size-7 place-items-center rounded-full bg-gold text-surface-1 shadow" aria-label="Vencedor">
            <Trophy className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="w-full truncate font-heading text-base font-bold text-fg sm:text-2xl">{team?.name ?? 'A definir'}</p>
      {team && <p className="text-xs text-fg-muted sm:text-sm">Elo {team.elo}</p>}
    </div>
  )
  return team ? (
    <Link to={`/times/${team.id}`} className="min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-brand">
      {body}
    </Link>
  ) : (
    body
  )
}

/* ───────────────────────── Painel de ação ───────────────────────── */

interface ActionPanelProps {
  match: Match
  teamA?: Team
  teamB?: Team
  mySide: MatchSide | null
  isCaptain: boolean
  isAdmin: boolean
  users: Record<string, User>
  now: number
  opensMin: number
  closesMin: number
  confirmMin: number
  onReport: () => void
  onContest: () => void
}

function ActionPanel(p: ActionPanelProps) {
  const { match, mySide, isCaptain, now } = p
  const startsAt = match.scheduledAt ? new Date(match.scheduledAt).getTime() : null
  const afterStart = startsAt != null && startsAt <= now
  const canReport = isCaptain && !!mySide && !match.reports[mySide] && (match.status === 'ready' || match.status === 'checkin') && afterStart

  switch (match.status) {
    case 'pending':
      return (
        <InfoCard icon={Hourglass} title="Aguardando adversários">
          Os times desta partida saem dos resultados anteriores do campeonato.
        </InfoCard>
      )
    case 'scheduled': {
      const opens = checkInOpensAt(match, p.opensMin)
      return (
        <InfoCard icon={CalendarClock} title="Partida agendada">
          {opens && opens > now ? (
            <span className="flex flex-wrap items-center gap-2">
              Check-in abre em <Countdown to={opens} />
            </span>
          ) : (
            'O check-in abre em instantes.'
          )}
          <p className="mt-2 text-fg-subtle">
            O check-in abre {p.opensMin} min antes e fecha {p.closesMin} min antes do horário. Time sem check-in leva W.O.
          </p>
        </InfoCard>
      )
    }
    case 'checkin':
      return (
        <>
          <CheckInPanel {...p} />
          {canReport && <ReportCta onReport={p.onReport} />}
        </>
      )
    case 'ready':
      return (
        <>
          {canReport && <ReportCta onReport={p.onReport} />}
          {mySide && isCaptain && match.reports[mySide] && <WaitingCard />}
          <LobbyPanel {...p} />
        </>
      )
    case 'awaiting_confirmation':
      return <AwaitingPanel {...p} />
    case 'disputed':
      return <DisputePanel {...p} />
    default:
      return <ResultPanel {...p} />
  }
}

function InfoCard({ icon: Icon, title, children, tone = 'text-brand-soft' }: { icon: typeof Check; title: string; children: ReactNode; tone?: string }) {
  return (
    <Card>
      <div className="flex gap-3">
        <Icon className={cn('mt-0.5 size-5 shrink-0', tone)} aria-hidden />
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-bold text-fg">{title}</h2>
          <div className="mt-1 text-sm text-fg-muted">{children}</div>
        </div>
      </div>
    </Card>
  )
}

function ReportCta({ onReport }: { onReport: () => void }) {
  return (
    <Card variant="highlight">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold text-fg">Terminou a partida?</h2>
          <p className="text-sm text-fg-muted">Informe o placar com o link da partida na GamersClub.</p>
        </div>
        <Button variant="primary" size="lg" icon={ClipboardCheck} onClick={onReport} className="shrink-0">
          Informar placar
        </Button>
      </div>
    </Card>
  )
}

function WaitingCard() {
  return (
    <InfoCard icon={Hourglass} title="Placar enviado">
      Aguardando o capitão adversário confirmar.
    </InfoCard>
  )
}

function CheckInStatus({ team, at }: { team?: Team; at: string | null }) {
  return (
    <div className={cn('flex items-center gap-3 rounded-xl p-3 ring-1', at ? 'bg-win/8 ring-win/30' : 'bg-white/3 ring-line')}>
      <TeamLogo team={team} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">{team?.name ?? 'A definir'}</p>
        <p className={cn('text-xs', at ? 'text-win' : 'text-fg-muted')}>{at ? `Check-in às ${new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Aguardando check-in'}</p>
      </div>
      {at ? <CheckCircle2 className="size-5 text-win" aria-hidden /> : <Hourglass className="size-5 text-fg-subtle" aria-hidden />}
    </div>
  )
}

function CheckInPanel({ match, teamA, teamB, mySide, isCaptain, now, closesMin, opensMin }: ActionPanelProps) {
  const closes = checkInClosesAt(match, closesMin)
  const doneMine = mySide ? !!match.checkIn[mySide] : false
  const [busy, setBusy] = useState(false)

  function doCheckIn() {
    setBusy(true)
    const res = useApp.getState().checkIn(match.id)
    setBusy(false)
    toastResult(res, 'Check-in feito', 'Quando os dois times confirmarem, a sala libera.')
  }

  return (
    <Card variant="highlight">
      <div className="flex flex-col items-center gap-4 text-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-soft">Check-in aberto</p>
          <h2 className="mt-1 font-heading text-xl font-bold text-fg sm:text-2xl">Confirme presença do seu time</h2>
        </div>
        {closes && closes > now && <Countdown to={closes} variant="ring" totalMs={(opensMin - closesMin) * 60_000} label="Check-in fecha em" />}

        {mySide && isCaptain && !doneMine && (
          <div className="relative w-full max-w-sm">
            <span className="checkin-ring absolute -inset-[3px] rounded-[18px]" aria-hidden />
            <Button variant="primary" size="xl" block icon={ShieldCheck} loading={busy} onClick={doCheckIn} className="relative">
              Fazer check-in
            </Button>
          </div>
        )}
        {mySide && !isCaptain && !doneMine && <p className="text-sm text-fg-muted">Só o capitão do seu time pode fazer o check-in.</p>}
        {mySide && doneMine && (
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-win">
            <Check className="size-4" aria-hidden /> Seu time já fez check-in
          </p>
        )}
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <CheckInStatus team={teamA} at={match.checkIn.A} />
        <CheckInStatus team={teamB} at={match.checkIn.B} />
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-pending/10 p-3 text-sm text-fg-muted">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-pending" aria-hidden />
        Time que não fizer check-in até o fechamento perde por W.O.
      </p>
    </Card>
  )
}

function CopyRow({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Check }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/4 p-3 ring-1 ring-line">
      <Icon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-fg-muted">{label}</p>
        <p className="truncate font-mono text-base font-bold tracking-wider text-fg">{value}</p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        icon={Copy}
        onClick={async () => {
          const ok = await copyText(value)
          useApp.getState().toast(ok ? { kind: 'success', title: `${label} copiado` } : { kind: 'error', title: 'Não foi possível copiar' })
        }}
        aria-label={`Copiar ${label.toLowerCase()}`}
      >
        Copiar
      </Button>
    </div>
  )
}

function LobbyPanel({ match, teamA, teamB, mySide, isCaptain }: ActionPanelProps) {
  const host = match.lobby.hostTeamId === match.teamAId ? teamA : match.lobby.hostTeamId === match.teamBId ? teamB : undefined
  const iAmHostCaptain = isCaptain && !!mySide && !!host && host.id === (mySide === 'A' ? match.teamAId : match.teamBId)
  const isParticipant = !!mySide
  const [url, setUrl] = useState(match.lobby.gcRoomUrl ?? '')

  const steps = [
    'Abra a GamersClub.',
    `${host ? host.name : 'O time anfitrião'} cria a sala com o código e a senha abaixo.`,
    'O adversário entra na sala.',
    'Joguem a partida.',
    'Voltem aqui e informem o placar com o link da partida.',
  ]

  function saveUrl() {
    if (!isHttpUrl(url)) {
      useApp.getState().toast({ kind: 'error', title: 'Link inválido', description: 'Cole o endereço completo da sala (https://...).' })
      return
    }
    toastResult(useApp.getState().setLobbyRoomUrl(match.id, url.trim()), 'Link da sala salvo', 'O adversário já pode entrar.')
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-info">Lobby pronta</p>
          <h2 className="mt-1 font-heading text-xl font-bold text-fg">Hora de jogar na GamersClub</h2>
        </div>
        {host && (
          <span className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white/5 px-2 py-1 text-xs text-fg-muted">
            <TeamLogo team={host} size={20} /> Anfitrião
          </span>
        )}
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-sm text-fg-muted">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand-soft">{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>

      {isParticipant ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <CopyRow label="Código da sala" value={match.lobby.code} icon={Swords} />
          <CopyRow label="Senha" value={match.lobby.password} icon={KeyRound} />
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-white/3 p-3 text-sm text-fg-muted">Código e senha da sala ficam visíveis só para os jogadores da partida.</p>
      )}

      {match.lobby.notes && <p className="mt-3 text-sm text-fg-muted">{match.lobby.notes}</p>}

      {iAmHostCaptain && (
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            saveUrl()
          }}
        >
          <Input
            type="url"
            inputMode="url"
            icon={Link2}
            placeholder="Cole o link da sala na GamersClub"
            aria-label="Link da sala na GamersClub"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            wrapperClassName="flex-1"
          />
          <Button type="submit" variant="secondary">
            Salvar link
          </Button>
        </form>
      )}

      {isParticipant && (
        <div className="mt-4">
          <ButtonAnchor href={match.lobby.gcRoomUrl || GC_HOME} variant="primary" size="lg" block iconRight={ExternalLink}>
            {match.lobby.gcRoomUrl ? 'Abrir sala na GamersClub' : 'Abrir a GamersClub'}
          </ButtonAnchor>
        </div>
      )}
    </Card>
  )
}

function ReportBox({ title, report, users, match, highlight }: { title: string; report?: ScoreReport; users: Record<string, User>; match: Match; highlight?: boolean }) {
  if (!report) return null
  return (
    <div className={cn('rounded-xl p-4 ring-1', highlight ? 'bg-brand/6 ring-brand/30' : 'bg-white/3 ring-line')}>
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{title}</p>
      <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-fg">
        {report.scoreA} <span className="text-fg-subtle">:</span> {report.scoreB}
      </p>
      {report.maps && report.maps.length > 0 && <MapList maps={report.maps} />}
      <p className="mt-2 text-xs text-fg-muted">
        por {users[report.reportedBy]?.nickname ?? 'capitão'} · {formatMatchDateTime(report.at)}
      </p>
      {report.note && <p className="mt-2 text-sm text-fg-muted">“{report.note}”</p>}
      <a href={report.matchUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        Ver partida na GamersClub <ExternalLink className="size-3.5" aria-hidden />
      </a>
      <span className="sr-only">{match.label}</span>
    </div>
  )
}

function MapList({ maps }: { maps: NonNullable<ScoreReport['maps']> }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {maps.map((m, i) => (
        <li key={i} className="rounded-md bg-white/6 px-2 py-0.5 text-xs text-fg-muted">
          {m.map} <span className="font-semibold tabular-nums text-fg">{m.roundsA}–{m.roundsB}</span>
        </li>
      ))}
    </ul>
  )
}

function AwaitingPanel({ match, mySide, isCaptain, users, now, confirmMin, onContest }: ActionPanelProps) {
  const reporter = reporterSide(match)
  const report = reporter ? match.reports[reporter] : undefined
  const deadline = autoConfirmAt(match, confirmMin)
  const mustConfirm = isCaptain && !!mySide && reporter !== mySide && !match.reports[mySide]
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <Card variant={mustConfirm ? 'highlight' : 'base'}>
      <p className="text-xs font-semibold uppercase tracking-widest text-pending">Aguardando confirmação</p>
      <h2 className="mt-1 font-heading text-xl font-bold text-fg">{mustConfirm ? 'Confira o placar informado' : 'Placar enviado'}</h2>
      {deadline && deadline > now && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
          Confirmação automática em <Countdown to={deadline} />
        </p>
      )}
      <div className="mt-4">
        <ReportBox title="Placar informado" report={report} users={users} match={match} />
      </div>
      {mustConfirm ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button variant="success" size="lg" icon={Check} onClick={() => setConfirmOpen(true)} className="sm:flex-1">
            Confirmar placar
          </Button>
          <Button variant="secondary" size="lg" icon={Flag} onClick={onContest} className="sm:flex-1">
            Contestar
          </Button>
        </div>
      ) : (
        <p className="mt-4 text-sm text-fg-muted">
          {mySide && reporter === mySide ? 'Aguardando o capitão adversário confirmar.' : 'Os capitães estão conferindo o resultado.'}
        </p>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar placar?"
        description={report ? `O resultado ${report.scoreA}–${report.scoreB} será registrado como final.` : undefined}
        confirmLabel="Confirmar"
        variant="success"
        icon={Check}
        onConfirm={() => {
          const res = useApp.getState().confirmScore(match.id)
          toastResult(res, 'Placar confirmado', 'Resultado registrado.')
          if (res.ok) setConfirmOpen(false)
        }}
      />
    </Card>
  )
}

function DisputePanel({ match, teamA, teamB, users }: ActionPanelProps) {
  const dispute = useDispute(match.disputeId)
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <Gavel className="mt-1 size-5 shrink-0 text-dispute" aria-hidden />
          <div>
            <h2 className="font-heading text-xl font-bold text-fg">Partida em disputa</h2>
            <p className="text-sm text-fg-muted">A organização vai conferir o link da partida na GamersClub e decidir o resultado.</p>
          </div>
        </div>
        {dispute && <DisputeStatusPill status={dispute.status} />}
      </div>
      {dispute?.reason && (
        <p className="mt-3 rounded-xl bg-white/3 p-3 text-sm text-fg-muted">
          <span className="font-semibold text-fg">Motivo: </span>
          {dispute.reason}
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <ReportBox title={`Reporte de ${teamA?.name ?? 'Time A'}`} report={match.reports.A} users={users} match={match} />
        <ReportBox title={`Reporte de ${teamB?.name ?? 'Time B'}`} report={match.reports.B} users={users} match={match} />
      </div>
      {dispute?.resolution && (
        <p className="mt-4 rounded-xl bg-win/8 p-3 text-sm text-fg-muted ring-1 ring-win/30">
          <span className="font-semibold text-fg">
            Resolução: {dispute.resolution.scoreA}–{dispute.resolution.scoreB}.
          </span>{' '}
          {dispute.resolution.note}
        </p>
      )}
      <div className="mt-4">
        <ButtonLink to={`/suporte?partida=${match.id}`} variant="secondary" icon={LifeBuoy}>
          Falar com o suporte
        </ButtonLink>
      </div>
    </Card>
  )
}

function ResultPanel({ match, teamA, teamB }: ActionPanelProps) {
  const r = match.result
  if (match.status === 'cancelled') {
    return (
      <InfoCard icon={UserX} title="Partida cancelada" tone="text-fg-subtle">
        Esta partida foi cancelada pela organização.
      </InfoCard>
    )
  }
  if (!r) {
    return (
      <InfoCard icon={Hourglass} title="Resultado indisponível">
        O resultado desta partida ainda não foi registrado.
      </InfoCard>
    )
  }
  const winner = r.winnerId === match.teamAId ? teamA : r.winnerId === match.teamBId ? teamB : undefined
  const wo = match.status === 'walkover' || r.source === 'walkover'
  return (
    <Card variant={winner ? 'gold' : 'base'}>
      <p className="text-xs font-semibold uppercase tracking-widest text-fg-subtle">{wo ? 'Vitória por W.O.' : 'Resultado final'}</p>
      <div className="mt-3 flex items-center gap-3">
        {winner ? (
          <>
            <TeamLogo team={winner} size={48} />
            <div className="min-w-0">
              <p className="truncate font-heading text-xl font-bold text-fg">{winner.name}</p>
              <p className="inline-flex items-center gap-1 text-sm text-gold">
                <Trophy className="size-4" aria-hidden /> Vencedor
              </p>
            </div>
          </>
        ) : (
          <p className="font-heading text-lg font-bold text-fg">Sem vencedor</p>
        )}
        <p className="ml-auto font-heading text-3xl font-bold tabular-nums text-fg">
          {r.scoreA}–{r.scoreB}
        </p>
      </div>
      {r.maps && r.maps.length > 0 && <MapList maps={r.maps} />}
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-fg-subtle">Origem</dt>
          <dd className="font-semibold text-fg">{resultSourceLabel[r.source]}</dd>
        </div>
        <div>
          <dt className="text-fg-subtle">Decidido em</dt>
          <dd className="font-semibold text-fg">{formatMatchDateTime(r.decidedAt)}</dd>
        </div>
        {r.eloDelta && (
          <div className="sm:col-span-2">
            <dt className="text-fg-subtle">Variação de Elo</dt>
            <dd className="mt-1 flex flex-wrap gap-3 font-semibold">
              <EloDelta name={teamA?.name} delta={r.eloDelta.A} />
              <EloDelta name={teamB?.name} delta={r.eloDelta.B} />
            </dd>
          </div>
        )}
      </dl>
      {r.matchUrl && (
        <a href={r.matchUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
          Ver partida na GamersClub <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
    </Card>
  )
}

function EloDelta({ name, delta }: { name?: string; delta: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2 py-1">
      <span className="text-fg-muted">{name ?? 'Time'}</span>
      <span className={delta >= 0 ? 'text-win' : 'text-danger'}>{formatSigned(delta)}</span>
    </span>
  )
}

/* ───────────────────────── Elencos ───────────────────────── */

function RosterCard({ team, roster, side }: { team?: Team; roster: User[]; side: MatchSide }) {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex min-w-0 items-center gap-2">
            <TeamLogo team={team} size={24} />
            <span className="truncate">{team?.name ?? `Time ${side} a definir`}</span>
          </span>
        }
        action={team ? <Link to={`/times/${team.id}`} className="text-xs font-semibold text-brand-soft hover:underline">Ver time</Link> : undefined}
      />
      {roster.length ? (
        <ul className="space-y-1">
          {roster.map((u) => (
            <li key={u.id}>
              <Link to={`/jogadores/${u.id}`} className="flex items-center gap-3 rounded-lg p-1.5 hover:bg-white/5">
                <PlayerAvatar user={u} size={32} captain={team?.captainId === u.id} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{u.nickname}</span>
                {team?.captainId === u.id && <span className="text-xs text-fg-subtle">Capitão</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Elenco ainda não definido.</p>
      )}
    </Card>
  )
}
