/**
 * Junta classes condicionais. Sem tailwind-merge de propósito (DESIGN §5.2): quem vence é a ordem no CSS gerado,
 * então nunca passe duas classes do mesmo grupo (`p-4` + `p-0`). Componentes escolhem variantes completas.
 * Esconder por breakpoint: use `max-md:hidden` em vez de `hidden md:…` — no CSS gerado `.hidden` vem antes de
 * `.inline-flex`/`.inline-grid` (base de Button/IconButton) e perderia para elas.
 */
export type ClassValue = string | number | null | undefined | false | ClassValue[] | { [cls: string]: unknown }

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = []
  const push = (v: ClassValue) => {
    if (!v && v !== 0) return
    if (typeof v === 'string' || typeof v === 'number') {
      out.push(String(v))
    } else if (Array.isArray(v)) {
      v.forEach(push)
    } else if (typeof v === 'object') {
      for (const [k, on] of Object.entries(v)) if (on) out.push(k)
    }
  }
  inputs.forEach(push)
  return out.join(' ')
}
