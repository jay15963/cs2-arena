import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/**
 * Largura do elemento medida **antes da pintura** (layout effect) e atualizada por ResizeObserver.
 * Usado para escolher entre layouts (ex.: mini-chave do GSL × lista) sem um quadro com a forma errada.
 */
export function useMeasuredWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(Math.round(el.getBoundingClientRect().width))
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) setWidth(Math.round(entry.contentRect.width))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}
