import { useEffect, useRef } from 'react'

/**
 * Spotlight de borda (DESIGN §5.2): um único listener no grid pai (`.spotlight-group`) atualiza `--mx/--my`
 * dos filhos `.spotlight`. Só com ponteiro fino.
 */
export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const root = ref.current
    if (!root || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        root.querySelectorAll<HTMLElement>('.spotlight').forEach((el) => {
          const r = el.getBoundingClientRect()
          el.style.setProperty('--mx', `${e.clientX - r.left}px`)
          el.style.setProperty('--my', `${e.clientY - r.top}px`)
        })
      })
    }
    root.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      root.removeEventListener('pointermove', onMove)
    }
  }, [])
  return ref
}
