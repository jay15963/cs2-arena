import { describe, expect, it } from 'vitest'
import { defaultStageConfig } from '../constants'
import { stageMatches, tournamentMatches, tournamentStages } from '../db'
import { advanceTournament } from '../engine/stages'
import { addTournament, ctxAt, fixtureDb, higherElo, mustGenerate, playStage } from '../testing/fixtures'
import { computePlacements, pointsForPlacement } from './placements'
import { expectedSwissQualifiers, stageOutputCount, validateStagePlan } from './validate'

const st = (format: Parameters<typeof defaultStageConfig>[0], overrides = {}, name = 'Estágio') => ({
  name,
  format,
  config: defaultStageConfig(format, overrides),
})

describe('validateStagePlan', () => {
  it('suíço 16 → eliminação 8 é válido', () => {
    const v = validateStagePlan([st('swiss', { advancePerGroup: 8 }), st('single_elim')], 16)
    expect(v.ok).toBe(true)
    expect(v.errors).toHaveLength(0)
    expect(v.teamFlow).toEqual([16, 8])
    expect(v.advanceFlow).toEqual([8, 0])
  })

  it('grupos 4×4 → dupla eliminação 8 é válido', () => {
    const v = validateStagePlan([st('round_robin', { groups: 4, advancePerGroup: 2 }), st('double_elim')], 16)
    expect(v.ok).toBe(true)
    expect(v.teamFlow).toEqual([16, 8])
  })

  it('aponta incompatibilidades com mensagens claras', () => {
    expect(validateStagePlan([st('swiss', { advancePerGroup: 8 }), st('single_elim')], 7).errors[0]?.message).toContain('pelo menos 8 times')
    expect(validateStagePlan([st('gsl', { groups: 4 })], 12).errors[0]?.message).toContain('grupos de 4')
    expect(validateStagePlan([st('double_elim')], 3).errors[0]?.message).toContain('4 a 64')
    expect(validateStagePlan([st('double_elim'), st('single_elim')], 8).ok).toBe(false)
    expect(validateStagePlan([], 8).ok).toBe(false)
    const mismatch = validateStagePlan([st('swiss', { advancePerGroup: 6 }), st('single_elim')], 16)
    expect(mismatch.ok).toBe(false)
    expect(mismatch.errors.some((w) => w.message.includes('Ajuste "classificados" para 8'))).toBe(true)
    expect(validateStagePlan([st('round_robin', { groups: 2, advancePerGroup: 4 }), st('single_elim')], 8).errors[0]?.message).toContain('avançam por grupo')
    expect(validateStagePlan([st('swiss', { advancePerGroup: 8 })], 16).errors[0]?.message).toContain('não define campeão')
  })

  it('avisa sobre byes sem bloquear', () => {
    const v = validateStagePlan([st('single_elim')], 12)
    expect(v.ok).toBe(true)
    expect(v.warnings.some((w) => w.message.includes('bye'))).toBe(true)
  })

  it('contas de fluxo', () => {
    expect(expectedSwissQualifiers(16)).toBe(8)
    expect(expectedSwissQualifiers(8, 2, 2)).toBe(4)
    expect(stageOutputCount('round_robin', defaultStageConfig('round_robin', { groups: 4, advancePerGroup: 2 }), 16)).toBe(8)
  })
})

describe('campeonato completo: suíço → playoffs', () => {
  it('avança, finaliza com colocações, pontos, campeão e snapshot do ranking', () => {
    const { db, teamIds } = fixtureDb(16)
    const { tournament, stages } = addTournament(db, teamIds, [
      { format: 'swiss', config: { advancePerGroup: 8 } },
      { format: 'single_elim', config: { bestOf: 3, finalBestOf: 5 } },
    ])
    const ctx = ctxAt()
    mustGenerate(db, stages[0]!.id, ctx)
    expect(db.tournaments[tournament.id]?.status).toBe('ongoing')

    // não dá para avançar com partidas pendentes
    const early = advanceTournament(db, tournament.id, ctx)
    expect(early.ok).toBe(false)

    playStage(db, stages[0]!.id, ctx, higherElo)
    const swiss = db.stages[stages[0]!.id]!
    expect(swiss.status).toBe('finished')
    expect(swiss.advancedIds).toHaveLength(8)

    const advanced = advanceTournament(db, tournament.id, ctx)
    expect(advanced).toEqual({ ok: true, value: { kind: 'stage', stageId: stages[1]!.id } })
    const playoffs = db.stages[stages[1]!.id]!
    expect(playoffs.status).toBe('ongoing')
    expect(playoffs.participantIds).toEqual(swiss.advancedIds)
    expect(stageMatches(db, playoffs.id)).toHaveLength(7)

    playStage(db, playoffs.id, ctx, higherElo)
    const snapshotsBefore = db.rankingSnapshots.length
    const finished = advanceTournament(db, tournament.id, ctx)
    expect(finished.ok && finished.value.kind).toBe('finished')
    const t = db.tournaments[tournament.id]!
    expect(t.status).toBe('finished')
    expect(t.championTeamId).toBe('t_01')
    expect(db.rankingSnapshots.length).toBe(snapshotsBefore + 1)
    expect(t.placements).toHaveLength(16)
    const byTeam = new Map(t.placements!.map((p) => [p.teamId, p]))
    expect(byTeam.get('t_01')).toMatchObject({ placement: 1, points: 1000 })
    expect(t.placements!.filter((p) => p.placement === 2)).toHaveLength(1)
    expect(t.placements!.filter((p) => p.placement === 3)).toHaveLength(2)
    expect(t.placements!.filter((p) => p.placement === 5)).toHaveLength(4)
    // eliminados no suíço ficam de 9º para baixo, ordenados pela campanha
    const swissOut = t.placements!.filter((p) => p.placement >= 9)
    expect(swissOut).toHaveLength(8)
    expect(swissOut.every((p) => p.points === pointsForPlacement(p.placement, t.placementPoints))).toBe(true)
    // recalcular dá o mesmo resultado
    const again = computePlacements(t, tournamentStages(db, t.id), tournamentMatches(db, t.id))
    expect(again.map(({ teamId, placement }) => [teamId, placement])).toEqual(t.placements!.map(({ teamId, placement }) => [teamId, placement]))
  })
})
