import type { ID } from './types'

/** Gera ids com prefixo ("u", "t", "tn", "st", "m", "n"...): `prefix_xxxx`. */
export type IdFactory = (prefix: string) => ID

let runtimeCounter = 0

/**
 * Ids únicos em tempo de execução: tempo (base 36) + contador + aleatório.
 * Nunca colidem com os ids sequenciais do seed de demonstração.
 */
export function createIdFactory(random: () => number = Math.random): IdFactory {
  return (prefix) => {
    runtimeCounter = (runtimeCounter + 1) % 46656
    const time = Date.now().toString(36)
    const count = runtimeCounter.toString(36).padStart(3, '0')
    const rand = Math.floor(random() * 46656)
      .toString(36)
      .padStart(3, '0')
    return `${prefix}_${time}${count}${rand}`
  }
}

/** Ids determinísticos e curtos (`n_1`, `n_2`...), usados pelo seed e pelos testes. */
export function createSequentialIdFactory(namespace = ''): IdFactory {
  const counters = new Map<string, number>()
  return (prefix) => {
    const n = (counters.get(prefix) ?? 0) + 1
    counters.set(prefix, n)
    return `${prefix}_${namespace}${n.toString(36)}`
  }
}

/** "Copa Arena #3 — Sudeste" → "copa-arena-3-sudeste". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
}
