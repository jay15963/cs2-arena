import type { ISODate } from './types'

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

export type DateLike = Date | ISODate | number

export function toMs(value: DateLike): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Date.parse(value)
  return value.getTime()
}

export function toIso(value: DateLike): ISODate {
  return new Date(toMs(value)).toISOString()
}

export function addMinutes(value: DateLike, minutes: number): Date {
  return new Date(toMs(value) + minutes * MINUTE)
}

/** Arredonda para cima no próximo múltiplo de `minutes` (ex.: 20:07 → 20:10). */
export function roundUpMinutes(value: DateLike, minutes: number): Date {
  const step = minutes * MINUTE
  return new Date(Math.ceil(toMs(value) / step) * step)
}

export function maxDate(...values: DateLike[]): Date {
  return new Date(Math.max(...values.map(toMs)))
}
