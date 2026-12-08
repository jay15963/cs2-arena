import { describe, expect, it } from 'vitest'
import { computeStandings } from '@/domain/bracket'
import { createBracketDemo } from './demo'
import { stageSummaryText } from './labels'
import { GEOMETRY_COMPACT, GEOMETRY_REGULAR, layoutTree } from './layout'
import { buildBracketModel, currentNodeFor, slotInfo, teamPath } from './model'
import { buildStageSteps } from './StageStepper'
import { buildSwissData } from './swiss'

const NOW = Date.parse('2026-12-08T20:00:00.000Z')
const demo = createBracketDemo(NOW)

function expectFinitePositions(layout: ReturnType<typeof layoutTree>) {
  for (const p of layout.placed.values()) {
    expect(Number.isFinite(p.x)).toBe(true)
    expect(Number.isFinite(p.y)).toBe(true)
    expect(p.x).toBeGreaterThanOrEqual(0)
    expect(p.y).toBeGreaterThanOrEqual(0)
  }
  for (const c of layout.connectors) expect(c.d).not.toMatch(/NaN|undefined/)
  expect(layout.width).toBeGreaterThan(0)
  expect(layout.height).toBeGreaterThan(0)
}

describe('demo', () => {
  it('gera partidas para todos os formatos', () => {
    for (const list of Object.values(demo.matches)) expect(list.length).toBeGreaterThan(0)
    expect(Object.keys(demo.teams)).toHaveLength(16)
  })
})

describe('eliminação simples', () => {
  const model = buildBracketModel(demo.stages.singleElim, demo.allMatches)

  it('monta rodadas, 3º lugar e códigos', () => {
    expect(model.double).toBe(false)
    expect(model.upper.map((r) => r.nodes.length)).toEqual([4, 2, 1])
    expect(model.upper.map((r) => r.name.long)).toEqual(['Quartas de final', 'Semifinal', 'Final'])
    expect(model.third?.nodes).toHaveLength(1)
    expect([...model.nodes.values()].map((n) => n.code).slice(0, 3)).toEqual(['A', 'B', 'C'])
  })

  it('posiciona todos os cards nas duas geometrias', () => {
    for (const g of [GEOMETRY_REGULAR, GEOMETRY_COMPACT]) {
      const layout = layoutTree(model, g)
      expect(layout.placed.size).toBe(model.nodes.size)
      expectFinitePositions(layout)
      // 4 quartas → 2 semis → final: 6 ligações de vencedor
      expect(layout.connectors).toHaveLength(6)
    }
  })

  it('descreve vagas indefinidas pela origem', () => {
    const final = model.upper[2]?.nodes[0]
    expect(final).toBeDefined()
    if (!final) return
    const a = slotInfo(model, final, 'A')
    expect(a.kind).toBe('tbd')
    if (a.kind === 'tbd') expect(a.long).toMatch(/^Vencedor de Semifinal/)
  })

  it('caminho do time inclui as partidas jogadas', () => {
    const team = demo.stages.singleElim.participantIds[0]
    const path = teamPath(model, team)
    expect(path.nodes.size).toBeGreaterThanOrEqual(2)
    expect(currentNodeFor(model, team)).not.toBeNull()
  })
})

describe('eliminação simples com byes', () => {
  it('marca os byes da 1ª rodada', () => {
    const model = buildBracketModel(demo.stages.singleElimByes, demo.allMatches)
    const byes = model.upper[0]?.nodes.filter((n) => n.bye) ?? []
    expect(byes).toHaveLength(2)
    expectFinitePositions(layoutTree(model, GEOMETRY_REGULAR))
  })
})

describe('dupla eliminação', () => {
  const model = buildBracketModel(demo.stages.doubleElim, demo.allMatches)

  it('separa superior, inferior e finais com reset', () => {
    expect(model.double).toBe(true)
    expect(model.upper.map((r) => r.nodes.length)).toEqual([4, 2, 1])
    expect(model.lower.map((r) => r.nodes.length)).toEqual([2, 2, 1, 1])
    expect(model.finals).toHaveLength(2)
    expect(model.finals[1]?.nodes[0]?.reset).toBe(true)
  })

  it('posiciona a grande final à direita das duas chaves e aceita seções recolhidas', () => {
    for (const collapsed of [{}, { upper: true }, { lower: true }, { upper: true, lower: true }]) {
      const layout = layoutTree(model, GEOMETRY_REGULAR, collapsed)
      expectFinitePositions(layout)
      const gf = model.finals[0]?.nodes[0]
      const ub = model.upper[2]?.nodes[0]
      if (gf && ub && !collapsed.upper && !collapsed.lower) {
        expect(layout.placed.get(gf.id)?.x ?? 0).toBeGreaterThan(layout.placed.get(ub.id)?.x ?? 0)
      }
    }
  })
})

describe('suíço', () => {
  const stage = demo.stages.swiss
  const matches = demo.matches.swiss
  const data = buildSwissData(stage, matches)

  it('tem 5 rodadas e pools por campanha', () => {
    expect(data.totalRounds).toBe(5)
    expect(data.rounds).toHaveLength(5)
    expect(data.rounds[0]?.pools.map((p) => p.key)).toEqual(['0-0'])
    expect(data.rounds[2]?.pools.map((p) => p.key)).toEqual(['2-0', '1-1', '0-2'])
    expect(data.rounds[2]?.pools.reduce((n, p) => n + p.matches.length, 0)).toBe(8)
    // rodada 4 ainda não gerada: 2-1 e 1-2 com partidas previstas
    const r4 = data.rounds[3]
    expect(r4?.generated).toBe(false)
    expect(r4?.pools.filter((p) => p.placeholders > 0).map((p) => p.key)).toEqual(['2-1', '1-2'])
  })

  it('classificados e eliminados batem com a classificação do motor', () => {
    const rows = computeStandings(stage, matches)
    const advanced = rows.filter((r) => r.status === 'advanced').map((r) => r.teamId).sort()
    const eliminated = rows.filter((r) => r.status === 'eliminated').map((r) => r.teamId).sort()
    expect(data.qualified.map((q) => q.teamId).sort()).toEqual(advanced)
    expect(data.eliminated.map((q) => q.teamId).sort()).toEqual(eliminated)
  })
})

describe('GSL', () => {
  it('grupo encerrado tem as 4 posições', () => {
    const stage = demo.stages.gsl
    const group = stage.groups[0]
    expect(group).toBeDefined()
    if (!group) return
    const rows = computeStandings(stage, demo.matches.gsl, group.id)
    expect(rows).toHaveLength(4)
    expect(rows.filter((r) => r.status === 'advanced')).toHaveLength(2)
  })
})

describe('resumos e etapas', () => {
  it('resume o estágio em uma linha', () => {
    expect(stageSummaryText(demo.stages.swiss)).toBe('16 times · Suíço · MD1 · 8 avançam')
    expect(stageSummaryText(demo.stages.roundRobin)).toBe('8 times · Grupos · 2 grupos de 4 · MD1 · 2 avançam por grupo')
  })

  it('marca a etapa atual do campeonato', () => {
    const steps = buildStageSteps(demo.tournamentStages, demo.tournament, demo.allMatches, demo.teams)
    expect(steps.map((s) => s.title)).toEqual(['Inscrições', 'Fase de grupos', 'Fase suíça', 'Playoffs', 'Campeão'])
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'current', 'upcoming', 'upcoming'])
    expect(steps[2]?.live).toBe(true)
  })
})
