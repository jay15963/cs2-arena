import { useCallback, useSyncExternalStore } from 'react'

/** Assina uma media query (SSR-safe). Use `min-width` para máxima compatibilidade. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  )
}

/** Breakpoints do design (§3.1). */
export const MQ = {
  sm: '(min-width: 40rem)',
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  xl: '(min-width: 80rem)',
  '2xl': '(min-width: 96rem)',
  short: '(orientation: landscape) and (max-height: 31.25rem) and (max-width: 79.99rem)',
  pointerFine: '(hover: hover) and (pointer: fine)',
  standalone: '(display-mode: standalone)',
} as const

/** md+ (rail/sidebar, tabelas de verdade, modal centralizado). */
export const useIsMdUp = () => useMediaQuery(MQ.md)
export const useIsLgUp = () => useMediaQuery(MQ.lg)
export const useIsXlUp = () => useMediaQuery(MQ.xl)
export const usePointerFine = () => useMediaQuery(MQ.pointerFine)
