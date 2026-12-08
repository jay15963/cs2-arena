/**
 * Sistema suíço: rodada 1 por seed (metade de cima × metade de baixo); depois pareia times com o mesmo
 * recorde (melhor × pior do grupo de recorde, por Buchholz/seed), evitando revanches. Times param ao
 * atingir `swissWins` (classificados) ou `swissLosses` (eliminados).
 */
import type { ID, ISODate, Match, Stage } from '../types'
import { createMatch, defaultAt, slotTime, type GenerateOptions } from './factory'
import { swissLabel } from './labels'
import { appendEvent, isSettled } from './progression'

export interface SwissTargets {
  wins: number
  losses: number
}

export function swissTargets(stage: Pick<Stage, 'config'>): SwissTargets {
  return { wins: stage.config.swissWins ?? 3, losses: stage.config.swissLosses ?? 3 }
}

export interface SwissRecord {
  teamId: ID
  /** Posição de seed no estágio (0 = melhor). */
  seed: number
  wins: number
  losses: number
  byes: number
  opponents: ID[]
  scoreFor: number
  scoreAgainst: number
  /** Soma de (vitórias − derrotas) dos adversários enfrentados. */
  buchholz: number
}

/** Recorde de cada participante considerando partidas decididas (opcionalmente só antes de `beforeRound`). */
export function swissRecords(stage: Stage, matches: readonly Match[], beforeRound = Infinity): Map<ID, SwissRecord> {
  const records = new Map<ID, SwissRecord>()
  stage.participantIds.forEach((teamId, seed) => {
    records.set(teamId, { teamId, seed, wins: 0, losses: 0, byes: 0, opponents: [], scoreFor: 0, scoreAgainst: 0, buchholz: 0 })
  })
  const ensure = (teamId: ID): SwissRecord => {
    let rec = records.get(teamId)
    if (!rec) {
      rec = { teamId, seed: records.size, wins: 0, losses: 0, byes: 0, opponents: [], scoreFor: 0, scoreAgainst: 0, buchholz: 0 }
      records.set(teamId, rec)
    }
    return rec
  }
  for (const m of matches) {
    if (m.stageId !== stage.id || m.round >= beforeRound || !isSettled(m) || !m.result) continue
    const { teamAId: a, teamBId: b } = m
    if (a && b) {
      const ra = ensure(a)
      const rb = ensure(b)
      ra.opponents.push(b)
      rb.opponents.push(a)
      ra.scoreFor += m.result.scoreA
      ra.scoreAgainst += m.result.scoreB
      rb.scoreFor += m.result.scoreB
      rb.scoreAgainst += m.result.scoreA
      const w = m.result.winnerId
      if (w === a) {
        ra.wins++
        rb.losses++
      } else if (w === b) {
        rb.wins++
        ra.losses++
      } else {
        ra.losses++
        rb.losses++
      }
    } else if (m.result.winnerId && m.result.source === 'bye') {
      const r = ensure(m.result.winnerId)
      r.wins++
      r.byes++
    }
  }
  for (const rec of records.values()) {
    rec.buchholz = rec.opponents.reduce((sum, id) => {
      const o = records.get(id)
      return sum + (o ? o.wins - o.losses : 0)
    }, 0)
  }
  return records
}

export function isSwissDone(rec: Pick<SwissRecord, 'wins' | 'losses'>, targets: SwissTargets): boolean {
  return rec.wins >= targets.wins || rec.losses >= targets.losses
}

/** Ordenação de recorde: mais vitórias, menos derrotas, Buchholz, saldo, seed. */
export function compareSwissRecords(a: SwissRecord, b: SwissRecord): number {
  return (
    b.wins - a.wins ||
    a.losses - b.losses ||
    b.buchholz - a.buchholz ||
    b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst) ||
    a.seed - b.seed
  )
}

type Pair = [SwissRecord, SwissRecord]

const played = (a: SwissRecord, b: SwissRecord) => a.opponents.includes(b.teamId)

/** Emparelha uma lista (já ordenada) priorizando melhor × pior, com backtracking e limite de passos. */
function pairList(list: readonly SwissRecord[], allowRematch: boolean, budget: { steps: number }): Pair[] | null {
  if (list.length === 0) return []
  if (list.length % 2 === 1) return null
  const [first, ...rest] = list as [SwissRecord, ...SwissRecord[]]
  for (let j = rest.length - 1; j >= 0; j--) {
    if (--budget.steps < 0) return null
    const candidate = rest[j] as SwissRecord
    if (!allowRematch && played(first, candidate)) continue
    const remaining = rest.filter((_, k) => k !== j)
    const sub = pairList(remaining, allowRematch, budget)
    if (sub) return [[first, candidate], ...sub]
  }
  return null
}

const poolKey = (r: SwissRecord) => `${r.wins}-${r.losses}`

/** Agrupa por recorde, do melhor para o pior. */
function poolsOf(active: readonly SwissRecord[]): SwissRecord[][] {
  const map = new Map<string, SwissRecord[]>()
  for (const r of active) {
    const key = poolKey(r)
    const list = map.get(key) ?? []
    list.push(r)
    map.set(key, list)
  }
  return [...map.values()]
    .map((list) => [...list].sort(compareSwissRecords))
    .sort((a, b) => compareSwissRecords(a[0] as SwissRecord, b[0] as SwissRecord))
}

/**
 * Pareamento por grupos de recorde (do melhor para o pior). Grupo com número ímpar "flutua" o pior
 * colocado que permita fechar o resto sem revanche para o grupo de baixo. Devolve `null` se algum grupo
 * não fechar sem revanche — aí entra o pareamento de custo mínimo.
 */
function pairByPools(pools: readonly SwissRecord[][]): Pair[] | null {
  const pairs: Pair[] = []
  let carry: SwissRecord[] = []
  for (let p = 0; p < pools.length; p++) {
    const list = [...carry, ...(pools[p] as SwissRecord[])]
    carry = []
    if (list.length % 2 === 1) {
      if (p === pools.length - 1) return null
      let found = false
      for (let k = list.length - 1; k >= 0 && !found; k--) {
        const res = pairList(
          list.filter((_, i) => i !== k),
          false,
          { steps: 5000 },
        )
        if (res) {
          pairs.push(...res)
          carry = [list[k] as SwissRecord]
          found = true
        }
      }
      if (!found) return null
      continue
    }
    const res = pairList(list, false, { steps: 20000 })
    if (!res) return null
    pairs.push(...res)
  }
  return carry.length ? null : pairs
}

/** Distância entre recordes: |Δvitórias| + |Δderrotas| (0 = mesmo grupo de recorde). */
export function recordDistance(a: Pick<SwissRecord, 'wins' | 'losses'>, b: Pick<SwissRecord, 'wins' | 'losses'>): number {
  return Math.abs(a.wins - b.wins) + Math.abs(a.losses - b.losses)
}

const REMATCH_PENALTY = 1000

/**
 * Pareamento de custo mínimo (soma das distâncias de recorde; revanche custa `REMATCH_PENALTY` quando
 * permitida). Busca em profundidade com poda — cada time tenta primeiro o adversário de recorde mais
 * próximo e, no mesmo recorde, o pior colocado (melhor × pior) — e limite de passos: devolve o melhor
 * pareamento encontrado até lá.
 */
function pairMinCost(list: readonly SwissRecord[], allowRematch: boolean, budget: { steps: number }): Pair[] | null {
  const n = list.length
  if (n % 2 === 1) return null
  if (n === 0) return []
  const cost = (i: number, j: number) => {
    const a = list[i] as SwissRecord
    const b = list[j] as SwissRecord
    return recordDistance(a, b) + (played(a, b) ? REMATCH_PENALTY : 0)
  }
  const candidates: number[][] = list.map((a, i) => {
    const out: number[] = []
    for (let j = i + 1; j < n; j++) {
      if (!allowRematch && played(a, list[j] as SwissRecord)) continue
      out.push(j)
    }
    return out.sort((x, y) => cost(i, x) - cost(i, y) || y - x)
  })
  const pool = list.map(poolKey)
  const used = new Array<boolean>(n).fill(false)
  /** Cota inferior: cada grupo de recorde com número ímpar de times livres exige um jogo cruzado. */
  const lowerBound = () => {
    const odd = new Map<string, boolean>()
    for (let i = 0; i < n; i++) if (!used[i]) odd.set(pool[i] as string, !odd.get(pool[i] as string))
    let count = 0
    for (const v of odd.values()) if (v) count++
    return Math.ceil(count / 2)
  }
  const floor = lowerBound()
  let best: [number, number][] | null = null
  let bestCost = Number.POSITIVE_INFINITY
  const current: [number, number][] = []
  const dfs = (acc: number): boolean => {
    if (--budget.steps < 0) return true
    let i = 0
    while (i < n && used[i]) i++
    if (i === n) {
      if (acc < bestCost) {
        bestCost = acc
        best = [...current]
      }
      return bestCost <= floor
    }
    used[i] = true
    for (const j of candidates[i] as number[]) {
      if (used[j]) continue
      const next = acc + cost(i, j)
      if (next >= bestCost) continue
      used[j] = true
      if (next + lowerBound() < bestCost) {
        current.push([i, j])
        const stop = dfs(next)
        current.pop()
        if (stop) {
          used[j] = false
          used[i] = false
          return true
        }
      }
      used[j] = false
    }
    used[i] = false
    return false
  }
  dfs(0)
  const found = best as [number, number][] | null
  return found ? found.map(([i, j]) => [list[i] as SwissRecord, list[j] as SwissRecord]) : null
}

export interface SwissRoundOptions extends GenerateOptions {
  /** Horário da rodada (padrão: início do estágio + (rodada − 1) × intervalo). */
  scheduledAt?: ISODate | null
}

/**
 * Gera a rodada `roundNumber` do suíço a partir das partidas decididas das rodadas anteriores.
 * Retorna `[]` quando todos os times já atingiram as vitórias ou derrotas-alvo.
 * Com número ímpar de times vivos, o pior colocado sem folga recebe um bye (vitória).
 */
export function generateSwissRound(
  stage: Stage,
  matches: readonly Match[],
  roundNumber: number,
  opts: SwissRoundOptions = {},
): Match[] {
  const cfg = stage.config
  const targets = swissTargets(stage)
  const bestOf = opts.bestOf ?? cfg.bestOf
  const startsAt = opts.startsAt !== undefined ? opts.startsAt : (stage.startsAt ?? null)
  const interval = opts.intervalMinutes ?? cfg.roundIntervalMinutes
  const scheduledAt = opts.scheduledAt !== undefined ? opts.scheduledAt : slotTime(startsAt, roundNumber - 1, interval)
  const at = defaultAt(opts, stage)

  const records = swissRecords(stage, matches, roundNumber)
  let active = [...records.values()].filter((r) => !isSwissDone(r, targets))
  if (active.length === 0) return []

  const out: Match[] = []
  const make = (a: SwissRecord, b: SwissRecord | null, position: number): Match => {
    const record = `${a.wins}-${a.losses}`
    return createMatch(stage, {
      key: b ? `s${roundNumber}_${position}` : `s${roundNumber}_bye`,
      round: roundNumber,
      position,
      label: swissLabel(roundNumber, a.wins, a.losses, b ?? undefined),
      teamAId: a.teamId,
      teamBId: b?.teamId ?? null,
      bestOf,
      scheduledAt,
      swissRecord: record,
    })
  }

  let bye: SwissRecord | null = null
  if (active.length % 2 === 1) {
    bye = pickSwissBye(active, targets)
    active = active.filter((r) => r !== bye)
  }

  let pairs: Pair[]
  if (roundNumber === 1 || active.every((r) => r.wins === 0 && r.losses === 0 && r.opponents.length === 0)) {
    // Rodada 1: seed i × seed i + n/2
    const sorted = [...active].sort((a, b) => a.seed - b.seed)
    const half = sorted.length / 2
    pairs = []
    for (let i = 0; i < half; i++) pairs.push([sorted[i] as SwissRecord, sorted[i + half] as SwissRecord])
  } else {
    const sorted = [...active].sort(compareSwissRecords)
    pairs =
      pairByPools(poolsOf(active)) ??
      pairMinCost(sorted, false, { steps: 60000 }) ??
      pairMinCost(sorted, true, { steps: 60000 }) ??
      greedyPairs(sorted)
  }

  pairs.forEach(([a, b], i) => {
    // o melhor recorde/seed fica como time A (anfitrião)
    const [first, second] = compareSwissRecords(a, b) <= 0 ? [a, b] : [b, a]
    out.push(make(first, second, i))
  })

  if (bye) {
    const m = make(bye, null, out.length)
    out.push(
      appendEvent(
        { ...m, status: 'finished', result: { scoreA: 0, scoreB: 0, winnerId: bye.teamId, source: 'bye', decidedAt: at } },
        'finished',
        'Folga na rodada: vitória sem jogo (bye).',
        at,
        { teamId: bye.teamId },
      ),
    )
  }
  return out
}

/**
 * Quem recebe a folga (bye) quando sobra um time. Prioridades: não classificar ninguém sem jogar (a folga
 * vale vitória), depois quem teve menos folgas, depois o pior colocado.
 */
export function pickSwissBye(active: readonly SwissRecord[], targets: SwissTargets): SwissRecord {
  const sorted = [...active].sort(compareSwissRecords)
  const qualifies = (r: SwissRecord) => (r.wins + 1 >= targets.wins ? 1 : 0)
  let best = sorted[sorted.length - 1] as SwissRecord
  for (let i = sorted.length - 1; i >= 0; i--) {
    const r = sorted[i] as SwissRecord
    if (qualifies(r) < qualifies(best) || (qualifies(r) === qualifies(best) && r.byes < best.byes)) best = r
  }
  return best
}

function greedyPairs(list: SwissRecord[]): Pair[] {
  const pairs: Pair[] = []
  for (let i = 0; i + 1 < list.length; i += 2) pairs.push([list[i] as SwissRecord, list[i + 1] as SwissRecord])
  return pairs
}

/** Número máximo de rodadas do suíço (ex.: 3 vitórias / 3 derrotas → 5 rodadas). */
export function swissMaxRounds(targets: SwissTargets): number {
  return targets.wins + targets.losses - 1
}
