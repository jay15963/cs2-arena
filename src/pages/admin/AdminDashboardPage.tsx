import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  Check,
  ClipboardList,
  Clock,
  Gavel,
  Hourglass,
  LifeBuoy,
  ListChecks,
  Plus,
  ScrollText,
  Timer,
  Trophy,
  UserCheck,
} from 'lucide-react'
import type { Match } from '@/domain/types'
import { Button, ButtonLink, Card, CardHeader, EmptyState, SeeAllLink, StatCard, StatusPill, Tag, TeamLogo } from '@/components/ui'
import { PageHeader } from '@/components/shared'
import { useAdminOverview, useAuditLog, useMatchesOf, useTeamsById, useUsersById } from '@/store/selectors'
import { useApp } from '@/store/useApp'
import { auditTargetLabel, disputeStatusMeta, matchStatusMeta } from '@/lib/labels'
import { formatMatchDateTime, formatRelative } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { cn } from '@/lib/cn'
import { ageLabel, notify } from '@/features/admin-ops/helpers'

function Queue({ title, count, to, children, empty }: { title: string; count: number; to?: string; children: ReactNode; empty: string }) {
  return (
    <Card padding="none" className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 lg:px-5">
        <h2 className="flex items-center gap-2 text-h3">
          {title}
          <span className="rounded-md bg-white/6 px-1.5 text-xs font-semibold tabular-nums text-fg-muted">{count}</span>
        </h2>
        {to && <SeeAllLink to={to} />}
      </div>
      {count === 0 ? (
        <EmptyState variant="inline" icon={Check} title="Tudo em dia" description={empty} />
      ) : (
        <ul className="mt-2 divide-y divide-line">{children}</ul>
      )}
    </Card>
  )
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const now = useNow(60_000)
  const overview = useAdminOverview()
  const teams = useTeamsById()
  const users = useUsersById()
  const tournaments = useApp((s) => s.db.tournaments)
  const matches = useApp((s) => s.db.matches)
  const checkins = useMatchesOf({ status: 'checkin' })
  const audit = useAuditLog({ limit: 8 })

  const stalled = useMemo(() => {
    const seen = new Set<string>()
    const out: { match: Match; reason: string }[] = []
    const push = (list: Match[], reason: string) => {
      for (const m of list) if (!seen.has(m.id)) (seen.add(m.id), out.push({ match: m, reason }))
    }
    push(overview.needsDecision, 'Duplo W.O. — decidir')
    push(overview.checkinsClosing, 'Check-in fechando')
    push(overview.awaitingConfirmation, 'Aguardando confirmação')
    return out
  }, [overview])

  const processDeadlines = () => {
    useApp.getState().processDeadlines(new Date())
    useApp.getState().toast({ kind: 'success', title: 'Prazos processados', description: 'Check-ins, W.O. e auto-confirmações foram aplicados.' })
  }

  const approve = (registrationId: string, teamName?: string) =>
    notify(useApp.getState().adminSetRegistrationStatus(registrationId, 'approved'), 'Inscrição aprovada', teamName)

  const k = overview.kpis

  return (
    <>
      <PageHeader
        title="Painel admin"
        description="Filas, prazos e atalhos da organização"
        admin
        actions={
          <>
            <Button variant="secondary" icon={Timer} onClick={processDeadlines}>
              Processar prazos
            </Button>
            <ButtonLink to="/admin/campeonatos/novo" variant="primary" icon={Plus}>
              Novo campeonato
            </ButtonLink>
          </>
        }
      />

      <section aria-label="Indicadores" className="mb-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Disputas abertas" value={overview.disputes.length} icon={Gavel} />
        <StatCard label="Aguardando confirmação" value={overview.awaitingConfirmation.length} icon={Hourglass} />
        <StatCard label="Check-ins abertos" value={checkins.length} icon={UserCheck} />
        <StatCard label="Inscrições pendentes" value={overview.pendingRegistrations.length} icon={ClipboardList} />
        <StatCard label="Tickets abertos" value={k.openTickets} icon={LifeBuoy} />
        <StatCard label="Campeonatos em andamento" value={k.liveTournaments} icon={Trophy} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Queue title="Disputas" count={overview.disputes.length} to="/admin/disputas" empty="Nenhuma disputa aguardando decisão.">
          {overview.disputes.slice(0, 6).map((d) => {
            const m = matches[d.matchId]
            const a = m?.teamAId ? teams[m.teamAId] : undefined
            const b = m?.teamBId ? teams[m.teamBId] : undefined
            const meta = disputeStatusMeta[d.status]
            const old = now - new Date(d.createdAt).getTime() >= 24 * 3_600_000
            return (
              <li key={d.id}>
                <Link to={`/admin/disputas/${d.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.04] lg:px-5">
                  <TeamLogo team={a} size={24} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {a?.tag ?? 'A definir'} <span className="text-fg-faint">vs</span> {b?.tag ?? 'A definir'}
                    </p>
                    <p className="truncate text-2xs text-fg-subtle">{tournaments[d.tournamentId]?.name ?? 'Campeonato'}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusPill label={meta.label} tone={meta.tone} icon={meta.icon} />
                    <span className={cn('text-2xs tabular-nums', old ? 'font-semibold text-loss-fg' : 'text-fg-subtle')}>há {ageLabel(d.createdAt, now)}</span>
                  </div>
                </Link>
              </li>
            )
          })}
        </Queue>

        <Queue title="Partidas paradas" count={stalled.length} to="/admin/partidas" empty="Nenhuma partida travada no momento.">
          {stalled.slice(0, 6).map(({ match: m, reason }) => {
            const a = m.teamAId ? teams[m.teamAId] : undefined
            const b = m.teamBId ? teams[m.teamBId] : undefined
            return (
              <li key={m.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {a?.tag ?? 'A definir'} <span className="text-fg-faint">vs</span> {b?.tag ?? 'A definir'}
                  </p>
                  <p className="truncate text-2xs text-fg-subtle">
                    {reason}
                    {m.scheduledAt ? ` · ${formatMatchDateTime(m.scheduledAt)}` : ''}
                  </p>
                </div>
                <Tag size="sm" tone={matchStatusMeta[m.status].tone}>
                  {matchStatusMeta[m.status].short}
                </Tag>
                <Button size="sm" variant="secondary" onClick={() => navigate(`/admin/partidas?match=${m.id}`)}>
                  Gerenciar
                </Button>
              </li>
            )
          })}
        </Queue>

        <Queue title="Inscrições pendentes" count={overview.pendingRegistrations.length} empty="Nenhuma inscrição aguardando aprovação.">
          {overview.pendingRegistrations.slice(0, 6).map(({ registration: r, team }) => {
            const t = tournaments[r.tournamentId]
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                <TeamLogo team={team} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{team?.name ?? 'Time removido'}</p>
                  <Link to={`/admin/campeonatos/${r.tournamentId}`} className="block truncate text-2xs text-fg-subtle hover:text-fg hover:underline">
                    {t?.name ?? 'Campeonato'} · {formatRelative(r.createdAt, now)}
                  </Link>
                </div>
                <Button size="sm" variant="success" icon={Check} onClick={() => approve(r.id, team?.name)} aria-label={`Aprovar inscrição de ${team?.name ?? 'time'}`}>
                  Aprovar
                </Button>
              </li>
            )
          })}
        </Queue>

        <Card className="min-w-0 lg:col-span-2 2xl:col-span-2">
          <CardHeader title="Atividade recente" action={<SeeAllLink to="/admin/auditoria" />} />
          {audit.length === 0 ? (
            <EmptyState variant="inline" icon={ScrollText} title="Sem atividade" description="Ações de admin aparecem aqui." />
          ) : (
            <ol className="relative ms-2 space-y-4 border-s border-line">
              {audit.map((e) => (
                <li key={e.id} className="relative ps-5">
                  <span aria-hidden className="absolute top-1.5 -start-[5px] size-2.5 rounded-full bg-surface-3 ring-2 ring-brand/60" />
                  <p className="text-sm text-fg">{e.summary}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-2xs text-fg-subtle">
                    <span>{users[e.actorId]?.nickname ?? 'Sistema'}</span>
                    <span aria-hidden>·</span>
                    <span>{auditTargetLabel[e.targetType]}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={e.at}>{formatRelative(e.at, now)}</time>
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Atalhos" />
          <div className="grid gap-2">
            <ButtonLink to="/admin/campeonatos/novo" variant="primary" icon={Plus} block>
              Novo campeonato
            </ButtonLink>
            <Button variant="secondary" icon={Timer} block onClick={processDeadlines}>
              Processar prazos
            </Button>
            <ButtonLink to="/admin/disputas" variant="ghost" icon={Gavel} block>
              Fila de disputas
            </ButtonLink>
            <ButtonLink to="/admin/partidas" variant="ghost" icon={ListChecks} block>
              Todas as partidas
            </ButtonLink>
            <ButtonLink to="/admin/suporte" variant="ghost" icon={LifeBuoy} block>
              Tickets de suporte
            </ButtonLink>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-2xs text-fg-subtle">
            <Clock className="mt-px size-3.5 shrink-0" aria-hidden />
            Processar prazos abre check-ins, aplica W.O. e auto-confirma placares vencidos.
          </p>
        </Card>
      </div>
    </>
  )
}
