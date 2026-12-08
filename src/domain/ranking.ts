/**
 * Ranking de times por temporada: pontos por colocação (campeonatos finalizados), desempate por Elo,
 * variação de posição contra o último snapshot, forma recente e títulos.
 */
import { ELO_INITIAL } from './elo'
import type { EngineContext } from './engine/context'
import { isSettled } from './bracket/progression'
import type { Database, ID, Match, RankingSnapshot, Season, TeamRankingRow, Tournament } from './types'

export type SeasonScope = ID | 'all'

export function seasonTournaments(db: Pick<Database, 'tournaments'>, seasonId: SeasonScope): Tournament[] {
  return Object.values(db.tournaments).filter((t) => !t.deletedAt && (seasonId === 'all' || t.seasonId === seasonId))
}

/** Partidas jogadas (com dois times e desfecho, sem byes) — base de V/D e forma. */
export function isCountedMatch(m: Match): boolean {
  return !!m.teamAId && !!m.teamBId && isSettled(m) && !!m.result && m.result.source !== 'bye' && m.status !== 'cancelled'
}

export function decidedAtMs(m: Match): number {
  return Date.parse(m.result?.decidedAt ?? m.scheduledAt ?? '1970-01-01T00:00:00.000Z')
}

/** Elo do time num instante passado, somando os `eloDelta` das partidas até ali (campeonatos anulados não contam). */
export function teamEloAt(db: Pick<Database, 'matches' | 'tournaments'>, teamId: ID, atMs: number): number {
  let elo = ELO_INITIAL
  for (const m of Object.values(db.matches)) {
    const delta = m.result?.eloDelta
    if (!delta || decidedAtMs(m) > atMs || db.tournaments[m.tournamentId]?.deletedAt) continue
    if (m.teamAId === teamId) elo += delta.A
    else if (m.teamBId === teamId) elo += delta.B
  }
  return elo
}

export function latestSnapshot(db: Pick<Database, 'rankingSnapshots'>, seasonId: SeasonScope): RankingSnapshot | undefined {
  let best: RankingSnapshot | undefined
  for (const s of db.rankingSnapshots) {
    if (seasonId !== 'all' && s.seasonId !== seasonId) continue
    if (!best || s.takenAt > best.takenAt) best = s
  }
  return best
}

/** Coleções usadas pelo ranking (os seletores passam só estas fatias). */
export type RankingSource = Pick<Database, 'seasons' | 'tournaments' | 'matches' | 'teams' | 'rankingSnapshots'>

export function computeRanking(db: RankingSource, seasonId: SeasonScope): TeamRankingRow[] {
  const season: Season | undefined = seasonId === 'all' ? undefined : db.seasons[seasonId]
  const tournaments = seasonTournaments(db, seasonId)
  const tournamentIds = new Set(tournaments.map((t) => t.id))

  const points = new Map<ID, number>()
  const titles = new Map<ID, number>()
  const participants = new Set<ID>()
  for (const t of tournaments) {
    if (t.status !== 'finished') continue
    for (const p of t.placements ?? []) {
      points.set(p.teamId, (points.get(p.teamId) ?? 0) + p.points)
      participants.add(p.teamId)
    }
    if (t.championTeamId) titles.set(t.championTeamId, (titles.get(t.championTeamId) ?? 0) + 1)
  }

  const wins = new Map<ID, number>()
  const losses = new Map<ID, number>()
  const results = new Map<ID, { at: number; r: 'W' | 'L' }[]>()
  for (const m of Object.values(db.matches)) {
    if (!tournamentIds.has(m.tournamentId) || !isCountedMatch(m) || !m.result) continue
    const at = decidedAtMs(m)
    for (const side of ['A', 'B'] as const) {
      const teamId = side === 'A' ? m.teamAId : m.teamBId
      if (!teamId) continue
      participants.add(teamId)
      const won = m.result.winnerId === teamId
      if (won) wins.set(teamId, (wins.get(teamId) ?? 0) + 1)
      else losses.set(teamId, (losses.get(teamId) ?? 0) + 1)
      const list = results.get(teamId) ?? []
      list.push({ at, r: won ? 'W' : 'L' })
      results.set(teamId, list)
    }
  }

  const closedSeason = season && !season.active
  const eloCutoff = closedSeason ? Date.parse(season.endsAt) : null
  const snapshot = latestSnapshot(db, seasonId === 'all' ? (activeSeasonId(db) ?? 'all') : seasonId)
  const previous = new Map<ID, { position: number; elo: number }>()
  for (const e of snapshot?.entries ?? []) previous.set(e.teamId, { position: e.position, elo: e.elo })

  const rows: TeamRankingRow[] = [...participants]
    .filter((id) => !!db.teams[id])
    .map((teamId) => {
      const team = db.teams[teamId]
      const elo = eloCutoff != null ? teamEloAt(db, teamId, eloCutoff) : (team?.elo ?? ELO_INITIAL)
      const prev = previous.get(teamId)
      const form = (results.get(teamId) ?? [])
        .sort((a, b) => b.at - a.at)
        .slice(0, 5)
        .map((x) => x.r)
      return {
        teamId,
        position: 0,
        previousPosition: prev?.position ?? null,
        points: points.get(teamId) ?? 0,
        elo,
        eloDelta: prev ? elo - prev.elo : 0,
        wins: wins.get(teamId) ?? 0,
        losses: losses.get(teamId) ?? 0,
        titles: titles.get(teamId) ?? 0,
        form,
      }
    })

  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.elo - a.elo ||
      b.wins - a.wins ||
      (db.teams[a.teamId]?.name ?? '').localeCompare(db.teams[b.teamId]?.name ?? '', 'pt-BR'),
  )
  rows.forEach((r, i) => (r.position = i + 1))
  return rows
}

export function activeSeasonId(db: Pick<Database, 'seasons'>): ID | undefined {
  const seasons = Object.values(db.seasons)
  return (seasons.find((s) => s.active) ?? seasons.sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0])?.id
}

/**
 * Registra um snapshot do ranking atual da temporada (base das setas ▲▼ e do histórico de Elo).
 * Com `beforeTournamentId` (ao finalizar um campeonato), o Elo gravado é o de antes das partidas dele —
 * assim a variação de Elo no ranking mostra o efeito do campeonato, em vez de zerar.
 */
export function takeRankingSnapshot(
  w: Database,
  seasonId: ID,
  ctx: EngineContext,
  opts: { beforeTournamentId?: ID } = {},
): RankingSnapshot {
  const rows = computeRanking(w, seasonId)
  const adjust = new Map<ID, number>()
  if (opts.beforeTournamentId) {
    for (const m of Object.values(w.matches)) {
      const d = m.result?.eloDelta
      if (m.tournamentId !== opts.beforeTournamentId || !d || !m.teamAId || !m.teamBId) continue
      adjust.set(m.teamAId, (adjust.get(m.teamAId) ?? 0) + d.A)
      adjust.set(m.teamBId, (adjust.get(m.teamBId) ?? 0) + d.B)
    }
  }
  const snapshot: RankingSnapshot = {
    id: ctx.ids('rs'),
    seasonId,
    takenAt: ctx.now.toISOString(),
    entries: rows.map((r) => ({ teamId: r.teamId, position: r.position, points: r.points, elo: r.elo - (adjust.get(r.teamId) ?? 0) })),
  }
  w.rankingSnapshots = [...w.rankingSnapshots, snapshot]
  return snapshot
}
