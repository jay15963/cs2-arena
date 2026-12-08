/**
 * Dados fictícios para o kitchen sink dos componentes de chave: times inventados, um estágio de cada formato
 * em momentos diferentes (encerrado, ao vivo, check-in, placar aguardando confirmação, disputa, W.O., byes e
 * reset da grande final) e um campeonato para o StageStepper. As partidas saem dos geradores do motor de chaves
 * (`@/domain/bracket`), com resultados aplicados e propagados. Datas relativas a `now`.
 */
import type { BestOf, ID, Match, ScoreReport, Stage, StageConfig, StageFormat, Team, Tournament } from '@/domain/types'
import {
  buildGroups,
  generateDoubleElim,
  generateGsl,
  generateRoundRobin,
  generateSingleElim,
  generateSwissRound,
  propagate,
  toIndex,
  type MatchIndex,
} from '@/domain/bracket'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const iso = (ms: number) => new Date(ms).toISOString()

/** [id, nome, tag, cor, elo] — todos inventados. */
const TEAM_SEED: [ID, string, string, string, number][] = [
  ['t_fenix', 'Fenix Gaming', 'FNX', '#E8590C', 1412],
  ['t_kraven', 'Kraven Esports', 'KRV', '#5F3DC4', 1388],
  ['t_guara', 'Lobo Guará', 'GUA', '#C2410C', 1361],
  ['t_mare', 'Maré Alta', 'MARE', '#0B7285', 1340],
  ['t_tormenta', 'Tormenta', 'TRM', '#364FC7', 1322],
  ['t_vertice', 'Vértice', 'VTX', '#2B8A3E', 1305],
  ['t_capivara', 'Capivara Club', 'CAPY', '#A87B4F', 1290],
  ['t_sertao', 'Sertão Five', 'STF', '#E67700', 1276],
  ['t_nebula', 'Nébula', 'NBL', '#862E9C', 1259],
  ['t_cobalto', 'Cobalto', 'CBT', '#1864AB', 1241],
  ['t_ipe', 'Ipê Roxo', 'IPE', '#9C36B5', 1228],
  ['t_jaguatirica', 'Jaguatirica', 'JAG', '#F59F00', 1210],
  ['t_zenite', 'Zênite', 'ZEN', '#D6336C', 1196],
  ['t_aurora', 'Aurora Boreal', 'AUR', '#12B886', 1183],
  ['t_ferro', 'Ferro Velho', 'FRV', '#868E96', 1170],
  ['t_mandacaru', 'Mandacaru', 'MDC', '#5C940D', 1152],
]

export interface BracketDemoStages {
  singleElim: Stage
  singleElimByes: Stage
  doubleElim: Stage
  roundRobin: Stage
  swiss: Stage
  gsl: Stage
}

export type BracketDemoKey = keyof BracketDemoStages

export interface BracketDemo {
  now: number
  teams: Record<ID, Team>
  /** "Seu time" no kitchen sink. */
  myTeamId: ID
  stages: BracketDemoStages
  matches: Record<BracketDemoKey, Match[]>
  /** Todas as partidas de todos os estágios. */
  allMatches: Match[]
  /** Campeonato com 3 estágios (grupos encerrado → suíço em andamento → playoffs) para o StageStepper. */
  tournament: Tournament
  tournamentStages: Stage[]
}

function makeTeams(now: number): Record<ID, Team> {
  const teams: Record<ID, Team> = {}
  for (const [id, name, tag, color, elo] of TEAM_SEED) {
    teams[id] = {
      id,
      name,
      tag,
      logoUrl: null,
      color,
      captainId: `u_${id.slice(2)}_cap`,
      members: [],
      createdAt: iso(now - 200 * DAY),
      elo,
    }
  }
  return teams
}

function makeStage(
  id: ID,
  name: string,
  format: StageFormat,
  config: Partial<StageConfig> & { bestOf: BestOf },
  extra: Pick<Stage, 'order' | 'status' | 'participantIds'> & { startsAt: number },
): Stage {
  return {
    id,
    tournamentId: 'tr_demo',
    name,
    order: extra.order,
    format,
    config: { groups: 1, advancePerGroup: 0, roundIntervalMinutes: 120, ...config },
    seeding: 'elo',
    status: extra.status,
    groups: [],
    participantIds: extra.participantIds,
    advancedIds: [],
    startsAt: iso(extra.startsAt),
  }
}

interface Pick3 {
  round: number
  position?: number
  side?: Match['side']
  groupId?: ID
}

/** Roteiro de resultados sobre o índice de partidas (aplica e propaga como o motor). */
function script(list: Match[], now: number) {
  const index: MatchIndex = toIndex(list)
  const order = list.map((m) => m.id)

  const find = (sel: Pick3): Match => {
    const m = order
      .map((id) => index[id] as Match)
      .find(
        (x) =>
          x.round === sel.round &&
          x.position === (sel.position ?? 0) &&
          (sel.side === undefined || x.side === sel.side) &&
          (sel.groupId === undefined || x.groupId === sel.groupId),
      )
    if (!m) throw new Error(`demo: partida não encontrada (${JSON.stringify(sel)})`)
    return m
  }
  const set = (m: Match) => {
    index[m.id] = m
  }

  return {
    find,
    /** Resultado confirmado pelos dois capitães. */
    win(sel: Pick3, scoreA: number, scoreB: number, atMs: number) {
      const m = find(sel)
      if (!m.teamAId || !m.teamBId) return
      const winnerId = scoreA > scoreB ? m.teamAId : m.teamBId
      set({
        ...m,
        scheduledAt: iso(atMs - 50 * MIN),
        status: 'finished',
        checkIn: { A: iso(atMs - 70 * MIN), B: iso(atMs - 65 * MIN) },
        result: { scoreA, scoreB, winnerId, source: 'agreement', decidedAt: iso(atMs) },
      })
      propagate(index, m.id)
    },
    /** Vitória por W.O. (adversário sem check-in). */
    walkover(sel: Pick3, winner: 'A' | 'B', atMs: number) {
      const m = find(sel)
      if (!m.teamAId || !m.teamBId) return
      const winnerId = winner === 'A' ? m.teamAId : m.teamBId
      set({
        ...m,
        scheduledAt: iso(atMs),
        status: 'walkover',
        checkIn: winner === 'A' ? { A: iso(atMs - 20 * MIN), B: null } : { A: null, B: iso(atMs - 20 * MIN) },
        result: { scoreA: winner === 'A' ? 1 : 0, scoreB: winner === 'B' ? 1 : 0, winnerId, source: 'walkover', decidedAt: iso(atMs) },
      })
      propagate(index, m.id)
    },
    /** Pronta e com horário já passado = "Ao vivo". */
    live(sel: Pick3, startedMinAgo = 25) {
      const m = find(sel)
      set({
        ...m,
        status: 'ready',
        scheduledAt: iso(now - startedMinAgo * MIN),
        checkIn: { A: iso(now - (startedMinAgo + 20) * MIN), B: iso(now - (startedMinAgo + 15) * MIN) },
      })
    },
    checkin(sel: Pick3, inMin = 20) {
      const m = find(sel)
      set({ ...m, status: 'checkin', scheduledAt: iso(now + inMin * MIN), checkIn: { A: iso(now - 5 * MIN), B: null } })
    },
    awaiting(sel: Pick3, scoreA: number, scoreB: number) {
      const m = find(sel)
      if (!m.teamAId) return
      const report: ScoreReport = {
        teamId: m.teamAId,
        reportedBy: `u_${m.teamAId.slice(2)}_cap`,
        scoreA,
        scoreB,
        matchUrl: 'https://gamersclub.com.br/partida/demo',
        at: iso(now - 12 * MIN),
      }
      set({ ...m, status: 'awaiting_confirmation', scheduledAt: iso(now - 80 * MIN), reports: { A: report } })
    },
    disputed(sel: Pick3) {
      const m = find(sel)
      if (!m.teamAId || !m.teamBId) return
      const base = { matchUrl: 'https://gamersclub.com.br/partida/demo', at: iso(now - 30 * MIN) }
      set({
        ...m,
        status: 'disputed',
        scheduledAt: iso(now - 2 * HOUR),
        reports: {
          A: { ...base, teamId: m.teamAId, reportedBy: `u_${m.teamAId.slice(2)}_cap`, scoreA: 13, scoreB: 10 },
          B: { ...base, teamId: m.teamBId, reportedBy: `u_${m.teamBId.slice(2)}_cap`, scoreA: 10, scoreB: 13 },
        },
        disputeId: `dp_${m.id}`,
      })
    },
    /** Reagenda as partidas ainda abertas que casam com o filtro. */
    reschedule(filter: (m: Match) => boolean, atMs: number) {
      for (const id of order) {
        const m = index[id] as Match
        if (filter(m) && (m.status === 'pending' || m.status === 'scheduled')) set({ ...m, scheduledAt: iso(atMs) })
      }
    },
    list(): Match[] {
      return order.map((id) => index[id] as Match)
    },
  }
}

/** Monta o conjunto de demonstração. Determinístico, exceto pelas datas (relativas a `now`). */
export function createBracketDemo(now: number = Date.now()): BracketDemo {
  const teams = makeTeams(now)
  const ids = TEAM_SEED.map(([id]) => id)
  const top8 = ids.slice(0, 8)
  const myTeamId: ID = 't_fenix'

  /* ───── eliminação simples, 8 times, MD3 com final MD5 e disputa de 3º ───── */
  const seStage = makeStage(
    'st_demo_se',
    'Playoffs',
    'single_elim',
    { bestOf: 3, finalBestOf: 5, thirdPlaceMatch: true },
    { order: 2, status: 'ongoing', participantIds: top8, startsAt: now - DAY },
  )
  const se = script(generateSingleElim(seStage, top8), now)
  se.win({ round: 1, position: 0 }, 2, 0, now - DAY + HOUR)
  se.win({ round: 1, position: 1 }, 1, 2, now - DAY + 2 * HOUR)
  se.walkover({ round: 1, position: 2 }, 'A', now - DAY + HOUR)
  se.win({ round: 1, position: 3 }, 2, 1, now - DAY + 3 * HOUR)
  se.live({ round: 2, position: 0 }, 35)
  se.awaiting({ round: 2, position: 1 }, 2, 0)
  se.reschedule((m) => m.round === 3, now + DAY + 4 * HOUR)

  /* ───── eliminação simples com byes (6 times) ───── */
  const byeTeams = ids.slice(8, 14)
  const byeStage = makeStage(
    'st_demo_se_bye',
    'Repescagem',
    'single_elim',
    { bestOf: 1 },
    { order: 0, status: 'ongoing', participantIds: byeTeams, startsAt: now - 3 * HOUR },
  )
  const sb = script(generateSingleElim(byeStage, byeTeams), now)
  sb.win({ round: 1, position: 1 }, 13, 8, now - 2 * HOUR)
  sb.checkin({ round: 1, position: 2 }, 18)
  sb.reschedule((m) => m.round === 2, now + 3 * HOUR)
  sb.reschedule((m) => m.round === 3, now + 6 * HOUR)

  /* ───── dupla eliminação, 8 times, com reset da grande final ───── */
  const deTeams = ids.slice(4, 12)
  const deStage = makeStage(
    'st_demo_de',
    'Chave dupla',
    'double_elim',
    { bestOf: 3, finalBestOf: 5, grandFinalReset: true },
    { order: 0, status: 'ongoing', participantIds: deTeams, startsAt: now - 3 * DAY },
  )
  const de = script(generateDoubleElim(deStage, deTeams), now)
  const d0 = now - 3 * DAY
  de.win({ side: 'upper', round: 1, position: 0 }, 2, 0, d0 + HOUR)
  de.win({ side: 'upper', round: 1, position: 1 }, 2, 1, d0 + HOUR)
  de.win({ side: 'upper', round: 1, position: 2 }, 0, 2, d0 + 2 * HOUR)
  de.win({ side: 'upper', round: 1, position: 3 }, 2, 1, d0 + 2 * HOUR)
  de.win({ side: 'lower', round: 1, position: 0 }, 2, 1, d0 + 4 * HOUR)
  de.win({ side: 'lower', round: 1, position: 1 }, 1, 2, d0 + 4 * HOUR)
  de.win({ side: 'upper', round: 2, position: 0 }, 2, 1, d0 + DAY)
  de.win({ side: 'upper', round: 2, position: 1 }, 1, 2, d0 + DAY)
  de.win({ side: 'lower', round: 2, position: 0 }, 2, 0, d0 + DAY + 3 * HOUR)
  de.win({ side: 'lower', round: 2, position: 1 }, 2, 1, d0 + DAY + 3 * HOUR)
  de.win({ side: 'lower', round: 3, position: 0 }, 2, 1, d0 + DAY + 6 * HOUR)
  de.win({ side: 'upper', round: 3, position: 0 }, 2, 0, d0 + 2 * DAY)
  de.win({ side: 'lower', round: 4, position: 0 }, 2, 1, d0 + 2 * DAY + 3 * HOUR)
  // a chave inferior vence a grande final → o reset passa a existir
  de.win({ side: 'grand_final', round: 1, position: 0 }, 2, 3, now - 3 * HOUR)
  de.live({ side: 'grand_final', round: 2, position: 0 }, 40)

  /* ───── grupos (round robin), 2 grupos de 4, 2 avançam por grupo ───── */
  const rrTeams = ids.slice(0, 8)
  const rrStageBase = makeStage(
    'st_demo_rr',
    'Fase de grupos',
    'round_robin',
    { bestOf: 1, groups: 2, advancePerGroup: 2 },
    { order: 0, status: 'ongoing', participantIds: rrTeams, startsAt: now - 2 * DAY },
  )
  const rrStage: Stage = { ...rrStageBase, groups: buildGroups(rrStageBase, rrTeams, 2) }
  const rr = script(generateRoundRobin(rrStage, rrStage.groups), now)
  const [gA, gB] = rrStage.groups
  const r0 = now - 2 * DAY
  if (gA && gB) {
    rr.win({ groupId: gA.id, round: 1, position: 0 }, 13, 7, r0 + HOUR)
    rr.win({ groupId: gA.id, round: 1, position: 1 }, 11, 13, r0 + HOUR)
    rr.win({ groupId: gA.id, round: 2, position: 0 }, 13, 10, r0 + DAY)
    rr.walkover({ groupId: gA.id, round: 2, position: 1 }, 'B', r0 + DAY)
    rr.live({ groupId: gA.id, round: 3, position: 0 }, 15)
    rr.checkin({ groupId: gA.id, round: 3, position: 1 }, 25)
    rr.win({ groupId: gB.id, round: 1, position: 0 }, 13, 4, r0 + 2 * HOUR)
    rr.win({ groupId: gB.id, round: 1, position: 1 }, 16, 14, r0 + 2 * HOUR)
    rr.win({ groupId: gB.id, round: 2, position: 0 }, 9, 13, r0 + DAY + HOUR)
    rr.win({ groupId: gB.id, round: 2, position: 1 }, 13, 11, r0 + DAY + HOUR)
    rr.disputed({ groupId: gB.id, round: 3, position: 0 })
    rr.reschedule((m) => m.round === 3, now + 2 * HOUR)
  }

  /* ───── suíço, 16 times, 3 vitórias / 3 derrotas, na 3ª rodada ───── */
  const swStage = makeStage(
    'st_demo_sw',
    'Fase suíça',
    'swiss',
    { bestOf: 1, advancePerGroup: 8, swissWins: 3, swissLosses: 3 },
    { order: 1, status: 'ongoing', participantIds: ids, startsAt: now - 2 * DAY },
  )
  const s0 = now - 2 * DAY
  let swiss: Match[] = []
  // rodada 1: o melhor seed vence, exceto em duas zebras
  const r1 = script(generateSwissRound(swStage, swiss, 1), now)
  for (let p = 0; p < 8; p++) {
    const upset = p === 3 || p === 6
    r1.win({ round: 1, position: p }, upset ? 9 : 13, upset ? 13 : 6 + (p % 4), s0 + HOUR)
  }
  swiss = r1.list()
  // rodada 2
  const r2 = script(generateSwissRound(swStage, swiss, 2), now)
  for (let p = 0; p < 8; p++) {
    const upset = p === 2 || p === 5
    r2.win({ round: 2, position: p }, upset ? 11 : 13, upset ? 13 : 8 + (p % 3), s0 + DAY)
  }
  swiss = [...swiss, ...r2.list()]
  // rodada 3: metade decidida, uma ao vivo, uma em check-in, o resto agendado
  const r3 = script(generateSwissRound(swStage, swiss, 3), now)
  r3.win({ round: 3, position: 0 }, 13, 11, now - 3 * HOUR)
  r3.win({ round: 3, position: 1 }, 7, 13, now - 3 * HOUR)
  r3.win({ round: 3, position: 2 }, 13, 5, now - 2 * HOUR)
  r3.win({ round: 3, position: 3 }, 13, 9, now - 2 * HOUR)
  r3.live({ round: 3, position: 4 }, 20)
  r3.checkin({ round: 3, position: 5 }, 15)
  r3.reschedule((m) => m.round === 3, now + 90 * MIN)
  swiss = [...swiss, ...r3.list()]

  /* ───── GSL, 2 grupos de 4: A encerrado, B em andamento ───── */
  const gslTeams = ids.slice(8, 16)
  const gslBase = makeStage(
    'st_demo_gsl',
    'Grupos GSL',
    'gsl',
    { bestOf: 3, groups: 2, advancePerGroup: 2 },
    { order: 0, status: 'ongoing', participantIds: gslTeams, startsAt: now - DAY },
  )
  const gslStage: Stage = { ...gslBase, groups: buildGroups(gslBase, gslTeams, 2) }
  const gs = script(generateGsl(gslStage, gslStage.groups), now)
  const [ga, gb] = gslStage.groups
  const g0 = now - DAY
  if (ga && gb) {
    gs.win({ groupId: ga.id, round: 1, position: 0 }, 2, 0, g0 + HOUR)
    gs.win({ groupId: ga.id, round: 1, position: 1 }, 1, 2, g0 + HOUR)
    gs.win({ groupId: ga.id, round: 2, position: 0, side: 'upper' }, 2, 1, g0 + 4 * HOUR)
    gs.win({ groupId: ga.id, round: 2, position: 1, side: 'lower' }, 2, 0, g0 + 4 * HOUR)
    gs.win({ groupId: ga.id, round: 3, position: 0 }, 2, 1, g0 + 7 * HOUR)
    gs.win({ groupId: gb.id, round: 1, position: 0 }, 2, 1, now - 5 * HOUR)
    gs.win({ groupId: gb.id, round: 1, position: 1 }, 0, 2, now - 5 * HOUR)
    gs.live({ groupId: gb.id, round: 2, position: 0, side: 'upper' }, 30)
    gs.checkin({ groupId: gb.id, round: 2, position: 1, side: 'lower' }, 10)
    gs.reschedule((m) => m.groupId === gb.id && m.round === 3, now + 4 * HOUR)
  }

  const matches: Record<BracketDemoKey, Match[]> = {
    singleElim: se.list(),
    singleElimByes: sb.list(),
    doubleElim: de.list(),
    roundRobin: rr.list(),
    swiss,
    gsl: gs.list(),
  }

  /* ───── campeonato para o StageStepper: grupos (encerrado) → suíço (em andamento) → playoffs ───── */
  const tournamentStages: Stage[] = [
    { ...rrStage, id: 'st_demo_t1', name: 'Fase de grupos', order: 0, status: 'finished', startsAt: iso(now - 6 * DAY) },
    { ...swStage, id: 'st_demo_t2', name: 'Fase suíça', order: 1, status: 'ongoing', startsAt: iso(now - 2 * DAY) },
    { ...seStage, id: 'st_demo_t3', name: 'Playoffs', order: 2, status: 'pending', startsAt: iso(now + 3 * DAY) },
  ]
  const tournament: Tournament = {
    id: 'tr_demo',
    slug: 'copa-arena-demo',
    name: 'Copa Arena de Verão',
    tagline: 'Grupos, suíço e playoffs em MD3',
    description: 'Campeonato fictício usado para demonstrar as visualizações de estágio.',
    rules: 'Regras de demonstração.',
    seasonId: 'season_demo',
    status: 'ongoing',
    bannerColors: ['#E8590C', '#5F3DC4'],
    tier: 'amateur',
    region: 'Brasil',
    minTeams: 8,
    maxTeams: 16,
    minRoster: 5,
    maxRoster: 7,
    registrationOpensAt: iso(now - 20 * DAY),
    registrationClosesAt: iso(now - 8 * DAY),
    startsAt: iso(now - 6 * DAY),
    endsAt: iso(now + 4 * DAY),
    checkInOpensMinutes: 30,
    checkInClosesMinutes: 5,
    reportConfirmMinutes: 30,
    placementPoints: [],
    stageIds: tournamentStages.map((s) => s.id),
    createdBy: 'u_admin_demo',
    createdAt: iso(now - 25 * DAY),
    updatedAt: iso(now - DAY),
    championTeamId: null,
  }

  return {
    now,
    teams,
    myTeamId,
    stages: {
      singleElim: seStage,
      singleElimByes: byeStage,
      doubleElim: deStage,
      roundRobin: rrStage,
      swiss: swStage,
      gsl: gslStage,
    },
    matches,
    allMatches: Object.values(matches).flat(),
    tournament,
    tournamentStages,
  }
}
