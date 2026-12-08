import type { ID, Team } from '@/domain/types'
import { NumberStepper, SegmentedControl, TeamLogo } from '@/components/ui'

export interface ResultValue {
  scoreA: number
  scoreB: number
  winner: 'A' | 'B'
}

/** Vencedor implícito pelo placar (empate mantém o atual). */
export function autoWinner(v: ResultValue): 'A' | 'B' {
  if (v.scoreA > v.scoreB) return 'A'
  if (v.scoreB > v.scoreA) return 'B'
  return v.winner
}

export function winnerIdOf(v: ResultValue, teamAId: ID | null, teamBId: ID | null): ID | null {
  return v.winner === 'A' ? teamAId : teamBId
}

/** Placar (dois steppers) + vencedor. O vencedor acompanha o placar ao editar. */
export function ResultFields({
  value,
  onChange,
  teamA,
  teamB,
  max = 99,
}: {
  value: ResultValue
  onChange: (v: ResultValue) => void
  teamA?: Team
  teamB?: Team
  max?: number
}) {
  const setScore = (patch: Partial<ResultValue>) => {
    const next = { ...value, ...patch }
    onChange({ ...next, winner: autoWinner(next) })
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamLogo team={teamA} size={40} />
          <span className="w-full truncate text-sm font-semibold">{teamA?.name ?? 'A definir'}</span>
          <NumberStepper value={value.scoreA} onChange={(n) => setScore({ scoreA: n })} min={0} max={max} label={`Placar de ${teamA?.name ?? 'time A'}`} />
        </div>
        <span aria-hidden className="font-score text-2xl text-fg-faint">
          ×
        </span>
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamLogo team={teamB} size={40} />
          <span className="w-full truncate text-sm font-semibold">{teamB?.name ?? 'A definir'}</span>
          <NumberStepper value={value.scoreB} onChange={(n) => setScore({ scoreB: n })} min={0} max={max} label={`Placar de ${teamB?.name ?? 'time B'}`} />
        </div>
      </div>
      <div>
        <p className="mb-2 text-overline text-fg-subtle uppercase">Vencedor</p>
        <SegmentedControl
          block
          label="Vencedor"
          value={value.winner}
          onChange={(w) => onChange({ ...value, winner: w })}
          options={[
            { value: 'A', label: teamA?.tag ?? teamA?.name ?? 'Time A' },
            { value: 'B', label: teamB?.tag ?? teamB?.name ?? 'Time B' },
          ]}
        />
      </div>
    </div>
  )
}
