import { cn } from '@/lib/cn'
import { solid, tone } from '@/lib/tones'
import { formatList } from '@/lib/format'

export type FormResult = 'W' | 'L' | 'D' | 'WO'

const label: Record<FormResult, string> = { W: 'V', L: 'D', D: 'E', WO: 'WO' }
const spoken: Record<FormResult, string> = { W: 'vitória', L: 'derrota', D: 'empate', WO: 'W.O.' }
const style: Record<FormResult, string> = {
  W: solid.win,
  L: 'bg-loss/20 text-loss-fg',
  D: tone.draw,
  WO: tone.neutral,
}

/** Forma recente (5 jogos, mais recente primeiro): quadrados V/D/E/WO + texto para leitor de tela. */
export function FormTracker({ results, max = 5, className }: { results: FormResult[]; max?: number; className?: string }) {
  const shown = results.slice(0, max)
  if (shown.length === 0) return <span className={cn('text-xs text-fg-subtle', className)}>Sem jogos</span>
  return (
    <span className={cn('inline-flex gap-1', className)}>
      <span className="sr-only">
        Últimas {shown.length}: {formatList(shown.map((r) => spoken[r]))}
      </span>
      {shown.map((r, i) => (
        <span
          key={i}
          aria-hidden
          className={cn('grid size-6 place-items-center rounded-md text-3xs font-bold forced-colors:border', style[r])}
        >
          {label[r]}
        </span>
      ))}
    </span>
  )
}

const barColor: Record<FormResult, string> = { W: 'bg-win', L: 'bg-loss', D: 'bg-draw', WO: 'bg-neutral' }

/** Barra de forma (até 20 jogos). Cada segmento tem `title` ("vs KRV · 13–9 · 12/12"). */
export function FormBar({
  items,
  className,
}: {
  items: { result: FormResult; title?: string }[]
  className?: string
}) {
  const shown = items.slice(0, 20)
  if (shown.length === 0) return null
  const wins = shown.filter((i) => i.result === 'W').length
  return (
    <div className={className}>
      <span className="sr-only">
        {wins} vitórias em {shown.length} jogos
      </span>
      <div aria-hidden className="flex h-2 w-full gap-px overflow-hidden rounded-full">
        {shown.map((it, i) => (
          <span key={i} title={it.title} className={cn('flex-1', barColor[it.result])} />
        ))}
      </div>
    </div>
  )
}
