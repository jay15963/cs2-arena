import type { ID, Stage, StageGroup } from '../types'

export function nextPowerOfTwo(n: number): number {
  let p = 1
  while (p < n) p *= 2
  return p
}

export function isPowerOfTwo(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && (n & (n - 1)) === 0
}

/**
 * Ordem padrão de seeds numa chave de tamanho potência de 2 (para `n` times, usa a próxima potência).
 * Pares consecutivos se enfrentam na 1ª rodada: `seedOrder(8)` → [1, 8, 4, 5, 2, 7, 3, 6]
 * (1×8, 4×5, 2×7, 3×6). Seeds maiores que `n` são byes.
 */
export function seedOrder(n: number): number[] {
  const size = nextPowerOfTwo(Math.max(1, n))
  let order = [1]
  while (order.length < size) {
    const length = order.length * 2
    const next: number[] = []
    for (const seed of order) next.push(seed, length + 1 - seed)
    order = next
  }
  return order
}

/** "A", "B", ... "Z", "AA"... */
export function groupLetter(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export function groupName(index: number): string {
  return `Grupo ${groupLetter(index)}`
}

/**
 * Distribui itens em grupos em serpentina: 1→A, 2→B, 3→C, 4→D, 5→D, 6→C, 7→B, 8→A...
 * Mantém os grupos equilibrados em força quando a lista está em ordem de seed.
 */
export function snakeDistribute<T>(items: readonly T[], groupCount: number): T[][] {
  const count = Math.max(1, Math.floor(groupCount))
  const groups: T[][] = Array.from({ length: count }, () => [])
  items.forEach((item, i) => {
    const row = Math.floor(i / count)
    const col = i % count
    const target = row % 2 === 0 ? col : count - 1 - col
    ;(groups[target] as T[]).push(item)
  })
  return groups
}

export function stageKey(stageId: ID): string {
  return stageId.startsWith('st_') ? stageId.slice(3) : stageId
}

/** Grupos de um estágio (round robin / GSL) com seeding em serpentina. */
export function buildGroups(stage: Pick<Stage, 'id'>, orderedTeamIds: readonly ID[], groupCount: number): StageGroup[] {
  const key = stageKey(stage.id)
  return snakeDistribute(orderedTeamIds, groupCount).map((teamIds, i) => ({
    id: `grp_${key}_${groupLetter(i).toLowerCase()}`,
    name: groupName(i),
    teamIds,
  }))
}

/**
 * Ordem de seeds para o estágio seguinte a partir das classificações por grupo, cruzando grupos:
 * com 4 grupos e 2 classificados → [1ºA, 1ºB, 1ºC, 1ºD, 2ºC, 2ºD, 2ºA, 2ºB], que na chave padrão
 * gera 1ºA×2ºB, 1ºD×2ºC, 1ºB×2ºA, 1ºC×2ºD — times do mesmo grupo só se reencontram na final.
 * Com número ímpar de grupos (ou mais classificados por grupo), a ordem de cada faixa (2ºs, 3ºs...) é
 * escolhida para adiar ao máximo o reencontro de times do mesmo grupo na chave.
 */
export function crossGroupSeeding(rankedPerGroup: readonly (readonly ID[])[], perGroup: number): ID[] {
  const G = rankedPerGroup.length
  const N = Math.max(0, perGroup)
  if (G === 0 || N === 0) return []
  const total = G * N
  // grupo de origem de cada seed (índice do slot)
  const slotGroup: number[] = new Array(total).fill(-1)
  const slotRank: number[] = new Array(total).fill(-1)
  const partner = (i: number): number => {
    if (G === 1) return 0
    if (G % 2 === 0) return i ^ 1
    return (i + 1) % G
  }
  for (let p = 0; p < N; p++) {
    const mirrored = N - 1 - p
    for (let i = 0; i < G; i++) {
      const [slot, group] = p <= mirrored ? [p * G + i, i] : [total - 1 - (mirrored * G + i), partner(i)]
      slotGroup[slot] = group
      slotRank[slot] = p
    }
  }
  if (G > 1 && N > 1) improveCrossSeeding(slotGroup, G, N)
  const out: ID[] = []
  for (let slot = 0; slot < total; slot++) {
    const id = rankedPerGroup[slotGroup[slot] as number]?.[slotRank[slot] as number]
    if (id) out.push(id)
  }
  return out
}

/**
 * Reordena os grupos dentro de cada faixa de seeds (do 2º colocado em diante) para maximizar a rodada
 * em que um time pode reencontrar alguém do próprio grupo: primeiro o pior caso, depois a soma. Só
 * troca a ordem padrão quando a nova é estritamente melhor.
 */
function improveCrossSeeding(slotGroup: number[], G: number, N: number): void {
  const total = G * N
  const order = seedOrder(total)
  const pos: number[] = []
  order.forEach((seed, index) => (pos[seed - 1] = index))
  const meetRound = (a: number, b: number) => Math.floor(Math.log2((pos[a] as number) ^ (pos[b] as number))) + 1
  for (let p = 1; p < N; p++) {
    const block = Array.from({ length: G }, (_, k) => p * G + k)
    const earlier = (group: number) => {
      const out: number[] = []
      for (let s = 0; s < p * G; s++) if (slotGroup[s] === group) out.push(s)
      return out
    }
    const previous = Array.from({ length: G }, (_, g) => earlier(g))
    const score = (assign: readonly number[]): [number, number] => {
      let worst = Number.POSITIVE_INFINITY
      let sum = 0
      assign.forEach((group, k) => {
        const slot = block[k] as number
        let m = Number.POSITIVE_INFINITY
        for (const s of previous[group] as number[]) m = Math.min(m, meetRound(slot, s))
        if (!Number.isFinite(m)) m = 99
        worst = Math.min(worst, m)
        sum += m
      })
      return [worst, sum]
    }
    const better = (a: [number, number], b: [number, number]) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])
    let best = block.map((slot) => slotGroup[slot] as number)
    let bestScore = score(best)
    if (G <= 7) {
      const groups = [...best]
      const permute = (k: number) => {
        if (k === groups.length) {
          const sc = score(groups)
          if (better(sc, bestScore)) {
            bestScore = sc
            best = [...groups]
          }
          return
        }
        for (let i = k; i < groups.length; i++) {
          ;[groups[k], groups[i]] = [groups[i] as number, groups[k] as number]
          permute(k + 1)
          ;[groups[k], groups[i]] = [groups[i] as number, groups[k] as number]
        }
      }
      permute(0)
    } else {
      let improved = true
      for (let guard = 0; improved && guard < 200; guard++) {
        improved = false
        for (let a = 0; a < G && !improved; a++) {
          for (let b = a + 1; b < G && !improved; b++) {
            const next = [...best]
            ;[next[a], next[b]] = [next[b] as number, next[a] as number]
            const sc = score(next)
            if (better(sc, bestScore)) {
              best = next
              bestScore = sc
              improved = true
            }
          }
        }
      }
    }
    best.forEach((group, k) => (slotGroup[block[k] as number] = group))
  }
}
