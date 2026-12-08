import { useEffect, useRef, useSyncExternalStore } from 'react'

/**
 * Relógio único (DESIGN §5.12): um `setTimeout` por intervalo para o app inteiro, alinhado ao segundo/minuto,
 * pausado com a aba oculta. Nunca crie um intervalo por componente.
 */
type Clock = { listeners: Set<() => void>; timer: ReturnType<typeof setTimeout> | null }
const clocks = new Map<number, Clock>()

function clockFor(ms: number): Clock {
  let c = clocks.get(ms)
  if (!c) {
    c = { listeners: new Set(), timer: null }
    clocks.set(ms, c)
  }
  return c
}

const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'

function schedule(ms: number) {
  const c = clockFor(ms)
  if (c.timer || c.listeners.size === 0 || isHidden()) return
  const delay = ms - (Date.now() % ms) + 5
  c.timer = setTimeout(() => {
    c.timer = null
    c.listeners.forEach((l) => l())
    schedule(ms)
  }, delay)
}

function stop(ms: number) {
  const c = clockFor(ms)
  if (c.timer) clearTimeout(c.timer)
  c.timer = null
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    for (const [ms, c] of clocks) {
      if (isHidden()) stop(ms)
      else {
        c.listeners.forEach((l) => l())
        schedule(ms)
      }
    }
  })
}

function subscribe(ms: number, cb: () => void) {
  const c = clockFor(ms)
  c.listeners.add(cb)
  schedule(ms)
  return () => {
    c.listeners.delete(cb)
    if (c.listeners.size === 0) stop(ms)
  }
}

/** Funções estáveis por intervalo: o `useSyncExternalStore` não reassina o relógio a cada render. */
const bindings = new Map<number, { subscribe: (cb: () => void) => () => void; snapshot: () => number }>()

function bindingFor(ms: number) {
  let b = bindings.get(ms)
  if (!b) {
    b = { subscribe: (cb) => subscribe(ms, cb), snapshot: () => Math.floor(Date.now() / ms) * ms }
    bindings.set(ms, b)
  }
  return b
}

/** "Agora" (ms) quantizado no intervalo: 1000 para contagens, 30000/60000 para tempos relativos. */
export function useNow(intervalMs: number = 1000): number {
  const { subscribe: sub, snapshot } = bindingFor(intervalMs)
  return useSyncExternalStore(sub, snapshot, snapshot)
}

/** `setInterval` declarativo (null pausa). */
export function useInterval(callback: () => void, delayMs: number | null) {
  const saved = useRef(callback)
  useEffect(() => {
    saved.current = callback
  }, [callback])
  useEffect(() => {
    if (delayMs == null) return
    const id = setInterval(() => saved.current(), delayMs)
    return () => clearInterval(id)
  }, [delayMs])
}
