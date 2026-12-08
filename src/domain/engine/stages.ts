/**
 * Ciclo de vida dos estágios e do campeonato sobre o banco de trabalho:
 * gerar estágio, gerar rodada do suíço, encerrar estágio, avançar e finalizar o campeonato.
 */
import { resolveAdvancement } from '../bracket/advancement'
import { generateDoubleElim } from '../bracket/doubleElim'
import { slotTime } from '../bracket/factory'
import { generateGsl } from '../bracket/gsl'
import { computePlacements } from '../bracket/placements'
import { appendEvent, isSettled } from '../bracket/progression'
import { generateRoundRobin } from '../bracket/roundRobin'
import { buildGroups } from '../bracket/seeding'
import { generateSingleElim } from '../bracket/singleElim'
import { generateSwissRound, isSwissDone, swissRecords, swissTargets } from '../bracket/swiss'
import { stageCapacityError } from '../bracket/validate'
import { stageMatches, teamName, tournamentMatches, tournamentStages } from '../db'
import { MIN_PLAYERS_TO_REGISTER } from '../constants'
import { ELO_INITIAL } from '../elo'
import { formatMatchDate, matchHref, notifyAdmins, notifyMatchSide, notifyTeam, tournamentHref } from '../notify'
import { takeRankingSnapshot } from '../ranking'
import { err, ok, plural, type Result } from '../result'
import { createRng } from '../rng'
import { MINUTE, maxDate, roundUpMinutes, toIso } from '../time'
import type { Database, ID, ISODate, Match, Stage, StageGroup, Tournament } from '../types'
import type { EngineContext } from './context'
import { earliestStart } from './hooks'

/** Times com inscrição aprovada, na ordem de inscrição (sem repetir; times dissolvidos/suspensos ficam de fora). */
export function approvedTeamIds(w: Pick<Database, 'registrations' | 'teams'>, tournamentId: ID): ID[] {
  const ids = Object.values(w.registrations)
    .filter((r) => r.tournamentId === tournamentId && r.status === 'approved')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((r) => r.teamId)
    .filter((id) => {
      const team = w.teams[id]
      return !!team && !team.disbandedAt && !team.bannedAt
    })
  return [...new Set(ids)]
}

/**
 * Times aprovados cujo elenco inscrito ficou abaixo do mínimo (jogadores que saíram do time não contam;
 * coach não conta).
 */
export function incompleteRosters(w: Database, t: Tournament, teamIds: readonly ID[]): { teamId: ID; players: number }[] {
  const min = Math.max(MIN_PLAYERS_TO_REGISTER, t.minRoster)
  const out: { teamId: ID; players: number }[] = []
  for (const teamId of teamIds) {
    const team = w.teams[teamId]
    const reg = Object.values(w.registrations).find(
      (r) => r.tournamentId === t.id && r.teamId === teamId && r.status === 'approved',
    )
    if (!team || !reg) continue
    const slots = new Map(team.members.map((m) => [m.userId, m.slot]))
    const players = reg.rosterUserIds.filter((id) => {
      const u = w.users[id]
      return !!u && u.teamId === teamId && !u.bannedAt && slots.has(id) && slots.get(id) !== 'coach'
    }).length
    if (players < min) out.push({ teamId, players })
  }
  return out
}

/** Ordena os participantes pelo método de seeding do estágio. */
export function orderParticipants(w: Database, stage: Stage, teamIds: readonly ID[], ctx: EngineContext): ID[] {
  const elo = (id: ID) => w.teams[id]?.elo ?? ELO_INITIAL
  const byElo = (list: readonly ID[]) =>
    [...list].sort((a, b) => elo(b) - elo(a) || teamName(w, a).localeCompare(teamName(w, b), 'pt-BR'))
  const manualSeed = (id: ID): number => {
    const reg = Object.values(w.registrations).find(
      (r) => r.tournamentId === stage.tournamentId && r.teamId === id && r.status === 'approved',
    )
    return reg?.seed ?? Number.POSITIVE_INFINITY
  }
  const byManual = (list: readonly ID[]) => [...list].sort((a, b) => manualSeed(a) - manualSeed(b) || elo(b) - elo(a))
  const isFirst = stage.order === 0 || tournamentStages(w, stage.tournamentId)[0]?.id === stage.id
  switch (stage.seeding) {
    case 'random':
      return createRng(`${stage.id}:${ctx.now.toISOString()}`).shuffle(teamIds)
    case 'manual':
      return byManual(teamIds)
    case 'previous_stage':
      if (!isFirst) return [...teamIds]
      return teamIds.some((id) => Number.isFinite(manualSeed(id))) ? byManual(teamIds) : byElo(teamIds)
    case 'elo':
    default:
      return byElo(teamIds)
  }
}

function computeStageStart(t: Tournament, stage: Stage, isFirst: boolean, ctx: EngineContext): ISODate {
  const lead = Math.max(t.checkInOpensMinutes, 15) + 15
  const min = roundUpMinutes(ctx.now.getTime() + lead * MINUTE, 15)
  const planned = stage.startsAt ?? (isFirst ? t.startsAt : undefined)
  if (planned && Date.parse(planned) >= min.getTime()) return planned
  return toIso(min)
}

/** Grava partidas novas no banco (com evento "Confronto definido" quando os dois times já são conhecidos). */
function insertMatches(w: Database, matches: readonly Match[], ctx: EngineContext): void {
  const at = ctx.now.toISOString()
  for (const m of matches) {
    w.matches[m.id] =
      m.teamAId && m.teamBId && m.status === 'scheduled'
        ? appendEvent(m, 'scheduled', `Confronto definido: ${teamName(w, m.teamAId)} x ${teamName(w, m.teamBId)}.`, at)
        : m
  }
}

export interface GenerateStageOptions {
  /** Participantes (padrão: inscrições aprovadas no 1º estágio; classificados do anterior nos demais). */
  teamIds?: ID[]
  /** Início do estágio (padrão: planejado, ou o quanto antes). */
  startsAt?: ISODate
}

/** Gera grupos e partidas do estágio a partir dos participantes e coloca o campeonato em andamento. */
export function generateStage(w: Database, stageId: ID, ctx: EngineContext, opts: GenerateStageOptions = {}): Result {
  const stage = w.stages[stageId]
  if (!stage) return err('Estágio não encontrado.')
  const t = w.tournaments[stage.tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (t.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de gerar estágios.')
  if (t.status === 'finished' || t.status === 'cancelled') return err('Este campeonato já foi encerrado.')
  if (stage.status !== 'pending' || Object.values(w.matches).some((m) => m.stageId === stageId)) {
    return err('Este estágio já foi gerado.')
  }
  const stages = tournamentStages(w, t.id)
  const index = stages.findIndex((s) => s.id === stageId)
  const isFirst = index === 0

  let teamIds: ID[]
  if (opts.teamIds) teamIds = [...opts.teamIds]
  else if (isFirst) {
    teamIds = approvedTeamIds(w, t.id)
    if (teamIds.length < Math.max(2, t.minTeams)) {
      return err(
        `São necessários pelo menos ${plural(Math.max(2, t.minTeams), 'time aprovado', 'times aprovados')} (há ${teamIds.length}).`,
      )
    }
    const incomplete = incompleteRosters(w, t, teamIds)
    if (incomplete.length) {
      const min = Math.max(MIN_PLAYERS_TO_REGISTER, t.minRoster)
      const list = incomplete.map((x) => `${teamName(w, x.teamId)} (${x.players} de ${min})`).join(', ')
      return err(
        `Elenco inscrito incompleto: ${list}. Retire a inscrição ou peça ao capitão para inscrever o time de novo com o elenco atual.`,
      )
    }
  } else {
    const prev = stages[index - 1] as Stage
    if (prev.status !== 'finished') return err(`Conclua ${prev.name} antes de gerar ${stage.name}.`)
    teamIds = [...prev.advancedIds]
  }
  const capacity = stageCapacityError(stage.format, stage.config, teamIds.length)
  if (capacity) return err(capacity)

  const ordered = orderParticipants(w, stage, teamIds, ctx)
  const startsAt = opts.startsAt ?? computeStageStart(t, stage, isFirst, ctx)
  const base: Stage = { ...stage, status: 'ongoing', participantIds: ordered, advancedIds: [], groups: [], startsAt }
  let groups: StageGroup[] = []
  if (stage.format === 'round_robin') groups = buildGroups(base, ordered, Math.max(1, stage.config.groups))
  if (stage.format === 'gsl') groups = buildGroups(base, ordered, Math.max(1, Math.ceil(ordered.length / 4)))
  base.groups = groups

  const genOpts = { at: startsAt }
  let matches: Match[]
  switch (stage.format) {
    case 'single_elim':
      matches = generateSingleElim(base, ordered, genOpts)
      break
    case 'double_elim':
      matches = generateDoubleElim(base, ordered, genOpts)
      break
    case 'round_robin':
      matches = generateRoundRobin(base, groups, genOpts)
      break
    case 'swiss':
      matches = generateSwissRound(base, [], 1, genOpts)
      break
    case 'gsl':
      matches = generateGsl(base, groups, genOpts)
      break
  }
  if (!matches.length) return err('Não foi possível gerar partidas com esses participantes.')

  w.stages[stageId] = base
  insertMatches(w, matches, ctx)
  const updatedAt = ctx.now.toISOString()
  if (t.status !== 'ongoing') w.tournaments[t.id] = { ...t, status: 'ongoing', updatedAt }
  else w.tournaments[t.id] = { ...t, updatedAt }

  for (const teamId of ordered) {
    const first = matches
      .filter((m) => (m.teamAId === teamId || m.teamBId === teamId) && m.teamAId && m.teamBId)
      .sort((a, b) => (a.scheduledAt ?? '').localeCompare(b.scheduledAt ?? ''))[0]
    const href = first ? matchHref(first.id) : tournamentHref(t.id)
    if (isFirst) {
      notifyTeam(w, ctx, teamId, {
        type: 'tournament_started',
        title: `Começou: ${t.name}`,
        body: first
          ? `Veja a chave e sua primeira partida: ${formatMatchDate(first.scheduledAt)}.`
          : 'Veja a chave e sua primeira partida.',
        href,
      })
    } else {
      notifyTeam(w, ctx, teamId, {
        type: 'stage_advanced',
        title: 'Novo estágio',
        body: `${teamName(w, teamId)} avançou para ${stage.name}.`,
        href,
      })
    }
  }
  checkStageCompletion(w, stageId, ctx)
  return ok()
}

/** Horário da próxima rodada do suíço: o planejado ou, se já passou, o quanto antes. */
function swissRoundTime(w: Database, stage: Stage, round: number, ctx: EngineContext, sample: Match): ISODate | null {
  const planned = slotTime(stage.startsAt, round - 1, stage.config.roundIntervalMinutes)
  const min = earliestStart(w, sample, ctx)
  return planned ? toIso(maxDate(planned, min)) : toIso(min)
}

/**
 * Quando a rodada atual do suíço termina, gera a próxima (se ainda houver times vivos). Uma rodada que
 * nasce toda decidida (só folga/bye) não receberia resultado para disparar a seguinte, então a geração
 * continua até surgir uma rodada com partida a jogar — ou até todos atingirem os alvos.
 */
export function maybeGenerateNextSwissRound(w: Database, stageId: ID, ctx: EngineContext): Match[] {
  const created: Match[] = []
  for (let guard = 0; guard < 16; guard++) {
    const stage = w.stages[stageId]
    if (!stage || stage.format !== 'swiss' || stage.status !== 'ongoing') break
    const matches = stageMatches(w, stageId)
    if (!matches.length) break
    const maxRound = Math.max(...matches.map((m) => m.round))
    if (!matches.filter((m) => m.round === maxRound).every(isSettled)) break
    const scheduledAt = swissRoundTime(w, stage, maxRound + 1, ctx, matches[0] as Match)
    const next = generateSwissRound(stage, matches, maxRound + 1, { scheduledAt, at: ctx.now.toISOString() })
    if (!next.length) break
    insertMatches(w, next, ctx)
    created.push(...next)
    const t = w.tournaments[stage.tournamentId]
    for (const m of next) {
      if (!m.teamAId || !m.teamBId || !t) continue
      for (const side of ['A', 'B'] as const) {
        const opponent = side === 'A' ? m.teamBId : m.teamAId
        notifyMatchSide(w, ctx, m, side, {
          type: 'match_scheduled',
          title: 'Partida marcada',
          body: `${t.name} · vs ${w.teams[opponent]?.tag ?? 'adversário'} · ${formatMatchDate(m.scheduledAt)}`,
          href: matchHref(m.id),
        })
      }
    }
    if (!next.every(isSettled)) break
  }
  return created
}

/** Marca o estágio como encerrado (com os classificados) quando todas as partidas têm desfecho. */
export function checkStageCompletion(w: Database, stageId: ID, ctx: EngineContext): boolean {
  const stage = w.stages[stageId]
  if (!stage || stage.status !== 'ongoing') return false
  const matches = stageMatches(w, stageId)
  if (!matches.length || !matches.every(isSettled)) return false
  if (stage.format === 'swiss') {
    const targets = swissTargets(stage)
    const alive = [...swissRecords(stage, matches).values()].some((r) => !isSwissDone(r, targets))
    if (alive) return false
  }
  const advancedIds = resolveAdvancement(stage, matches)
  w.stages[stageId] = { ...stage, status: 'finished', advancedIds }
  const t = w.tournaments[stage.tournamentId]
  if (t) {
    const stages = tournamentStages(w, t.id)
    const isLast = stages[stages.length - 1]?.id === stageId
    notifyAdmins(w, ctx, {
      type: 'system',
      title: isLast ? 'Último estágio concluído' : 'Estágio concluído',
      body: isLast
        ? `${stage.name} de ${t.name} terminou. Finalize o campeonato para definir colocações e pontos.`
        : `${stage.name} de ${t.name} terminou. Avance o campeonato para gerar o próximo estágio.`,
      href: `/admin/campeonatos/${t.id}`,
    })
  }
  return true
}

/** Após um resultado: gera a próxima rodada do suíço e encerra o estágio se for o caso. */
export function afterMatchSettled(w: Database, matchId: ID, ctx: EngineContext): void {
  const m = w.matches[matchId]
  if (!m) return
  const stage = w.stages[m.stageId]
  if (!stage || stage.status !== 'ongoing') return
  if (stage.format === 'swiss') maybeGenerateNextSwissRound(w, stage.id, ctx)
  checkStageCompletion(w, stage.id, ctx)
}

/** Estágio em andamento (ou o último encerrado, se nenhum estiver em andamento). */
export function currentStage(w: Pick<Database, 'stages'>, tournamentId: ID): Stage | undefined {
  const stages = tournamentStages(w, tournamentId)
  return stages.find((s) => s.status === 'ongoing') ?? [...stages].reverse().find((s) => s.status === 'finished')
}

export type AdvanceOutcome = { kind: 'stage'; stageId: ID } | { kind: 'finished'; championTeamId: ID | null }

/**
 * Avança o campeonato: encerra o estágio atual (precisa estar completo), gera o próximo com os
 * classificados — ou finaliza o campeonato se era o último.
 */
export function advanceTournament(w: Database, tournamentId: ID, ctx: EngineContext): Result<AdvanceOutcome> {
  const t = w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (t.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de avançar.')
  if (t.status === 'finished') return err('Este campeonato já foi finalizado.')
  const stages = tournamentStages(w, tournamentId)
  if (!stages.length) return err('Este campeonato não tem estágios.')
  const ongoing = stages.find((s) => s.status === 'ongoing')
  if (ongoing && !checkStageCompletion(w, ongoing.id, ctx)) {
    const open = stageMatches(w, ongoing.id).filter((m) => !isSettled(m)).length
    if (open === 0) return err(`${ongoing.name} ainda tem rodadas por gerar.`)
    return err(`Ainda há ${plural(open, 'partida', 'partidas')} sem resultado em ${ongoing.name}.`)
  }
  const fresh = tournamentStages(w, tournamentId)
  const lastFinishedIndex = fresh.map((s) => s.status).lastIndexOf('finished')
  if (lastFinishedIndex < 0) return err('Gere o primeiro estágio antes de avançar.')
  const next = fresh[lastFinishedIndex + 1]
  if (!next) {
    const finished = finishTournament(w, tournamentId, ctx)
    if (!finished.ok) return finished
    return ok<AdvanceOutcome>({ kind: 'finished', championTeamId: finished.value.championTeamId })
  }
  const generated = generateStage(w, next.id, ctx)
  if (!generated.ok) return generated
  return ok<AdvanceOutcome>({ kind: 'stage', stageId: next.id })
}

/**
 * Finaliza o campeonato: snapshot do ranking anterior (base das setas ▲▼), colocações e pontos,
 * campeão, status `finished` e notificações aos participantes. O Elo já foi atualizado partida a partida.
 */
export function finishTournament(w: Database, tournamentId: ID, ctx: EngineContext): Result<{ championTeamId: ID | null }> {
  const t = w.tournaments[tournamentId]
  if (!t) return err('Campeonato não encontrado.')
  if (t.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de finalizar.')
  if (t.status === 'finished') return err('Este campeonato já foi finalizado.')
  const stages = tournamentStages(w, tournamentId)
  const last = stages[stages.length - 1]
  if (!last) return err('Este campeonato não tem estágios.')
  if (last.status === 'pending') return err(`O último estágio (${last.name}) ainda não foi gerado.`)
  if (last.status === 'ongoing' && !checkStageCompletion(w, last.id, ctx)) {
    return err(`${last.name} ainda tem partidas sem resultado.`)
  }
  const unfinished = stages.find((s) => s.status !== 'finished')
  if (unfinished) return err(`${unfinished.name} não foi concluído.`)

  takeRankingSnapshot(w, t.seasonId, ctx, { beforeTournamentId: t.id })
  const placements = computePlacements(t, tournamentStages(w, tournamentId), tournamentMatches(w, tournamentId)).map(
    ({ teamId, placement, points }) => ({ teamId, placement, points }),
  )
  const championTeamId = placements.find((p) => p.placement === 1)?.teamId ?? null
  const now = ctx.now.toISOString()
  w.tournaments[tournamentId] = { ...t, status: 'finished', placements, championTeamId, endsAt: now, updatedAt: now }

  const championName = championTeamId ? teamName(w, championTeamId) : 'a definir'
  for (const p of placements) {
    notifyTeam(w, ctx, p.teamId, {
      type: 'tournament_finished',
      title: `${t.name} terminou`,
      body:
        p.placement === 1
          ? `Campeão: ${championName}. GG! +${p.points} pontos no ranking.`
          : `Campeão: ${championName}. Seu time terminou em ${p.placement}º (+${p.points} pontos).`,
      href: tournamentHref(t.id),
    })
  }
  return ok({ championTeamId })
}
