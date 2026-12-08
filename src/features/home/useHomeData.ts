import { useMemo } from 'react'
import type { ID, StageFormat, Team } from '@/domain/types'
import type { CalendarEvent } from '@/components/shared'
import type { CalendarItem, CalendarItemKind } from '@/store'
import { useApp } from '@/store'
import type { Tone } from '@/lib/tones'

/** Formatos dos estágios por campeonato, na ordem. */
export function useStageFormats(): Record<ID, StageFormat[]> {
  const stages = useApp((s) => s.db.stages)
  return useMemo(() => {
    const map: Record<ID, { order: number; format: StageFormat }[]> = {}
    for (const st of Object.values(stages)) (map[st.tournamentId] ??= []).push({ order: st.order, format: st.format })
    const out: Record<ID, StageFormat[]> = {}
    for (const [k, list] of Object.entries(map)) out[k] = list.sort((a, b) => a.order - b.order).map((x) => x.format)
    return out
  }, [stages])
}

/** Times inscritos (aprovados + pendentes) por campeonato. */
export function useRegisteredCounts(): Record<ID, number> {
  const registrations = useApp((s) => s.db.registrations)
  return useMemo(() => {
    const out: Record<ID, number> = {}
    for (const r of Object.values(registrations)) {
      if (r.status === 'approved' || r.status === 'pending') out[r.tournamentId] = (out[r.tournamentId] ?? 0) + 1
    }
    return out
  }, [registrations])
}

const kindMeta: Record<CalendarItemKind, { label: string; tone: Tone }> = {
  match: { label: 'Partida', tone: 'brand' },
  checkin: { label: 'Check-in', tone: 'pending' },
  registration_opens: { label: 'Inscrições', tone: 'success' },
  registration_closes: { label: 'Prazo', tone: 'live' },
  tournament_start: { label: 'Início', tone: 'info' },
}

export function toCalendarEvents(items: CalendarItem[]): CalendarEvent[] {
  return items.map((it) => ({
    id: it.id,
    at: it.at,
    title: it.title,
    meta: it.meta,
    kind: kindMeta[it.kind].label,
    tone: kindMeta[it.kind].tone,
    to: it.href,
  }))
}

export function greeting(now: number): string {
  const h = new Date(now).getHours()
  if (h < 5) return 'Boa noite'
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
export function formatHeroDate(now: number): string {
  const s = longDate.format(new Date(now))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const teamLite = (t: Team | undefined) => (t ? { id: t.id, name: t.name, tag: t.tag, color: t.color, logoUrl: t.logoUrl, elo: t.elo } : null)
