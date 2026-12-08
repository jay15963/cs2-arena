/**
 * Finalização de partidas: o único caminho que grava um resultado (acordo, auto-confirmação, admin,
 * W.O., simulação). Atualiza Elo, linha do tempo, propaga vencedor/perdedor, resolve byes, gera a
 * próxima rodada do suíço, encerra o estágio e notifica os elencos.
 */
import { appendEvent, downstreamOf, isSettled, needsAdminDecision, placeTeam, propagate, resolveByes } from '../bracket/progression'
import { beginTx, commitTx, stageMatches, teamLabel, teamName } from '../db'
import { updateElo } from '../elo'
import { matchHref, notifyAdmins, notifyMatchSide, scoreText } from '../notify'
import { err, ok, type Result } from '../result'
import type { Database, ID, ISODate, Match, MatchResult } from '../types'
import { createEngineContext, type EngineContext } from './context'
import { engineHooks } from './hooks'
import { afterMatchSettled } from './stages'

export interface MatchResultInput {
  scoreA: number
  scoreB: number
  /** Padrão: o time com placar maior. `null` só em W.O. duplo. */
  winnerId?: ID | null
  source: MatchResult['source']
  maps?: MatchResult['maps']
  matchUrl?: string
  decidedBy?: ID
  decidedAt?: ISODate
  /** Texto do evento final na linha do tempo (padrão: "Partida finalizada: FNX 13–9 KRV."). */
  message?: string
  /** Notifica os elencos (padrão: true; a resolução de disputa avisa por conta própria). */
  notify?: boolean
}

/** Partida decidida automaticamente (bye/sem times) — pode ser desfeita e recriada pela progressão. */
function isAutoResolved(m: Match): boolean {
  return m.result?.source === 'bye' && (m.status === 'finished' || m.status === 'cancelled')
}

/**
 * Partidas automáticas (byes, reset cancelado) que dependem de `matchId`, em cascata: precisam ser
 * desfeitas para corrigir o resultado. Devolve erro se alguma partida seguinte já começou ou terminou.
 */
function revocableDownstream(w: Database, matchId: ID, seen = new Set<ID>()): Result<Match[]> {
  const out: Match[] = []
  for (const d of downstreamOf(w.matches, matchId)) {
    if (seen.has(d.id)) continue
    seen.add(d.id)
    if (isAutoResolved(d)) {
      const deeper = revocableDownstream(w, d.id, seen)
      if (!deeper.ok) return deeper
      out.push(d, ...deeper.value)
      continue
    }
    if (isSettled(d) || d.status === 'ready' || d.status === 'awaiting_confirmation' || d.status === 'disputed') {
      return err('A partida seguinte já começou ou terminou. Não é possível alterar este resultado.')
    }
  }
  return ok(out)
}

/** Verifica se o resultado de uma partida já decidida ainda pode ser alterado. */
export function checkResultEditable(w: Database, m: Match): Result {
  const stage = w.stages[m.stageId]
  const t = w.tournaments[m.tournamentId]
  if (t?.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de alterar resultados.')
  if (t?.status === 'finished') return err('O campeonato já foi finalizado. Não é possível alterar resultados.')
  if (t && t.status !== 'ongoing') return err('Este campeonato não está em andamento. Não é possível alterar resultados.')
  if (stage?.status === 'finished') {
    return err('O estágio desta partida já foi encerrado. Não é possível alterar o resultado.')
  }
  if (stage?.format === 'swiss' && Object.values(w.matches).some((x) => x.stageId === m.stageId && x.round > m.round)) {
    return err('A rodada seguinte do suíço já foi gerada. Não é possível alterar este resultado.')
  }
  const downstream = revocableDownstream(w, m.id)
  return downstream.ok ? ok() : downstream
}

/**
 * Desfaz as partidas automáticas que dependem de `matchId` (das mais distantes para as mais próximas):
 * tira das vagas seguintes o time que o bye levou e devolve a partida a `pending`, sem resultado. A
 * progressão (`propagate` + `resolveByes`) recria os byes com o novo resultado.
 */
function revokeAutoDownstream(w: Database, matchId: ID): void {
  const chain = revocableDownstream(w, matchId)
  if (!chain.ok) return
  for (const d of [...chain.value].reverse()) {
    const current = w.matches[d.id]
    if (!current) continue
    const winner = current.result?.winnerId ?? null
    if (winner && current.nextMatchId) {
      const next = w.matches[current.nextMatchId]
      const slot = current.nextMatchSlot ?? 'A'
      if (next && (slot === 'A' ? next.teamAId : next.teamBId) === winner) placeTeam(w.matches, next.id, slot, null)
    }
    const { result: _result, ...rest } = current
    w.matches[d.id] = { ...rest, status: 'pending', events: rest.events.filter((e) => e.type !== 'finished') }
  }
}

/**
 * Grava o resultado da partida no banco de trabalho `w` e executa toda a progressão.
 * Se a partida já tinha resultado, desfaz o Elo anterior e reposiciona os times nas próximas partidas.
 */
export function finalizeMatch(w: Database, matchId: ID, input: MatchResultInput, ctx: EngineContext): Result {
  const m = w.matches[matchId]
  if (!m) return err('Partida não encontrada.')
  if (!m.teamAId || !m.teamBId) return err('Os dois times da partida precisam estar definidos.')
  const t = w.tournaments[m.tournamentId]
  if (t?.deletedAt) return err('Este campeonato está arquivado. Reative-o antes de registrar resultados.')
  if (t && t.status !== 'ongoing') return err('Este campeonato não está em andamento. Não é possível registrar resultados.')
  if (m.status === 'cancelled' && !m.result) return err('Esta partida foi cancelada.')
  const { teamAId: a, teamBId: b } = m

  let winnerId: ID | null
  if (input.winnerId !== undefined) winnerId = input.winnerId
  else winnerId = input.scoreA > input.scoreB ? a : input.scoreB > input.scoreA ? b : null
  if (winnerId !== null && winnerId !== a && winnerId !== b) return err('O vencedor precisa ser um dos times da partida.')
  if (winnerId === null && input.source !== 'walkover') return err('Informe o vencedor da partida.')
  if (winnerId !== null && input.scoreA !== input.scoreB) {
    const scoreWinner = input.scoreA > input.scoreB ? a : b
    if (scoreWinner !== winnerId) return err('O vencedor não corresponde ao placar.')
  }

  // Correção de resultado já decidido
  if (m.result && isSettled(m)) {
    const editable = checkResultEditable(w, m)
    if (!editable.ok) return editable
    const prevDelta = m.result.eloDelta
    if (prevDelta) {
      const ta = w.teams[a]
      const tb = w.teams[b]
      if (ta) w.teams[a] = { ...ta, elo: ta.elo - prevDelta.A }
      if (tb) w.teams[b] = { ...tb, elo: tb.elo - prevDelta.B }
    }
    revokeAutoDownstream(w, m.id)
  }

  const at = input.decidedAt ?? ctx.now.toISOString()
  const result: MatchResult = { scoreA: input.scoreA, scoreB: input.scoreB, winnerId, source: input.source, decidedAt: at }
  if (input.maps?.length) result.maps = input.maps
  if (input.matchUrl) result.matchUrl = input.matchUrl
  if (input.decidedBy) result.decidedBy = input.decidedBy

  const countsForElo = input.source !== 'walkover' && input.source !== 'bye' && winnerId !== null
  if (countsForElo) {
    const ta = w.teams[a]
    const tb = w.teams[b]
    if (ta && tb) {
      const elo = updateElo(ta.elo, tb.elo, {
        winner: winnerId === a ? 'A' : 'B',
        scoreA: input.scoreA,
        scoreB: input.scoreB,
        bestOf: m.bestOf,
      })
      w.teams[a] = { ...ta, elo: elo.a }
      w.teams[b] = { ...tb, elo: elo.b }
      result.eloDelta = { A: elo.deltaA, B: elo.deltaB }
    }
  }

  const status: Match['status'] = input.source === 'walkover' ? 'walkover' : 'finished'
  const line = `${teamLabel(w, a)} ${scoreText(input.scoreA, input.scoreB)} ${teamLabel(w, b)}`
  const message =
    input.message ??
    (status === 'walkover'
      ? winnerId
        ? `Vitória por W.O. de ${teamName(w, winnerId)}.`
        : 'W.O. duplo: nenhum time se apresentou.'
      : `Partida finalizada: ${line}.`)
  let updated: Match = { ...m, status, result }
  updated = appendEvent(updated, status === 'walkover' ? 'walkover' : 'finished', message, at, {
    ...(input.decidedBy ? { actorId: input.decidedBy } : {}),
    ...(winnerId ? { teamId: winnerId } : {}),
  })
  w.matches[matchId] = updated

  if (input.notify !== false) notifyResult(w, ctx, updated)

  if (needsAdminDecision(updated)) {
    notifyAdmins(w, ctx, {
      type: 'system',
      title: 'W.O. duplo para decidir',
      body: `${teamName(w, a)} x ${teamName(w, b)}: nenhum time fez check-in. Defina o vencedor ou elimine os dois.`,
      href: matchHref(matchId),
    })
    return ok()
  }

  const hooks = engineHooks(w, ctx)
  propagate(w.matches, matchId, hooks)
  resolveByes(
    w.matches,
    stageMatches(w, m.stageId).map((x) => x.id),
    at,
    hooks,
  )
  afterMatchSettled(w, matchId, ctx)
  return ok()
}

function notifyResult(w: Database, ctx: EngineContext, m: Match): void {
  const r = m.result
  if (!r || !m.teamAId || !m.teamBId) return
  for (const side of ['A', 'B'] as const) {
    const mine = side === 'A' ? m.teamAId : m.teamBId
    const opponent = side === 'A' ? m.teamBId : m.teamAId
    const myScore = side === 'A' ? r.scoreA : r.scoreB
    const theirScore = side === 'A' ? r.scoreB : r.scoreA
    const oppTag = teamLabel(w, opponent)
    if (r.source === 'walkover') {
      const body = !r.winnerId
        ? `W.O. duplo contra ${oppTag}: nenhum time fez check-in a tempo.`
        : r.winnerId === mine
          ? `Vitória por W.O.: ${oppTag} não fez check-in a tempo.`
          : `Derrota por W.O. contra ${oppTag}: seu time não fez check-in a tempo.`
      notifyMatchSide(w, ctx, m, side, { type: 'walkover', title: 'W.O. registrado', body, href: matchHref(m.id) })
    } else {
      notifyMatchSide(w, ctx, m, side, {
        type: 'result_confirmed',
        title: r.source === 'admin' ? 'Resultado definido pela organização' : 'Placar confirmado',
        body: `${teamName(w, mine)} ${scoreText(myScore, theirScore)} ${oppTag} · ${m.label}.`,
        href: matchHref(m.id),
      })
    }
  }
}

/**
 * Versão pura: devolve um novo banco com o resultado aplicado (o original não é alterado).
 * Lança erro se o resultado for inválido — use `finalizeMatch` para tratar o `Result`.
 */
export function applyMatchResult(
  db: Database,
  matchId: ID,
  result: MatchResultInput,
  ctx: Partial<EngineContext> = {},
): Database {
  const work = beginTx(db)
  const outcome = finalizeMatch(work, matchId, result, createEngineContext({ notify: false, ...ctx }))
  if (!outcome.ok) throw new Error(outcome.error)
  return commitTx(db, work)
}
