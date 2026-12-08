import { useMemo } from 'react'
import type { ID } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { useFreeAgentPosts, useRanking } from '@/store/selectors'

/** Títulos (1º lugar em campeonato finalizado e não apagado) por time. */
export function useTitleCounts(): Record<ID, number> {
  const tournaments = useApp((s) => s.db.tournaments)
  return useMemo(() => {
    const out: Record<ID, number> = {}
    for (const t of Object.values(tournaments)) {
      if (t.deletedAt || t.status !== 'finished') continue
      const champ = t.championTeamId ?? t.placements?.find((p) => p.placement === 1)?.teamId
      if (champ) out[champ] = (out[champ] ?? 0) + 1
    }
    return out
  }, [tournaments])
}

/** Linha do ranking (temporada padrão) por time. */
export function useRankingByTeam() {
  const rows = useRanking()
  return useMemo(() => Object.fromEntries(rows.map((r) => [r.teamId, r])), [rows])
}

/** Times com anúncio "procurando jogadores" ativo. */
export function useRecruitingTeamIds(): Set<ID> {
  const posts = useFreeAgentPosts({ kind: 'lfp' })
  return useMemo(() => new Set(posts.map((p) => p.teamId).filter((id): id is ID => !!id)), [posts])
}
