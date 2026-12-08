import { useEffect, useState } from 'react'
import { CalendarClock, DoorOpen, Gavel, PencilLine, Shuffle, UserX } from 'lucide-react'
import type { Match } from '@/domain/types'
import {
  Button,
  ButtonLink,
  ConfirmDialog,
  Field,
  Input,
  MatchStatusPill,
  ResponsiveSheet,
  SegmentedControl,
  Tag,
  Textarea,
} from '@/components/ui'
import { useApp } from '@/store/useApp'
import { useTeam, useTournament } from '@/store/selectors'
import { bestOfLabel } from '@/lib/labels'
import { formatMatchDateTime } from '@/lib/format'
import { fromLocalInput, notify, toLocalInput } from './helpers'
import { ResultFields, winnerIdOf, type ResultValue } from './ResultFields'

type Panel = 'result' | 'walkover' | 'schedule'
type WoChoice = 'A' | 'B' | 'double'

const CLOSED = ['finished', 'walkover', 'cancelled'] as const

/** Sheet de operação de uma partida (admin): resultado, W.O., reagendamento, simulação e sala. */
export function MatchAdminSheet({ match, open, onClose }: { match: Match | undefined; open: boolean; onClose: () => void }) {
  const teamA = useTeam(match?.teamAId)
  const teamB = useTeam(match?.teamBId)
  const tournament = useTournament(match?.tournamentId)
  const [panel, setPanel] = useState<Panel>('result')
  const [result, setResult] = useState<ResultValue>({ scoreA: 0, scoreB: 0, winner: 'A' })
  const [note, setNote] = useState('')
  const [wo, setWo] = useState<WoChoice>('A')
  const [when, setWhen] = useState('')
  const [confirmWo, setConfirmWo] = useState(false)

  useEffect(() => {
    if (!open || !match) return
    const r = match.result
    setPanel('result')
    setResult({
      scoreA: r?.scoreA ?? 0,
      scoreB: r?.scoreB ?? 0,
      winner: r?.winnerId && r.winnerId === match.teamBId ? 'B' : 'A',
    })
    setNote('')
    setWo('A')
    setWhen(toLocalInput(match.scheduledAt))
    // reinicia só quando abre outra partida
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, match?.id])

  if (!match) return null
  const hasTeams = !!match.teamAId && !!match.teamBId
  const closed = (CLOSED as readonly string[]).includes(match.status)
  const app = useApp.getState

  const saveResult = () => {
    const ok = notify(
      app().adminSetMatchResult(match.id, {
        scoreA: result.scoreA,
        scoreB: result.scoreB,
        winnerId: winnerIdOf(result, match.teamAId, match.teamBId),
        note: note.trim() || undefined,
      }),
      'Resultado salvo',
      `${teamA?.tag ?? 'A'} ${result.scoreA} × ${result.scoreB} ${teamB?.tag ?? 'B'}`,
    )
    if (ok) onClose()
  }

  const applyWo = () => {
    const winnerId = wo === 'double' ? null : wo === 'A' ? match.teamAId : match.teamBId
    const ok = notify(app().adminApplyWalkover(match.id, winnerId), wo === 'double' ? 'Duplo W.O. aplicado' : 'W.O. aplicado')
    setConfirmWo(false)
    if (ok) onClose()
  }

  const reschedule = () => {
    const iso = fromLocalInput(when)
    if (!iso) {
      app().toast({ kind: 'error', title: 'Data inválida', description: 'Escolha data e hora para a partida.' })
      return
    }
    if (notify(app().adminRescheduleMatch(match.id, iso), 'Partida reagendada', formatMatchDateTime(iso))) onClose()
  }

  const simulate = () => {
    if (notify(app().adminSimulateMatch(match.id), 'Partida simulada', 'Resultado aleatório gerado (demonstração).')) onClose()
  }

  const woWinnerName = wo === 'A' ? teamA?.name : wo === 'B' ? teamB?.name : null

  return (
    <>
      <ResponsiveSheet
        open={open}
        onClose={onClose}
        size="lg"
        title={`${teamA?.tag ?? 'A definir'} vs ${teamB?.tag ?? 'A definir'}`}
        description={[tournament?.name, match.label, bestOfLabel(match.bestOf)].filter(Boolean).join(' · ')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <ButtonLink to={`/partidas/${match.id}`} variant="ghost" icon={DoorOpen}>
              Abrir sala
            </ButtonLink>
            {hasTeams && !closed && (
              <Button variant="secondary" icon={Shuffle} onClick={simulate}>
                Simular (demo)
              </Button>
            )}
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <MatchStatusPill match={match} />
          <Tag icon={CalendarClock}>{match.scheduledAt ? formatMatchDateTime(match.scheduledAt) : 'Sem horário'}</Tag>
          {match.result && (
            <Tag tone="info">
              Resultado atual {match.result.scoreA} × {match.result.scoreB}
            </Tag>
          )}
        </div>

        {!hasTeams ? (
          <p className="rounded-xl bg-surface-3 p-4 text-sm text-fg-muted">
            Os dois times ainda não estão definidos. Dá para reagendar, mas resultado e W.O. ficam disponíveis quando o confronto estiver completo.
          </p>
        ) : null}

        <SegmentedControl
          block
          className="my-4"
          label="Ação na partida"
          value={panel}
          onChange={setPanel}
          options={[
            { value: 'result', label: 'Resultado', icon: PencilLine },
            { value: 'walkover', label: 'W.O.', icon: UserX },
            { value: 'schedule', label: 'Reagendar', icon: CalendarClock },
          ]}
        />

        {panel === 'result' && (
          <div className="space-y-4">
            <ResultFields value={result} onChange={setResult} teamA={teamA} teamB={teamB} />
            <Field label="Nota (auditoria)" optional hint="Aparece no histórico da partida e na auditoria.">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder="Ex.: placar corrigido conforme link da GamersClub" />
            </Field>
            <Button variant="primary" block icon={Gavel} disabled={!hasTeams} onClick={saveResult}>
              {match.result ? 'Corrigir resultado' : 'Salvar resultado'}
            </Button>
          </div>
        )}

        {panel === 'walkover' && (
          <div className="space-y-4">
            <p className="text-sm text-fg-muted">W.O. não altera o Elo. Escolha quem avança ou aplique duplo W.O. quando nenhum time compareceu.</p>
            <SegmentedControl
              block
              label="Vencedor por W.O."
              value={wo}
              onChange={setWo}
              options={[
                { value: 'A', label: teamA?.tag ?? 'Time A' },
                { value: 'B', label: teamB?.tag ?? 'Time B' },
                { value: 'double', label: 'Duplo W.O.' },
              ]}
            />
            <Button variant="danger" block icon={UserX} disabled={!hasTeams} onClick={() => setConfirmWo(true)}>
              Aplicar W.O.
            </Button>
          </div>
        )}

        {panel === 'schedule' && (
          <div className="space-y-4">
            <Field label="Nova data e hora" required>
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </Field>
            <Button variant="primary" block icon={CalendarClock} disabled={closed} onClick={reschedule}>
              Reagendar partida
            </Button>
            {closed && <p className="text-xs text-fg-subtle">Partidas encerradas não podem ser reagendadas.</p>}
          </div>
        )}
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmWo}
        onClose={() => setConfirmWo(false)}
        onConfirm={applyWo}
        title={wo === 'double' ? 'Aplicar duplo W.O.?' : 'Aplicar W.O.?'}
        description={
          wo === 'double'
            ? 'Os dois times serão eliminados desta partida e ninguém avança na chave.'
            : `${woWinnerName ?? 'O time escolhido'} vence por W.O. e avança na chave. O adversário é notificado.`
        }
        confirmLabel={wo === 'double' ? 'Aplicar duplo W.O.' : 'Aplicar W.O.'}
        icon={UserX}
      />
    </>
  )
}
