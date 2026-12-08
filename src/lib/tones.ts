/**
 * Tons semânticos (DESIGN §2.6). Strings COMPLETAS para o Tailwind detectar: nunca monte `bg-${cor}/14`.
 * Receita: fundo a 14%, texto na `-fg`, anel interno de 1px a 25–30%.
 */
export const tone = {
  neutral: 'bg-white/6 text-neutral-fg ring-1 ring-inset ring-white/10',
  brand: 'bg-brand/14 text-brand-soft ring-1 ring-inset ring-brand/30',
  pending: 'bg-pending/14 text-pending-fg ring-1 ring-inset ring-pending/30',
  win: 'bg-win/14 text-win-fg ring-1 ring-inset ring-win/25',
  loss: 'bg-loss/14 text-loss-fg ring-1 ring-inset ring-loss/25',
  draw: 'bg-draw/14 text-draw-fg ring-1 ring-inset ring-draw/25',
  live: 'bg-live/14 text-live-fg ring-1 ring-inset ring-live/30',
  dispute: 'bg-dispute/14 text-dispute-fg ring-1 ring-inset ring-dispute/30',
  info: 'bg-info/14 text-info-fg ring-1 ring-inset ring-info/25',
  success: 'bg-success/14 text-success-fg ring-1 ring-inset ring-success/25',
  highlight: 'bg-highlight/14 text-highlight-fg ring-1 ring-inset ring-highlight/25',
  admin: 'bg-admin/14 text-admin-fg ring-1 ring-inset ring-admin/25',
} as const
export type Tone = keyof typeof tone

/** Variantes sólidas (poucas, para ênfase máxima). */
export const solid = {
  brand: 'bg-brand text-brand-ink',
  live: 'bg-live-solid text-white',
  win: 'bg-win text-win-ink',
  danger: 'bg-danger text-white',
} as const
export type SolidTone = keyof typeof solid

/** "Pendente" de contorno (aguardando o outro time). */
export const outline = {
  pending: 'bg-transparent text-pending-fg ring-1 ring-inset ring-pending/50',
} as const

/** Cor base sólida do tom (pontos, barras de status, marcadores). */
export const toneBg: Record<Tone, string> = {
  neutral: 'bg-neutral',
  brand: 'bg-brand',
  pending: 'bg-pending',
  win: 'bg-win',
  loss: 'bg-loss',
  draw: 'bg-draw',
  live: 'bg-live',
  dispute: 'bg-dispute',
  info: 'bg-info',
  success: 'bg-success',
  highlight: 'bg-highlight',
  admin: 'bg-admin',
}

/** Texto do tom sobre fundo escuro (`-fg`). */
export const toneText: Record<Tone, string> = {
  neutral: 'text-neutral-fg',
  brand: 'text-brand-soft',
  pending: 'text-pending-fg',
  win: 'text-win-fg',
  loss: 'text-loss-fg',
  draw: 'text-draw-fg',
  live: 'text-live-fg',
  dispute: 'text-dispute-fg',
  info: 'text-info-fg',
  success: 'text-success-fg',
  highlight: 'text-highlight-fg',
  admin: 'text-admin-fg',
}

/** Prioridade para escolher "o tom mais importante" de um conjunto (calendário, pontos de dia). */
export const tonePriority: Tone[] = [
  'pending',
  'live',
  'dispute',
  'admin',
  'info',
  'highlight',
  'success',
  'brand',
  'win',
  'loss',
  'draw',
  'neutral',
]

export function strongestTone(tones: Tone[]): Tone | null {
  for (const t of tonePriority) if (tones.includes(t)) return t
  return null
}
