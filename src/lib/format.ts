/**
 * Formatação pt-BR (DESIGN §10.3). Toda data e número exibidos passam por aqui — nada montado à mão.
 * Datas chegam como ISO-8601 (UTC) e são exibidas no fuso do aparelho.
 */

const LOCALE = 'pt-BR'

type DateInput = string | number | Date

export function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value)
}

const isValid = (d: Date) => !Number.isNaN(d.getTime())

/* ───────── Intl cacheados ───────── */

const dtf = {
  weekdayShort: new Intl.DateTimeFormat(LOCALE, { weekday: 'short' }),
  weekdayLong: new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }),
  dayMonth: new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit' }),
  dayMonthYear: new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }),
  time: new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  monthShort: new Intl.DateTimeFormat(LOCALE, { month: 'short' }),
  monthLong: new Intl.DateTimeFormat(LOCALE, { month: 'long' }),
  dayLongMonth: new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' }),
  full: new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
}

const nf = new Intl.NumberFormat(LOCALE)
const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto', style: 'short' })

const stripDot = (s: string) => s.replace(/\.$/, '').replace(/\.\s/g, ' ')
const capitalize = (s: string) => (s ? s.charAt(0).toLocaleUpperCase(LOCALE) + s.slice(1) : s)

/* ───────── Peças ───────── */

/** "Ter" */
export function formatWeekdayShort(value: DateInput): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  return capitalize(stripDot(dtf.weekdayShort.format(d)))
}

/** "terça-feira" */
export function formatWeekdayLong(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? dtf.weekdayLong.format(d) : ''
}

/** "20:00" (24h, sempre HH:mm) */
export function formatTime(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? dtf.time.format(d) : ''
}

/** "05/05" */
export function formatDateShort(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? dtf.dayMonth.format(d) : ''
}

/** "05/05/2026" */
export function formatDateNumeric(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? dtf.dayMonthYear.format(d) : ''
}

/** "dez" (minúsculo, sem ponto) */
export function formatMonthShort(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? stripDot(dtf.monthShort.format(d)).toLocaleLowerCase(LOCALE) : ''
}

/** "Dezembro 2026" */
export function formatMonthYear(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? `${capitalize(dtf.monthLong.format(d))} ${d.getFullYear()}` : ''
}

/* ───────── Combinações do design ───────── */

/** Data e hora de partida: "Ter, 05/05 · 20:00" */
export function formatMatchDateTime(value: DateInput): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  return `${formatWeekdayShort(d)}, ${formatDateShort(d)} · ${formatTime(d)}`
}

/** Dia sem hora: "Ter, 05/05" */
export function formatWeekdayDate(value: DateInput): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  return `${formatWeekdayShort(d)}, ${formatDateShort(d)}`
}

/** Data por extenso curta (títulos, timeline): "14 dez 2026" */
export function formatDateLong(value: DateInput): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  return `${d.getDate()} ${formatMonthShort(d)} ${d.getFullYear()}`
}

/** Overline de card (a caixa alta vem do CSS): "Sáb, 14 dez · 20:00" */
export function formatOverlineDate(value: DateInput, withTime = true): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  const base = `${formatWeekdayShort(d)}, ${d.getDate()} ${formatMonthShort(d)}`
  return withTime ? `${base} · ${formatTime(d)}` : base
}

/** Para leitores de tela: "sábado, 14 de dezembro de 2026" */
export function formatDateAccessible(value: DateInput): string {
  const d = toDate(value)
  return isValid(d) ? dtf.full.format(d) : ''
}

/** Para leitores de tela: "sábado, 14 de dezembro, às 20:00" */
export function formatDateTimeAccessible(value: DateInput): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  return `${dtf.weekdayLong.format(d)}, ${dtf.dayLongMonth.format(d)}, às ${formatTime(d)}`
}

/* ───────── Dias e calendário ───────── */

export function startOfDay(value: DateInput): Date {
  const d = new Date(toDate(value))
  d.setHours(0, 0, 0, 0)
  return d
}

export function addDays(value: DateInput, days: number): Date {
  const d = new Date(toDate(value))
  d.setDate(d.getDate() + days)
  return d
}

export function addMonths(value: DateInput, months: number): Date {
  const d = new Date(toDate(value))
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const max = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, max))
  return d
}

export function isSameDay(a: DateInput, b: DateInput): boolean {
  const x = toDate(a)
  const y = toDate(b)
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate()
}

export function isSameMonth(a: DateInput, b: DateInput): boolean {
  const x = toDate(a)
  const y = toDate(b)
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth()
}

/** Semana começa no domingo (DESIGN §5.19). */
export function startOfWeek(value: DateInput): Date {
  const d = startOfDay(value)
  d.setDate(d.getDate() - d.getDay())
  return d
}

export function startOfMonth(value: DateInput): Date {
  const d = startOfDay(value)
  d.setDate(1)
  return d
}

/** Chave local "AAAA-MM-DD" para agrupar eventos por dia. */
export function dayKey(value: DateInput): string {
  const d = toDate(value)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Diferença em dias de calendário (b − a). */
export function diffCalendarDays(a: DateInput, b: DateInput): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 864e5)
}

/** Cabeçalho de grupo por dia: "Hoje", "Amanhã", "Ontem" ou "Sáb, 14/12". */
export function formatDayHeading(value: DateInput, now: DateInput = Date.now()): string {
  const diff = diffCalendarDays(now, value)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  return formatWeekdayDate(value)
}

/** "Hoje 20:00", "Amanhã 18:00", "Sáb 21:00" ou "14/12" (legendas curtas: carrossel, células). */
export function formatShortWhen(value: DateInput, now: DateInput = Date.now()): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  const diff = diffCalendarDays(now, d)
  if (diff === 0) return `Hoje ${formatTime(d)}`
  if (diff === 1) return `Amanhã ${formatTime(d)}`
  if (diff === -1) return `Ontem ${formatTime(d)}`
  if (Math.abs(diff) < 7) return `${formatWeekdayShort(d)} ${formatTime(d)}`
  return formatDateShort(d)
}

export type RelativeGroup = 'today' | 'yesterday' | 'week' | 'older'
export const relativeGroupLabel: Record<RelativeGroup, string> = {
  today: 'Hoje',
  yesterday: 'Ontem',
  week: 'Esta semana',
  older: 'Antes',
}

/** Agrupamento de notificações: Hoje · Ontem · Esta semana · Antes. */
export function relativeGroup(value: DateInput, now: DateInput = Date.now()): RelativeGroup {
  const diff = diffCalendarDays(value, now)
  if (diff <= 0) return 'today'
  if (diff === 1) return 'yesterday'
  if (diff < 7) return 'week'
  return 'older'
}

/* ───────── Relativo e contagem regressiva ───────── */

/** "agora" · "há 5 min" · "há 2 h" · "ontem" · "há 3 dias" · (mais de 7 dias) "14/12". Também futuro: "em 5 min". */
export function formatRelative(value: DateInput, now: DateInput = Date.now()): string {
  const d = toDate(value)
  if (!isValid(d)) return ''
  const diffMs = d.getTime() - toDate(now).getTime()
  const abs = Math.abs(diffMs)
  if (abs < 45_000) return 'agora'
  if (abs < 3_600_000) return stripDot(rtf.format(Math.round(diffMs / 60_000), 'minute'))
  if (abs < 86_400_000 && isSameDay(d, now)) return stripDot(rtf.format(Math.round(diffMs / 3_600_000), 'hour'))
  const days = diffCalendarDays(now, d)
  if (Math.abs(days) <= 7) {
    if (days === 0) return stripDot(rtf.format(Math.round(diffMs / 3_600_000), 'hour'))
    return stripDot(rtf.format(days, 'day'))
  }
  return formatDateShort(d)
}

export interface CountdownParts {
  total: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function countdownParts(msRemaining: number): CountdownParts {
  const total = Math.max(0, Math.floor(msRemaining / 1000))
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** "2d 04h" · "3h 12m" · "12m 30s" · "45s" · "Encerrado" (DESIGN §5.12). */
export function formatCountdown(msRemaining: number, endedLabel = 'Encerrado'): string {
  if (msRemaining <= 0) return endedLabel
  const p = countdownParts(msRemaining)
  if (p.days >= 1) return `${p.days}d ${pad2(p.hours)}h`
  if (p.hours >= 1) return `${p.hours}h ${pad2(p.minutes)}m`
  if (p.minutes >= 1) return `${p.minutes}m ${pad2(p.seconds)}s`
  return `${p.seconds}s`
}

/** Versão para leitor de tela: "12 minutos e 30 segundos". */
export function formatCountdownAccessible(msRemaining: number): string {
  if (msRemaining <= 0) return 'encerrado'
  const p = countdownParts(msRemaining)
  const parts: string[] = []
  if (p.days) parts.push(plural(p.days, 'dia', 'dias'))
  if (p.hours) parts.push(plural(p.hours, 'hora', 'horas'))
  if (p.minutes && p.days === 0) parts.push(plural(p.minutes, 'minuto', 'minutos'))
  if (p.days === 0 && p.hours === 0) parts.push(plural(p.seconds, 'segundo', 'segundos'))
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : (parts[0] ?? '')
}

/* ───────── Números ───────── */

/** "1.120" · "12.500" */
export function formatNumber(n: number): string {
  return nf.format(n)
}

/** "62,5%" — recebe a razão (0.625). */
export function formatPercent(ratio: number, fractionDigits = 1): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  }).format(ratio)
}

/** "R$ 500,00" (ou "R$ 2.000" com `compact`). */
export function formatCurrency(value: number, { compact = false }: { compact?: boolean } = {}): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 0 : 2,
  }).format(value)
}

/** "1º" */
export function formatOrdinal(n: number): string {
  return `${n}º`
}

/** Faixa de colocação: "1º" · "3º–4º" */
export function formatPlacementRange(from: number, to: number): string {
  return from === to ? formatOrdinal(from) : `${formatOrdinal(from)}–${formatOrdinal(to)}`
}

/** Placar com meia-risca: "13–9" */
export function formatScore(a: number | null | undefined, b: number | null | undefined): string {
  if (a == null || b == null) return '–'
  return `${a}–${b}`
}

/** Variação: "▲ 2" · "▼ 1" · "–" */
export function formatDelta(delta: number | null | undefined): string {
  if (!delta) return '–'
  return delta > 0 ? `▲ ${formatNumber(delta)}` : `▼ ${formatNumber(Math.abs(delta))}`
}

/** Variação com sinal: "+24" · "−12" · "0" (Elo) */
export function formatSigned(delta: number): string {
  if (delta > 0) return `+${formatNumber(delta)}`
  if (delta < 0) return `−${formatNumber(Math.abs(delta))}`
  return '0'
}

/** Recorde: "14V 6D" ou "14V 2E 6D" */
export function formatRecord(wins: number, losses: number, draws = 0): string {
  return draws > 0 ? `${wins}V ${draws}E ${losses}D` : `${wins}V ${losses}D`
}

/** "MD3" */
export function formatBestOf(bestOf: number): string {
  return `MD${bestOf}`
}

/**
 * Plural pt-BR: plural(1, 'time', 'times') → "1 time"; plural(0, 'partida', 'partidas') → "0 partidas".
 * (Em pt-BR o CLDR trata 0 como singular; a interface usa "0 partidas", como no design.)
 */
export function plural(n: number, singular: string, pluralForm: string, { withNumber = true } = {}): string {
  const word = Math.abs(n) === 1 ? singular : pluralForm
  return withNumber ? `${formatNumber(n)} ${word}` : word
}

/** Lista natural: ["A", "B", "C"] → "A, B e C" */
export function formatList(items: string[]): string {
  return new Intl.ListFormat(LOCALE, { style: 'long', type: 'conjunction' }).format(items)
}

/** Iniciais/abreviação segura: os 2 primeiros caracteres alfanuméricos em maiúsculas. */
export function initials(text: string, count = 2): string {
  const chars = Array.from(text.normalize('NFKD').replace(/[̀-ͯ]/g, '')).filter((c) => /[\p{L}\p{N}]/u.test(c))
  return chars.slice(0, count).join('').toLocaleUpperCase(LOCALE) || '?'
}
