/**
 * Helpers de cor para logos e avatares gerados (DESIGN §5.5) e banners (§2.7).
 * Cores de usuário nunca pintam grandes áreas cruas: entram em logos pequenos ou misturadas com o fundo.
 */

export const APP_BG = '#0A0B0F'

/** Hash determinístico (FNV-1a 32 bits). */
export function hashString(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Matiz 0–359 estável para um texto (avatar de quem não tem `avatarHue`). */
export function hueFromString(input: string): number {
  return hashString(input) % 360
}

/** Normaliza "#abc", "abc", "#AABBCC" → "#aabbcc". Retorna null se inválido. */
export function normalizeHex(input: string | null | undefined): string | null {
  if (!input) return null
  let h = input.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(h)) return null
  return `#${h.toLowerCase()}`
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = (normalizeHex(hex) ?? '#808080').slice(1)
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Luminância relativa WCAG 2.x. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

/** Texto (#FFFFFF ou #0A0B0F) com maior contraste sobre a cor dada. */
export function readableTextOn(hex: string): '#FFFFFF' | '#0A0B0F' {
  return contrastRatio(hex, '#FFFFFF') >= contrastRatio(hex, APP_BG) ? '#FFFFFF' : '#0A0B0F'
}

/** Mistura linear em sRGB (fallback de `color-mix` para SVG). `amount` = peso de `a` (0–1). */
export function mixHex(a: string, b: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  const t = Math.min(1, Math.max(0, amount))
  return rgbToHex(r1 * t + r2 * (1 - t), g1 * t + g2 * (1 - t), b1 * t + b2 * (1 - t))
}

/** Paleta de cores agradáveis sobre o tema escuro, para gerar cores de time quando faltar. */
const TEAM_PALETTE = [
  '#E8590C', '#F59F00', '#2F9E44', '#0CA678', '#1098AD', '#1C7ED6', '#4263EB', '#7048E8',
  '#AE3EC9', '#D6336C', '#E03131', '#5C940D', '#0B7285', '#364FC7', '#862E9C', '#C2255C',
]

/** Cor estável para um texto (tag ou nome), quando o dado não traz uma cor válida. */
export function colorFromString(input: string): string {
  return TEAM_PALETTE[hashString(input) % TEAM_PALETTE.length] ?? '#1C7ED6'
}

/** Garante uma cor de time válida (usa a cor do dado ou gera uma pelo texto). */
export function teamColor(color: string | null | undefined, seed: string): string {
  return normalizeHex(color) ?? colorFromString(seed)
}

/** Cores do avatar gerado de jogador (≥ 5,9:1 em qualquer matiz). */
export function avatarColors(hue: number): { background: string; color: string } {
  const h = ((Math.round(hue) % 360) + 360) % 360
  return { background: `hsl(${h} 45% 26%)`, color: `hsl(${h} 85% 82%)` }
}
