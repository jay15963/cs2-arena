import { useMemo } from 'react'
import type { ID, Match, Team } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { useCurrentUser, useMyNextMatches, useMyPendingActions, useMyTeam } from '@/store/selectors'
import { formatShortWhen, formatTime, plural } from '@/lib/format'
import { isLive, needsMyAction, sideOf } from '@/lib/match'
import { useNow } from '@/lib/hooks/useNow'

const ACTIVE: Match['status'][] = ['scheduled', 'checkin', 'ready', 'awaiting_confirmation', 'disputed']

const time = (m: Match) => (m.scheduledAt ? new Date(m.scheduledAt).getTime() : Number.POSITIVE_INFINITY)

export interface CenterTarget {
  /** Rota do botão central / FAB / CTA da sidebar. */
  to: string
  /** Nome acessível completo ("Partida: check-in aberto contra FNX, 2 pendências"). */
  label: string
  /** Pendências (badge). */
  pending: number
  /** Check-in aberto e ainda não feito: anel girando. */
  checkinOpen: boolean
  /** Partida pronta/ao vivo: ponto rose. */
  live: boolean
  /** Texto curto à direita do CTA da sidebar ("19:30", "Agora", "Check-in"). */
  hint: string | null
  match: Match | null
}

/**
 * Destino do botão "Partida" (DESIGN §4.2), por prioridade: partida que exige ação agora → pronta/ao vivo →
 * próxima agendada → campeonatos com inscrição aberta → login (visitante).
 */
export function useCenterTarget(): CenterTarget {
  const user = useCurrentUser()
  const team = useMyTeam()
  const pendingActions = useMyPendingActions()
  const nextMatches = useMyNextMatches()
  const matches = useApp((s) => s.db.matches)
  const teams = useApp((s) => s.db.teams)
  const now = useNow(30_000)
  const myTeamId = team?.id ?? null

  return useMemo<CenterTarget>(() => {
    const pending = pendingActions.length
    if (!user) {
      return { to: '/login', label: 'Partida: entre para ver suas partidas', pending: 0, checkinOpen: false, live: false, hint: null, match: null }
    }

    const byId = new Map<ID, Match>()
    for (const a of pendingActions) byId.set(a.match.id, a.match)
    for (const m of nextMatches) byId.set(m.id, m)
    // rede de segurança: as partidas ativas do time direto do banco
    if (myTeamId) {
      for (const m of Object.values(matches)) {
        if ((m.teamAId === myTeamId || m.teamBId === myTeamId) && ACTIVE.includes(m.status)) byId.set(m.id, m)
      }
    }
    const mine = [...byId.values()].filter((m) => !myTeamId || sideOf(m, myTeamId)).sort((a, b) => time(a) - time(b))

    const action = mine.find((m) => needsMyAction(m, myTeamId, now))
    const ready = mine.find((m) => m.status === 'ready')
    const upcoming = mine.find((m) => m.status === 'scheduled' || m.status === 'checkin')
    const other = mine.find((m) => m.status === 'awaiting_confirmation' || m.status === 'disputed')
    const target = action ?? ready ?? upcoming ?? other ?? null

    const checkinOpen = mine.some((m) => {
      const side = sideOf(m, myTeamId)
      return m.status === 'checkin' && !!side && !m.checkIn[side]
    })
    const live = mine.some((m) => m.status === 'ready')
    const pendingText = pending > 0 ? `, ${plural(pending, 'pendência', 'pendências')}` : ''

    if (!target) {
      return {
        to: '/campeonatos?status=registration',
        label: `Partida: nenhuma partida marcada, ver inscrições abertas${pendingText}`,
        pending,
        checkinOpen: false,
        live: false,
        hint: null,
        match: null,
      }
    }

    const side = sideOf(target, myTeamId)
    const oppId = side === 'A' ? target.teamBId : side === 'B' ? target.teamAId : null
    const opp: Team | undefined = oppId ? teams[oppId] : undefined
    const vs = opp ? ` contra ${opp.tag}` : ''
    let state: string
    let hint: string | null
    if (target.status === 'checkin' && side && !target.checkIn[side]) {
      state = 'check-in aberto'
      hint = 'Check-in'
    } else if (target.status === 'ready') {
      const liveNow = isLive(target, now)
      state = liveNow ? 'partida ao vivo' : 'sala pronta'
      hint = liveNow ? 'Agora' : target.scheduledAt ? formatTime(target.scheduledAt) : null
    } else if (target.status === 'awaiting_confirmation') {
      state = action === target ? 'confirme o placar' : 'aguardando confirmação'
      hint = action === target ? 'Confirmar' : null
    } else if (target.status === 'disputed') {
      state = 'placar em disputa'
      hint = 'Disputa'
    } else {
      state = target.scheduledAt ? formatShortWhen(target.scheduledAt, now).toLowerCase() : 'data a definir'
      hint = target.scheduledAt ? formatShortWhen(target.scheduledAt, now) : null
    }

    return {
      to: `/partidas/${target.id}`,
      label: `Partida: ${state}${vs}${pendingText}`,
      pending,
      checkinOpen,
      live,
      hint,
      match: target,
    }
  }, [user, myTeamId, pendingActions, nextMatches, matches, teams, now])
}
