/**
 * Regressões do motor de chaves apontadas na revisão adversarial: suíço travando com rodada só de folga,
 * plano de estágios aprovando suíços inviáveis, folga classificando sem jogar, pareamento suíço caindo em
 * melhor × pior global, correção bloqueada por bye, colocações com W.O. duplo, classificação da chave de
 * eliminação e cruzamento de grupos com número ímpar de grupos.
 */
import { describe, expect, it } from 'vitest'
import { createTournamentDraft, validateTournamentDraft } from '../draft'
import { defaultStageConfig } from '../constants'
import { stageMatches, tournamentMatches, tournamentStages } from '../db'
import { finalizeMatch } from '../engine/matches'
import { advanceTournament, finishTournament } from '../engine/stages'
import {
  addTournament,
  ctxAt,
  fixtureDb,
  higherElo,
  lowerId,
  mustGenerate,
  playableMatches,
  playStage,
  scoreFor,
  type Picker,
} from '../testing/fixtures'
import type { Database, ID, Match, StageConfig, StageFormat } from '../types'
import { computePlacements } from './placements'
import { crossGroupSeeding, seedOrder } from './seeding'
import { computeStandings } from './standings'
import { pickSwissBye, recordDistance, swissRecords, type SwissRecord } from './swiss'
import { simulateSwiss, swissValidTeamCounts, validateStagePlan, validateStagePlanRange } from './validate'

const st = (format: StageFormat, overrides: Partial<StageConfig> = {}) => ({
  name: 'Estágio',
  format,
  config: defaultStageConfig(format, overrides),
})

/** Moeda determinística (LCG) para simular resultados variados. */
function coin(seed: number): Picker {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 < 0.5 ? 'A' : 'B'
  }
}

const doubleWo = (db: Database, m: Match, ctx = ctxAt()) =>
  finalizeMatch(db, m.id, { scoreA: 0, scoreB: 0, winnerId: null, source: 'walkover', decidedBy: 'u_admin' }, ctx)

describe('suíço: progressão com folgas', () => {
  it('rodada só com folga não trava o estágio (8 times, 5 vitórias / 1 derrota)', () => {
    const { db, teamIds } = fixtureDb(8)
    const { tournament, stages } = addTournament(db, teamIds, [
      { format: 'swiss', config: { advancePerGroup: 2, swissWins: 5, swissLosses: 1 } },
      { format: 'single_elim' },
    ])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    playStage(db, stages[0]!.id, ctx)
    const swiss = db.stages[stages[0]!.id]!
    expect(swiss.status).toBe('finished')
    // o único invicto avançou por folgas até as 5 vitórias
    const recs = swissRecords(swiss, stageMatches(db, swiss.id))
    expect(recs.get('t_01')).toMatchObject({ wins: 5, losses: 0 })
    // rede de segurança: o estágio entrega o número planejado de classificados
    expect(swiss.advancedIds).toHaveLength(2)
    expect(swiss.advancedIds[0]).toBe('t_01')
    expect(advanceTournament(db, tournament.id, ctx).ok).toBe(true)
  })

  it('W.O. duplo no suíço gera número ímpar de vivos e mesmo assim o estágio termina e coloca todos', () => {
    const { db, teamIds } = fixtureDb(16)
    const { tournament, stages } = addTournament(db, teamIds, [
      { format: 'swiss', config: { advancePerGroup: 8 } },
      { format: 'single_elim' },
    ])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const first = playableMatches(db, stages[0]!.id)[0]!
    expect(doubleWo(db, first, ctx).ok).toBe(true)
    playStage(db, stages[0]!.id, ctx, coin(11))
    const swiss = db.stages[stages[0]!.id]!
    expect(swiss.status).toBe('finished')
    expect(swiss.advancedIds).toHaveLength(8)
    expect(new Set(swiss.advancedIds).size).toBe(8)
    expect(advanceTournament(db, tournament.id, ctx).ok).toBe(true)
    playStage(db, stages[1]!.id, ctx, higherElo)
    expect(advanceTournament(db, tournament.id, ctx).ok).toBe(true)
    const placements = db.tournaments[tournament.id]!.placements!
    expect(placements).toHaveLength(16)
    expect(new Set(placements.map((p) => p.teamId)).size).toBe(16)
    // a tabela do estágio encerrado segue a lista oficial de classificados
    const rows = computeStandings(swiss, stageMatches(db, swiss.id))
    expect(rows.filter((r) => r.status === 'advanced').map((r) => r.teamId).sort()).toEqual([...swiss.advancedIds].sort())
  })

  it('a folga não classifica ninguém sem jogar quando há alternativa', () => {
    const rec = (teamId: string, wins: number, losses: number, byes = 0, seed = 0): SwissRecord => ({
      teamId,
      seed,
      wins,
      losses,
      byes,
      opponents: [],
      scoreFor: 0,
      scoreAgainst: 0,
      buchholz: 0,
    })
    const targets = { wins: 3, losses: 3 }
    // o pior colocado já teve folga; o outro está em match point → recebe a 2ª folga quem não se classifica
    expect(pickSwissBye([rec('a', 2, 1, 0, 0), rec('b', 1, 2, 1, 1), rec('c', 2, 2, 0, 2)], targets).teamId).toBe('b')
    // sem folgas anteriores: o pior colocado
    expect(pickSwissBye([rec('a', 2, 1), rec('b', 1, 2, 0, 1), rec('c', 1, 1, 0, 2)], targets).teamId).toBe('b')
    // todos em match point: não há alternativa
    expect(pickSwissBye([rec('a', 2, 2, 0, 0), rec('b', 2, 2, 0, 1), rec('c', 2, 2, 0, 2)], targets).teamId).toBe('c')
  })
})

/** Menor custo (soma das distâncias de recorde) entre todos os pareamentos sem revanche. */
function optimalCost(list: readonly SwissRecord[]): number {
  if (list.length === 0) return 0
  const [first, ...rest] = list as [SwissRecord, ...SwissRecord[]]
  let best = Number.POSITIVE_INFINITY
  rest.forEach((other, j) => {
    if (first.opponents.includes(other.teamId)) return
    const sub = optimalCost(rest.filter((_, k) => k !== j))
    best = Math.min(best, recordDistance(first, other) + sub)
  })
  return best
}

describe('suíço: qualidade do pareamento', () => {
  it('10 times 3-3: a rodada 4 não cai em 2-1 × 1-2 em todos os jogos (caso da revisão)', () => {
    const { db, teamIds } = fixtureDb(10)
    const { stages } = addTournament(db, teamIds, [{ format: 'swiss', config: { advancePerGroup: 5 } }, { format: 'single_elim' }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    playStage(db, stages[0]!.id, ctx, coin(6 * 977 + 10))
    const stage = db.stages[stages[0]!.id]!
    const ms = stageMatches(db, stage.id)
    const recs = swissRecords(stage, ms, 4)
    const round4 = ms.filter((m) => m.round === 4 && m.teamAId && m.teamBId)
    const cross = round4.filter((m) => recordDistance(recs.get(m.teamAId!)!, recs.get(m.teamBId!)!) > 0)
    expect(cross.length).toBeLessThanOrEqual(2)
    // jogos cruzados mostram os dois recordes no rótulo
    for (const m of cross) expect(m.label).toMatch(/^Rodada 4 · \d-\d x \d-\d$/)
  })

  it.each([
    [10, 25],
    [12, 25],
    [14, 6],
  ])('%i times 3-3: cada rodada tem o custo mínimo de pareamento e nenhuma revanche evitável', (n, runs) => {
    for (let seed = 1; seed <= runs; seed++) {
      const { db, teamIds } = fixtureDb(n)
      const { stages } = addTournament(db, teamIds, [{ format: 'swiss', config: { advancePerGroup: n / 2 } }, { format: 'single_elim' }])
      const ctx = ctxAt()
      mustGenerate(db, stages[0]!.id, ctx)
      playStage(db, stages[0]!.id, ctx, coin(seed * 7919 + n))
      const stage = db.stages[stages[0]!.id]!
      const ms = stageMatches(db, stage.id)
      const maxRound = Math.max(...ms.map((m) => m.round))
      for (let round = 2; round <= maxRound; round++) {
        const recs = swissRecords(stage, ms, round)
        const pairs = ms.filter((m) => m.round === round && m.teamAId && m.teamBId)
        const players = pairs.flatMap((m) => [recs.get(m.teamAId!)!, recs.get(m.teamBId!)!])
        const actual = pairs.reduce((sum, m) => sum + recordDistance(recs.get(m.teamAId!)!, recs.get(m.teamBId!)!), 0)
        const best = optimalCost(players)
        if (Number.isFinite(best)) {
          expect(pairs.some((m) => recs.get(m.teamAId!)!.opponents.includes(m.teamBId!))).toBe(false)
          expect(actual).toBe(best)
        }
      }
    }
  })
})

describe('validateStagePlan: suíço exato', () => {
  it('simula contagens inteiras: só tamanhos sem folga e com classificados fixos passam', () => {
    expect(simulateSwiss(16, 3, 3)).toMatchObject({ exact: true, qualifiers: [8] })
    expect(simulateSwiss(8, 2, 2)).toMatchObject({ exact: true, qualifiers: [4] })
    expect(simulateSwiss(12, 3, 3).exact).toBe(false)
    expect(simulateSwiss(8, 5, 1).needsBye).toBe(true)
    expect(swissValidTeamCounts(3, 3, 64)).toEqual([8, 16, 24, 32, 40, 48, 56, 64])
  })

  it('erro (não aviso) para suíço inviável ou com "classificados" diferente do exato', () => {
    // 12 times 3-3: folga na rodada decisiva
    const twelve = validateStagePlan([st('swiss', { advancePerGroup: 6 }), st('single_elim')], 12)
    expect(twelve.ok).toBe(false)
    expect(twelve.errors[0]?.message).toContain('use 8 ou 16 times')
    // 16 times 3-3 com 12 classificados → GSL de 3 grupos: classificam 8
    const toGsl = validateStagePlan([st('swiss', { advancePerGroup: 12 }), st('gsl', { groups: 3 }), st('single_elim')], 16)
    expect(toGsl.ok).toBe(false)
    expect(toGsl.errors.some((e) => e.message.includes('Ajuste "classificados" para 8'))).toBe(true)
    // 24 times 4V/3D: número de classificados não é fixo
    const v24 = validateStagePlan([st('swiss', { advancePerGroup: 8, swissWins: 4, swissLosses: 3 }), st('single_elim')], 24)
    expect(v24.ok).toBe(false)
    // 8 times 5V/1D: folga
    expect(validateStagePlan([st('swiss', { advancePerGroup: 1, swissWins: 5, swissLosses: 1 }), st('single_elim')], 8).ok).toBe(false)
    // o fluxo usa a conta exata
    expect(validateStagePlan([st('swiss', { advancePerGroup: 8 }), st('single_elim')], 16).advanceFlow).toEqual([8, 0])
  })

  it('valida toda a faixa de inscritos (mínimo..máximo)', () => {
    const plan = [st('gsl', { groups: 4, advancePerGroup: 2 }), st('single_elim')]
    expect(validateStagePlan(plan, 16).ok).toBe(true)
    const range = validateStagePlanRange(plan, 8, 16)
    expect(range.ok).toBe(false)
    expect(range.errors.at(-1)?.message).toContain('8 a 15 times')
    expect(validateStagePlanRange(plan, 16, 16).ok).toBe(true)
    // eliminação aceita qualquer quantidade
    expect(validateStagePlanRange([st('single_elim')], 2, 64).ok).toBe(true)
    // rascunho padrão do construtor pode ser publicado
    const draft = createTournamentDraft({ now: new Date('2026-03-01T12:00:00Z'), seasonId: 's_1' })
    draft.name = 'Copa de Teste'
    expect(validateTournamentDraft(draft, { publishing: true }).ok).toBe(true)
    expect(validateTournamentDraft({ ...draft, minTeams: 12 }, { publishing: true }).ok).toBe(false)
  })
})

describe('correção de resultado com byes automáticos', () => {
  it('dupla eliminação de 6: corrige a chave superior mesmo com bye na inferior', () => {
    const { db, teamIds } = fixtureDb(6)
    const { stages } = addTournament(db, teamIds, [{ format: 'double_elim', config: { bestOf: 1, finalBestOf: 1 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const u1 = stageMatches(db, stages[0]!.id).find((m) => m.id.endsWith('_u1_1'))!
    expect(finalizeMatch(db, u1.id, { scoreA: 13, scoreB: 4, source: 'agreement' }, ctx).ok).toBe(true)
    const lower = db.matches[u1.loserNextMatchId!]!
    expect(lower.result?.source).toBe('bye')
    const loserBefore = lower.result?.winnerId
    const fix = finalizeMatch(db, u1.id, { scoreA: 4, scoreB: 13, source: 'admin', decidedBy: 'u_admin' }, ctx)
    expect(fix).toEqual({ ok: true, value: undefined })
    const fixed = db.matches[u1.id]!
    const newLoser = fixed.teamAId
    // o bye foi recriado com o novo perdedor e o antigo saiu das partidas seguintes
    const lowerAfter = db.matches[u1.loserNextMatchId!]!
    expect(lowerAfter.result).toMatchObject({ source: 'bye', winnerId: newLoser })
    expect(lowerAfter.events.filter((e) => e.type === 'finished')).toHaveLength(1)
    const stageIds = stageMatches(db, stages[0]!.id).flatMap((m) => (m.side === 'lower' ? [m.teamAId, m.teamBId] : []))
    expect(stageIds).not.toContain(loserBefore)
    const upperNext = db.matches[fixed.nextMatchId!]!
    expect([upperNext.teamAId, upperNext.teamBId]).toContain(fixed.teamBId)
    // a chave continua jogável até o fim
    playStage(db, stages[0]!.id, ctx, lowerId)
    expect(db.stages[stages[0]!.id]!.status).toBe('finished')
  })

  it('eliminação simples de 3 com disputa de 3º: corrige a semifinal', () => {
    const { db, teamIds } = fixtureDb(3)
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1, thirdPlaceMatch: true } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const semi = playableMatches(db, stages[0]!.id)[0]!
    expect(finalizeMatch(db, semi.id, { scoreA: 13, scoreB: 7, source: 'agreement' }, ctx).ok).toBe(true)
    const third = stageMatches(db, stages[0]!.id).find((m) => m.side === 'third_place')!
    expect(third.result?.winnerId).toBe(semi.teamBId)
    expect(finalizeMatch(db, semi.id, { scoreA: 7, scoreB: 13, source: 'admin', decidedBy: 'u_admin' }, ctx).ok).toBe(true)
    expect(db.matches[third.id]!.result).toMatchObject({ source: 'bye', winnerId: semi.teamAId })
    const final = db.matches[semi.nextMatchId!]!
    expect([final.teamAId, final.teamBId]).toContain(semi.teamBId)
    expect([final.teamAId, final.teamBId]).not.toContain(semi.teamAId)
  })

  it('não aceita resultado em campeonato cancelado ou arquivado', () => {
    const { db, teamIds } = fixtureDb(4)
    const { tournament, stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { bestOf: 1, finalBestOf: 1 } }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    const m = playableMatches(db, stages[0]!.id)[0]!
    db.tournaments[tournament.id] = { ...db.tournaments[tournament.id]!, status: 'cancelled' }
    db.matches[m.id] = { ...db.matches[m.id]!, status: 'cancelled' }
    expect(finalizeMatch(db, m.id, { scoreA: 13, scoreB: 2, source: 'admin', decidedBy: 'u_admin' }, ctx).ok).toBe(false)
    db.tournaments[tournament.id] = { ...db.tournaments[tournament.id]!, status: 'ongoing', deletedAt: ctx.now.toISOString() }
    expect(finalizeMatch(db, m.id, { scoreA: 13, scoreB: 2, source: 'admin', decidedBy: 'u_admin' }, ctx).ok).toBe(false)
    expect(db.teams[m.teamAId!]!.elo).toBe(1400 - (Number(m.teamAId!.slice(2)) - 1) * 10)
  })
})

describe('colocações com W.O. duplo', () => {
  it('eliminação simples com disputa de 3º e W.O. duplo na semifinal', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages, tournament } = addTournament(db, teamIds, [
      { format: 'single_elim', config: { thirdPlaceMatch: true, bestOf: 1, finalBestOf: 1 } },
    ])
    const ctx = ctxAt()
    const sid = stages[0]!.id
    mustGenerate(db, sid, ctx)
    for (let guard = 0; guard < 50; guard++) {
      const m = playableMatches(db, sid)[0]
      if (!m) break
      if (m.label === 'Semifinal' && m.teamAId === 't_02') doubleWo(db, m, ctx)
      else finalizeMatch(db, m.id, { ...scoreFor(1, higherElo(m, db)), source: 'agreement' }, ctx)
    }
    expect(finishTournament(db, tournament.id, ctx).ok).toBe(true)
    const pl = new Map(db.tournaments[tournament.id]!.placements!.map((p) => [p.teamId, p]))
    expect(pl.size).toBe(8)
    expect(pl.get('t_01')).toMatchObject({ placement: 1, points: 1000 })
    expect(pl.get('t_04')).toMatchObject({ placement: 3, points: 450 })
    expect(pl.get('t_02')).toMatchObject({ placement: 4, points: 450 })
    expect(pl.get('t_03')).toMatchObject({ placement: 4, points: 450 })
    for (const id of ['t_05', 't_06', 't_07', 't_08']) expect(pl.get(id)).toMatchObject({ placement: 5, points: 250 })
    expect([...pl.values()].some((p) => p.placement === 2)).toBe(false)
  })

  it('GSL: eliminados por W.O. duplo na abertura recebem colocação', () => {
    const { db, teamIds } = fixtureDb(8)
    const { stages, tournament } = addTournament(db, teamIds, [
      { format: 'gsl', config: { groups: 2, advancePerGroup: 2 } },
      { format: 'single_elim' },
    ])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    doubleWo(db, stageMatches(db, stages[0]!.id)[0]!, ctx)
    playStage(db, stages[0]!.id, ctx, higherElo)
    expect(advanceTournament(db, tournament.id, ctx).ok).toBe(true)
    playStage(db, stages[1]!.id, ctx, higherElo)
    expect(advanceTournament(db, tournament.id, ctx).ok).toBe(true)
    const placements = db.tournaments[tournament.id]!.placements!
    expect(placements).toHaveLength(8)
    const ids = placements.map((p) => p.teamId)
    expect(ids).toContain('t_01')
    expect(ids).toContain('t_08')
    const recomputed = computePlacements(
      db.tournaments[tournament.id]!,
      tournamentStages(db, tournament.id),
      tournamentMatches(db, tournament.id),
    )
    expect(recomputed.map((p) => p.teamId).sort()).toEqual([...teamIds].sort())
  })
})

describe('computeStandings em eliminação', () => {
  it('dupla eliminação sem reset: campeão vindo da inferior é o único "advanced"; vice eliminado', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { db, teamIds } = fixtureDb(7)
      const { stages, tournament } = addTournament(db, teamIds, [{ format: 'double_elim', config: { grandFinalReset: false } }])
      const ctx = ctxAt()
      mustGenerate(db, stages[0]!.id, ctx)
      playStage(db, stages[0]!.id, ctx, coin(seed * 101 + 7))
      const s = db.stages[stages[0]!.id]!
      const ms = stageMatches(db, s.id)
      const champ = computePlacements(tournament, [s], ms).find((p) => p.placement === 1)!.teamId
      const rows = computeStandings(s, ms)
      expect(rows.filter((r) => r.status === 'advanced').map((r) => r.teamId)).toEqual([champ])
      expect(rows.filter((r) => r.status === 'alive')).toHaveLength(0)
    }
  })

  it('dupla eliminação com reset pendente: ninguém é campeão ainda', () => {
    const { db, teamIds } = fixtureDb(4)
    const { stages } = addTournament(db, teamIds, [{ format: 'double_elim', config: { grandFinalReset: true, bestOf: 1, finalBestOf: 1 } }])
    const ctx = ctxAt()
    const sid = stages[0]!.id
    mustGenerate(db, sid, ctx)
    for (let guard = 0; guard < 50; guard++) {
      const m = playableMatches(db, sid)[0]
      if (!m || (m.side === 'grand_final' && m.round === 2)) break
      finalizeMatch(db, m.id, { ...scoreFor(1, m.side === 'grand_final' ? 'B' : lowerId(m, db)), source: 'agreement' }, ctx)
    }
    const ms = stageMatches(db, sid)
    expect(ms.find((m) => m.side === 'grand_final' && m.round === 2)!.status).toBe('scheduled')
    const rows = computeStandings(db.stages[sid]!, ms)
    expect(rows.filter((r) => r.status === 'advanced')).toHaveLength(0)
    expect(rows.filter((r) => r.status === 'alive')).toHaveLength(2)
  })

  it('eliminação intermediária: classificados ficam "advanced" quando o estágio acaba', () => {
    const { db, teamIds } = fixtureDb(16)
    const { stages } = addTournament(db, teamIds, [{ format: 'single_elim', config: { advancePerGroup: 4, bestOf: 1 } }, { format: 'single_elim' }])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    playStage(db, stages[0]!.id, ctx, higherElo)
    const s = db.stages[stages[0]!.id]!
    const rows = computeStandings(s, stageMatches(db, s.id))
    expect(rows.filter((r) => r.status === 'advanced').map((r) => r.teamId).sort()).toEqual([...s.advancedIds].sort())
    expect(rows.filter((r) => r.status === 'alive')).toHaveLength(0)
  })
})

describe('crossGroupSeeding com número ímpar de grupos', () => {
  /** Rodada em que dois seeds podem se enfrentar na chave padrão (maior = mais tarde). */
  const meetRound = (seeds: readonly ID[], a: ID, b: ID) => {
    const order = seedOrder(seeds.length)
    const pos = (id: ID) => order.indexOf(seeds.indexOf(id) + 1)
    return Math.floor(Math.log2(pos(a) ^ pos(b))) + 1
  }

  it.each([3, 5, 7])('%i grupos × 2: times do mesmo grupo só se reencontram na final', (groups) => {
    const ranked = Array.from({ length: groups }, (_, g) => [`${g}-1`, `${g}-2`])
    const seeds = crossGroupSeeding(ranked, 2)
    expect(seeds.slice(0, groups)).toEqual(ranked.map((r) => r[0]))
    expect(new Set(seeds).size).toBe(groups * 2)
    const final = Math.log2(seedOrder(seeds.length).length)
    for (const [first, second] of ranked) expect(meetRound(seeds, first!, second!)).toBe(final)
  })

  it('3 grupos: [1ºA, 1ºB, 1ºC, 2ºC, 2ºB, 2ºA]', () => {
    const seeds = crossGroupSeeding([['A1', 'A2'], ['B1', 'B2'], ['C1', 'C2']], 2)
    expect(seeds).toEqual(['A1', 'B1', 'C1', 'C2', 'B2', 'A2'])
  })
})
