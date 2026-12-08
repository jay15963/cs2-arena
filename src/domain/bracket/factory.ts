import { addMinutes, toIso } from '../time'
import type { BestOf, BracketSide, ID, ISODate, Match, MatchSlotSource, Stage } from '../types'
import { lobbyCode, lobbyPassword } from './lobby'
import { stageKey } from './seeding'

/** Opções comuns dos geradores (padrões vêm de `stage.config` / `stage.startsAt`). */
export interface GenerateOptions {
  /** Início da 1ª rodada. */
  startsAt?: ISODate | null
  /** Minutos entre rodadas (agenda automática). */
  intervalMinutes?: number
  bestOf?: BestOf
  finalBestOf?: BestOf
  /** Momento gravado nos resultados automáticos (byes). Padrão: início do estágio. */
  at?: ISODate
}

/** Id determinístico da partida dentro do estágio: `m_<estágio>_<chave>`. */
export function matchIdFor(stageId: ID, key: string): ID {
  return `m_${stageKey(stageId)}_${key}`
}

export interface NewMatchFields {
  key: string
  round: number
  position: number
  label: string
  side?: BracketSide
  groupId?: ID
  teamAId?: ID | null
  teamBId?: ID | null
  sourceA?: MatchSlotSource
  sourceB?: MatchSlotSource
  bestOf: BestOf
  scheduledAt: ISODate | null
  swissRecord?: string
}

export function createMatch(stage: Pick<Stage, 'id' | 'tournamentId'>, f: NewMatchFields): Match {
  const id = matchIdFor(stage.id, f.key)
  const teamAId = f.teamAId ?? null
  const teamBId = f.teamBId ?? null
  const both = !!teamAId && !!teamBId
  const match: Match = {
    id,
    tournamentId: stage.tournamentId,
    stageId: stage.id,
    round: f.round,
    position: f.position,
    label: f.label,
    teamAId,
    teamBId,
    nextMatchId: null,
    loserNextMatchId: null,
    bestOf: f.bestOf,
    scheduledAt: f.scheduledAt,
    status: both ? 'scheduled' : 'pending',
    checkIn: { A: null, B: null },
    lobby: { code: lobbyCode(id), password: lobbyPassword(id), hostTeamId: both ? teamAId : null },
    reports: {},
    disputeId: null,
    events: [],
  }
  if (f.side) match.side = f.side
  if (f.groupId) match.groupId = f.groupId
  if (f.sourceA) match.sourceA = f.sourceA
  if (f.sourceB) match.sourceB = f.sourceB
  if (f.swissRecord) match.swissRecord = f.swissRecord
  return match
}

/** Horário da partida no "slot" `slot` (0 = início do estágio). */
export function slotTime(startsAt: ISODate | null | undefined, slot: number, intervalMinutes: number): ISODate | null {
  if (!startsAt) return null
  return toIso(addMinutes(startsAt, slot * Math.max(0, intervalMinutes)))
}

/** Liga a saída (vencedor/perdedor) de `from` ao slot de `to`. Altera `from` (objeto recém-criado). */
export function linkWinner(from: Match, to: Match, slot: 'A' | 'B'): void {
  from.nextMatchId = to.id
  from.nextMatchSlot = slot
  const source: MatchSlotSource = { type: 'winner', matchId: from.id }
  if (slot === 'A') to.sourceA = source
  else to.sourceB = source
}

export function linkLoser(from: Match, to: Match, slot: 'A' | 'B'): void {
  from.loserNextMatchId = to.id
  from.loserNextMatchSlot = slot
  const source: MatchSlotSource = { type: 'loser', matchId: from.id }
  if (slot === 'A') to.sourceA = source
  else to.sourceB = source
}

export function toIndex(matches: readonly Match[]): Record<ID, Match> {
  const index: Record<ID, Match> = {}
  for (const m of matches) index[m.id] = m
  return index
}

export function defaultAt(opts: GenerateOptions, stage: Pick<Stage, 'startsAt'>): ISODate {
  return opts.at ?? opts.startsAt ?? stage.startsAt ?? toIso(Date.now())
}
