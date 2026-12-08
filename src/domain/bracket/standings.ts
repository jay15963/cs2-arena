/**
 * Classificação de um estágio (ou grupo): vitórias, saldo de mapas (MD3/MD5) ou rounds (MD1),
 * confronto direto e situação (classificado / eliminado / vivo).
 */
import type { ID, Match, Stage, StandingRow } from '../types'
import { gslGroupPositions } from './gsl'
import { isSettled } from './progression'
import { swissRecords, swissTargets } from './swiss'

interface Acc extends StandingRow {
  seed: number
  buchholz: number
}

function emptyRow(teamId: ID, seed: number): Acc {
  return {
    teamId,
    played: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    scoreFor: 0,
    scoreAgainst: 0,
    diff: 0,
    points: 0,
    position: 0,
    seed,
    buchholz: 0,
  }
}

/** Participantes do estágio/grupo, em ordem de seed. */
function participantsOf(stage: Stage, groupId?: ID): ID[] {
  if (groupId) return stage.groups.find((g) => g.id === groupId)?.teamIds ?? []
  if (stage.participantIds.length) return stage.participantIds
  return stage.groups.flatMap((g) => g.teamIds)
}

/** Confrontos entre os times de `ids` (mini-tabela de vitórias). */
function headToHeadWins(ids: Set<ID>, matches: readonly Match[]): Map<ID, number> {
  const wins = new Map<ID, number>()
  for (const m of matches) {
    if (!m.teamAId || !m.teamBId || !ids.has(m.teamAId) || !ids.has(m.teamBId)) continue
    const w = m.result?.winnerId
    if (w) wins.set(w, (wins.get(w) ?? 0) + 1)
  }
  return wins
}

/**
 * Desfecho de uma chave de eliminação, derivado do jogo decisivo: `null` enquanto não está definido;
 * senão, o conjunto de quem avança (o campeão — vencedor do reset, se jogado, ou da grande final/Final —
 * ou, num estágio intermediário, os vencedores da última rodada). Com o reset pendente, ninguém avança.
 */
function eliminationOutcome(stage: Stage, matches: readonly Match[]): Set<ID> | null {
  if (stage.format === 'double_elim') {
    const gf = matches.find((m) => m.side === 'grand_final' && m.round === 1)
    const reset = matches.find((m) => m.side === 'grand_final' && m.round === 2)
    if (reset && isSettled(reset) && reset.result?.source !== 'bye') {
      const w = reset.result?.winnerId
      return new Set(w ? [w] : [])
    }
    if (!gf || !isSettled(gf)) return null
    if (reset && !isSettled(reset)) return null
    const w = gf.result?.winnerId
    return new Set(w ? [w] : [])
  }
  const main = matches.filter((m) => m.side !== 'third_place')
  if (!main.length) return null
  const maxRound = Math.max(...main.map((m) => m.round))
  const last = main.filter((m) => m.round === maxRound)
  if (!last.every(isSettled)) return null
  return new Set(last.map((m) => m.result?.winnerId).filter((id): id is ID => !!id))
}

function isGroupComplete(matches: readonly Match[]): boolean {
  return matches.length > 0 && matches.every(isSettled)
}

/**
 * `computeStandings(stage, matches, groupId?)` → linhas ordenadas com `position` 1-based.
 * - Round robin: 3 pontos por vitória; desempate por confronto direto, saldo, pró e seed.
 * - Suíço: vitórias, derrotas, Buchholz, saldo, seed; status pelos alvos do suíço.
 * - GSL: posições do grupo pela chave (Vencedores → 1º; Decisiva → 2º/3º; Eliminação → 4º).
 * - Eliminação: vitórias/derrotas; eliminado ao perder (dupla: duas derrotas).
 */
export function computeStandings(stage: Stage, matches: readonly Match[], groupId?: ID): StandingRow[] {
  const participants = participantsOf(stage, groupId)
  const relevant = matches.filter((m) => m.stageId === stage.id && (!groupId || m.groupId === groupId))
  const rows = new Map<ID, Acc>()
  participants.forEach((id, i) => rows.set(id, emptyRow(id, i)))
  const row = (id: ID): Acc => {
    let r = rows.get(id)
    if (!r) {
      r = emptyRow(id, rows.size)
      rows.set(id, r)
    }
    return r
  }

  for (const m of relevant) {
    if (!isSettled(m) || !m.result) continue
    const { teamAId: a, teamBId: b, result } = m
    if (a && b) {
      const ra = row(a)
      const rb = row(b)
      ra.played++
      rb.played++
      ra.scoreFor += result.scoreA
      ra.scoreAgainst += result.scoreB
      rb.scoreFor += result.scoreB
      rb.scoreAgainst += result.scoreA
      if (result.winnerId === a) {
        ra.wins++
        rb.losses++
      } else if (result.winnerId === b) {
        rb.wins++
        ra.losses++
      } else if (m.status === 'finished' && result.source !== 'walkover' && result.scoreA === result.scoreB) {
        ra.draws++
        rb.draws++
      } else {
        ra.losses++
        rb.losses++
      }
    } else if (stage.format === 'swiss' && result.source === 'bye' && result.winnerId) {
      row(result.winnerId).wins++
    }
  }

  const list = [...rows.values()]
  for (const r of list) r.diff = r.scoreFor - r.scoreAgainst

  switch (stage.format) {
    case 'round_robin': {
      for (const r of list) r.points = r.wins * 3 + r.draws
      const tieGroups = new Map<number, Set<ID>>()
      for (const r of list) {
        const set = tieGroups.get(r.points) ?? new Set<ID>()
        set.add(r.teamId)
        tieGroups.set(r.points, set)
      }
      const h2h = new Map<ID, number>()
      for (const ids of tieGroups.values()) {
        if (ids.size < 2) continue
        for (const [id, w] of headToHeadWins(ids, relevant.filter(isSettled))) h2h.set(id, w)
      }
      list.sort(
        (x, y) =>
          y.points - x.points ||
          (h2h.get(y.teamId) ?? 0) - (h2h.get(x.teamId) ?? 0) ||
          y.diff - x.diff ||
          y.scoreFor - x.scoreFor ||
          x.seed - y.seed,
      )
      list.forEach((r, i) => (r.position = i + 1))
      const perGroup = stage.config.advancePerGroup
      const complete = groupId
        ? isGroupComplete(relevant)
        : stage.groups.length <= 1 && isGroupComplete(relevant)
      for (const r of list) {
        if (!complete) r.status = 'alive'
        else if (perGroup > 0) r.status = r.position <= perGroup ? 'advanced' : 'eliminated'
        else r.status = r.position === 1 ? 'advanced' : 'eliminated'
      }
      break
    }
    case 'swiss': {
      const records = swissRecords(stage, relevant)
      const targets = swissTargets(stage)
      // estágio encerrado: vale a lista oficial de classificados (pode diferir do alvo após W.O. duplo)
      const official = stage.status === 'finished' && stage.advancedIds.length ? new Set(stage.advancedIds) : null
      for (const r of list) {
        r.points = r.wins
        r.buchholz = records.get(r.teamId)?.buchholz ?? 0
        r.status = official
          ? official.has(r.teamId)
            ? 'advanced'
            : 'eliminated'
          : r.wins >= targets.wins
            ? 'advanced'
            : r.losses >= targets.losses
              ? 'eliminated'
              : 'alive'
      }
      list.sort(
        (x, y) => y.wins - x.wins || x.losses - y.losses || y.buchholz - x.buchholz || y.diff - x.diff || x.seed - y.seed,
      )
      list.forEach((r, i) => (r.position = i + 1))
      break
    }
    case 'gsl': {
      const groups = groupId ? stage.groups.filter((g) => g.id === groupId) : stage.groups
      const positions = new Map<ID, number>()
      for (const g of groups) {
        for (const [id, pos] of gslGroupPositions(relevant.filter((m) => m.groupId === g.id))) positions.set(id, pos)
      }
      for (const r of list) r.points = r.wins * 3
      list.sort((x, y) => {
        const px = positions.get(x.teamId) ?? 99
        const py = positions.get(y.teamId) ?? 99
        if (groups.length <= 1 && px !== py) return px - py
        return y.wins - x.wins || x.losses - y.losses || px - py || y.diff - x.diff || x.seed - y.seed
      })
      list.forEach((r, i) => (r.position = i + 1))
      const perGroup = stage.config.advancePerGroup > 0 ? stage.config.advancePerGroup : 1
      for (const r of list) {
        const pos = positions.get(r.teamId)
        r.status = pos == null ? 'alive' : pos <= perGroup ? 'advanced' : 'eliminated'
      }
      break
    }
    default: {
      const maxLosses = stage.format === 'double_elim' ? 2 : 1
      for (const r of list) {
        r.points = r.wins
        r.status = r.losses >= maxLosses ? 'eliminated' : 'alive'
      }
      list.sort((x, y) => y.wins - x.wins || x.losses - y.losses || y.diff - x.diff || x.seed - y.seed)
      list.forEach((r, i) => (r.position = i + 1))
      const outcome = eliminationOutcome(stage, relevant)
      if (outcome) for (const r of list) r.status = outcome.has(r.teamId) ? 'advanced' : 'eliminated'
      break
    }
  }

  return list.map(({ seed: _seed, buchholz: _b, ...rest }) => rest)
}
