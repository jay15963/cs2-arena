import type { Result } from '@/domain/result'
import { useApp } from '@/store/useApp'

/** Mostra o toast de sucesso/erro de uma ação do store e devolve se deu certo. */
export function notify(result: Result<unknown>, successTitle: string, successDescription?: string): boolean {
  const { toast } = useApp.getState()
  if (result.ok) toast({ kind: 'success', title: successTitle, description: successDescription })
  else toast({ kind: 'error', title: 'Não foi possível concluir', description: result.error })
  return result.ok
}

/** ISO → valor de `<input type="datetime-local">` no fuso local. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Valor de `datetime-local` → ISO (ou null se inválido). */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Idade em horas/dias ("há 3 h"). */
export function ageLabel(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime())
  const min = Math.floor(diff / 60_000)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 48) return `${h} h`
  return `${Math.floor(h / 24)} d`
}
