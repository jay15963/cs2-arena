import { useEffect, useState } from 'react'
import { CheckCheck, DoorOpen, ExternalLink, Gavel, Lock, MessageSquare, Send, Settings2, ShieldCheck } from 'lucide-react'
import type { Dispute, ScoreReport, Team } from '@/domain/types'
import {
  Button,
  ButtonAnchor,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  MatchStatusPill,
  StatusPill,
  SwitchField,
  Tag,
  TeamLogo,
  Textarea,
} from '@/components/ui'
import { PlayerAvatar } from '@/components/shared'
import { useMatch, useTeam, useTournament, useUsersById } from '@/store/selectors'
import { useApp } from '@/store/useApp'
import { disputeStatusMeta, bestOfLabel } from '@/lib/labels'
import { formatMatchDateTime, formatRelative } from '@/lib/format'
import { isGamersClubUrl, isHttpUrl } from '@/lib/match'
import { cn } from '@/lib/cn'
import { notify } from './helpers'
import { ResultFields, winnerIdOf, type ResultValue } from './ResultFields'

const NOTE_MIN = 10

function ReportCard({
  side,
  team,
  report,
  teamA,
  teamB,
  reporterName,
  onAccept,
}: {
  side: 'A' | 'B'
  team?: Team
  report?: ScoreReport
  teamA?: Team
  teamB?: Team
  reporterName?: string
  onAccept?: () => void
}) {
  const gc = report?.matchUrl && isHttpUrl(report.matchUrl)
  return (
    <Card className="flex flex-col">
      <div className="flex items-center gap-3">
        <TeamLogo team={team} size={32} />
        <div className="min-w-0">
          <p className="text-overline text-fg-subtle uppercase">Reporte do time {side}</p>
          <p className="truncate text-sm font-semibold">{team?.name ?? 'A definir'}</p>
        </div>
      </div>
      {!report ? (
        <p className="mt-4 rounded-xl bg-surface-3 p-4 text-sm text-fg-muted">Este time não enviou placar.</p>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-center gap-3 rounded-xl bg-surface-3 py-4">
            <span className="text-xs font-semibold text-fg-muted">{teamA?.tag ?? 'A'}</span>
            <span className="font-score text-4xl tabular-nums">
              {report.scoreA}
              <span className="mx-2 text-fg-faint">×</span>
              {report.scoreB}
            </span>
            <span className="text-xs font-semibold text-fg-muted">{teamB?.tag ?? 'B'}</span>
          </div>
          {report.maps && report.maps.length > 0 && (
            <ul className="mt-3 space-y-1.5" aria-label="Mapas">
              {report.maps.map((m, i) => (
                <li key={`${m.map}-${i}`} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-1.5 text-sm">
                  <span className="text-fg-muted">{m.map}</span>
                  <span className="font-score tabular-nums">
                    {m.roundsA} × {m.roundsB}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {report.note && <p className="mt-3 text-sm text-fg-muted">“{report.note}”</p>}
          <p className="mt-3 text-2xs text-fg-subtle">
            {reporterName ? `Enviado por ${reporterName} · ` : ''}
            {formatRelative(report.at)}
          </p>
          <div className="mt-auto space-y-2 pt-4">
            {gc ? (
              <ButtonAnchor href={report.matchUrl} variant="primary" block icon={ExternalLink}>
                {isGamersClubUrl(report.matchUrl) ? 'Ver partida na GamersClub' : 'Abrir link da partida'}
              </ButtonAnchor>
            ) : (
              <p className="text-xs text-loss-fg">Link da partida ausente ou inválido.</p>
            )}
            {gc && (
              <p className="flex items-center justify-center gap-1 text-2xs text-fg-subtle">
                <ShieldCheck className="size-3.5 text-brand" aria-hidden /> Fonte da verdade para a decisão
              </p>
            )}
            {onAccept && (
              <Button variant="outline" block size="sm" icon={CheckCheck} onClick={onAccept}>
                Aceitar versão do {team?.tag ?? `time ${side}`}
              </Button>
            )}
          </div>
        </>
      )}
    </Card>
  )
}

/** Detalhe de uma disputa: partida, dois reportes, mensagens e decisão. */
export function DisputeDetail({ dispute, now }: { dispute: Dispute; now: number }) {
  const match = useMatch(dispute.matchId)
  const tournament = useTournament(dispute.tournamentId)
  const teamA = useTeam(match?.teamAId)
  const teamB = useTeam(match?.teamBId)
  const users = useUsersById()
  const [result, setResult] = useState<ResultValue>({ scoreA: 0, scoreB: 0, winner: 'A' })
  const [note, setNote] = useState('')
  const [noteTouched, setNoteTouched] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [msg, setMsg] = useState('')
  const [internal, setInternal] = useState(true)

  useEffect(() => {
    const r = match?.reports.A ?? match?.reports.B
    setResult({ scoreA: r?.scoreA ?? 0, scoreB: r?.scoreB ?? 0, winner: r && r.scoreB > r.scoreA ? 'B' : 'A' })
    setNote('')
    setNoteTouched(false)
    setMsg('')
    // reinicia ao trocar de disputa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispute.id])

  const meta = disputeStatusMeta[dispute.status]
  const resolved = dispute.status === 'resolved'
  const noteError = noteTouched && note.trim().length < NOTE_MIN ? `Explique a decisão (mínimo ${NOTE_MIN} caracteres).` : undefined
  const winnerTeam = result.winner === 'A' ? teamA : teamB

  const accept = (r?: ScoreReport) => {
    if (!r) return
    setResult({ scoreA: r.scoreA, scoreB: r.scoreB, winner: r.scoreA >= r.scoreB ? 'A' : 'B' })
    const tag = r.teamId === teamA?.id ? teamA?.tag : teamB?.tag
    if (!note.trim()) setNote(`Placar do ${tag ?? 'time'} confirmado pelo link da GamersClub.`)
  }

  const resolve = () => {
    if (!match) return
    const ok = notify(
      useApp.getState().adminResolveDispute(dispute.id, {
        scoreA: result.scoreA,
        scoreB: result.scoreB,
        winnerId: winnerIdOf(result, match.teamAId, match.teamBId),
        note: note.trim(),
      }),
      'Disputa resolvida',
      `${teamA?.tag ?? 'A'} ${result.scoreA} × ${result.scoreB} ${teamB?.tag ?? 'B'}`,
    )
    setConfirm(false)
    if (ok) setNote('')
  }

  const send = () => {
    const body = msg.trim()
    if (!body) return
    if (notify(useApp.getState().adminDisputeMessage(dispute.id, body, internal), internal ? 'Nota interna salva' : 'Mensagem enviada')) setMsg('')
  }

  return (
    <div className="space-y-4">
      {/* Partida */}
      <Card variant={resolved ? 'base' : 'highlight'}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill label={meta.label} tone={meta.tone} icon={meta.icon} />
          {match && <MatchStatusPill match={match} short />}
          <Tag>Aberta {formatRelative(dispute.createdAt, now)}</Tag>
        </div>
        <p className="mt-3 text-2xs text-fg-subtle">
          {[tournament?.name, match?.label, match ? bestOfLabel(match.bestOf) : null, match?.scheduledAt ? formatMatchDateTime(match.scheduledAt) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mt-2 flex min-w-0 items-center gap-3">
          <TeamLogo team={teamA} size={40} />
          <span className="min-w-0 flex-1 truncate font-heading text-lg">{teamA?.name ?? 'A definir'}</span>
          <span className="shrink-0 text-xs font-bold text-fg-faint">VS</span>
          <span className="min-w-0 flex-1 truncate text-right font-heading text-lg">{teamB?.name ?? 'A definir'}</span>
          <TeamLogo team={teamB} size={40} />
        </div>
        <p className="mt-3 rounded-xl bg-surface-3 p-3 text-sm text-fg-muted">
          <span className="font-semibold text-fg">Motivo: </span>
          {dispute.reason}
        </p>
        {match && (
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink to={`/partidas/${match.id}`} size="sm" variant="ghost" icon={DoorOpen}>
              Abrir sala
            </ButtonLink>
            <ButtonLink to={`/admin/partidas?match=${match.id}`} size="sm" variant="ghost" icon={Settings2}>
              Operar partida
            </ButtonLink>
          </div>
        )}
      </Card>

      {/* Reportes */}
      <section aria-label="Reportes dos times" className="grid gap-4 md:grid-cols-2">
        <ReportCard
          side="A"
          team={teamA}
          teamA={teamA}
          teamB={teamB}
          report={match?.reports.A}
          reporterName={match?.reports.A ? users[match.reports.A.reportedBy]?.nickname : undefined}
          onAccept={!resolved && match?.reports.A ? () => accept(match.reports.A) : undefined}
        />
        <ReportCard
          side="B"
          team={teamB}
          teamA={teamA}
          teamB={teamB}
          report={match?.reports.B}
          reporterName={match?.reports.B ? users[match.reports.B.reportedBy]?.nickname : undefined}
          onAccept={!resolved && match?.reports.B ? () => accept(match.reports.B) : undefined}
        />
      </section>

      {/* Decisão */}
      {resolved && dispute.resolution ? (
        <Card>
          <CardHeader title="Decisão" />
          <p className="font-score text-3xl tabular-nums">
            {teamA?.tag ?? 'A'} {dispute.resolution.scoreA} × {dispute.resolution.scoreB} {teamB?.tag ?? 'B'}
          </p>
          <p className="mt-1 text-sm text-fg-muted">
            Vencedor:{' '}
            <span className="font-semibold text-fg">
              {dispute.resolution.winnerId === teamA?.id ? teamA?.name : dispute.resolution.winnerId === teamB?.id ? teamB?.name : 'nenhum'}
            </span>
          </p>
          <p className="mt-3 rounded-xl bg-surface-3 p-3 text-sm text-fg-muted">{dispute.resolution.note}</p>
          <p className="mt-2 text-2xs text-fg-subtle">
            Por {users[dispute.resolution.resolvedBy]?.nickname ?? 'admin'} · {formatRelative(dispute.resolution.resolvedAt, now)}
          </p>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Decisão" action={<Gavel className="size-5 text-brand" aria-hidden />} />
          <div className="space-y-4">
            <ResultFields value={result} onChange={setResult} teamA={teamA} teamB={teamB} />
            <Field label="Justificativa" required error={noteError} hint="Fica registrada na partida, na auditoria e é enviada aos capitães.">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => setNoteTouched(true)}
                rows={3}
                maxLength={500}
                showCount
                placeholder="Ex.: link da GamersClub confirma 13 × 9 para FNX."
              />
            </Field>
            <Button
              variant="primary"
              block
              icon={Gavel}
              disabled={!match?.teamAId || !match?.teamBId}
              onClick={() => {
                setNoteTouched(true)
                if (note.trim().length >= NOTE_MIN) setConfirm(true)
              }}
            >
              Resolver disputa
            </Button>
          </div>
        </Card>
      )}

      {/* Mensagens */}
      <Card>
        <CardHeader title="Mensagens" action={<Tag icon={MessageSquare}>{dispute.messages.length}</Tag>} />
        {dispute.messages.length === 0 ? (
          <EmptyState variant="inline" icon={MessageSquare} title="Sem mensagens" description="Converse com os capitães ou registre notas internas." />
        ) : (
          <ol className="space-y-3">
            {dispute.messages.map((m) => {
              const author = users[m.authorId]
              return (
                <li key={m.id} className={cn('flex gap-3 rounded-xl p-3', m.internal ? 'bg-pending/8 ring-1 ring-pending/25 ring-inset' : 'bg-surface-3')}>
                  {author ? <PlayerAvatar user={author} size={32} /> : <span className="size-8 shrink-0 rounded-full bg-white/5" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-semibold">{author?.nickname ?? 'Sistema'}</span>
                      {author?.role === 'admin' && <StatusPill label="Admin" tone="admin" />}
                      {m.internal && <StatusPill label="Nota interna" tone="pending" icon={Lock} />}
                      <span className="text-2xs text-fg-subtle">{formatRelative(m.at, now)}</span>
                    </div>
                    <p className="mt-1 text-sm break-words whitespace-pre-line text-fg-muted">{m.body}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        <form
          className="mt-4 space-y-3 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <Field label="Nova mensagem" labelHidden>
            <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} maxLength={1000} placeholder={internal ? 'Nota visível só para admins…' : 'Mensagem para os capitães…'} />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SwitchField label="Nota interna" description="Só admins veem" checked={internal} onChange={setInternal} />
            <Button type="submit" variant={internal ? 'secondary' : 'primary'} icon={Send} disabled={!msg.trim()}>
              {internal ? 'Salvar nota' : 'Enviar aos capitães'}
            </Button>
          </div>
        </form>
      </Card>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={resolve}
        variant="primary"
        icon={Gavel}
        iconTone="brand"
        title="Confirmar decisão?"
        description={`${teamA?.tag ?? 'A'} ${result.scoreA} × ${result.scoreB} ${teamB?.tag ?? 'B'} — vitória de ${winnerTeam?.name ?? 'time escolhido'}. O resultado é aplicado na chave e os capitães são notificados.`}
        confirmLabel="Resolver disputa"
      />
    </div>
  )
}
