import { useSyncExternalStore } from 'react'

const q = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

/** `prefers-reduced-motion` em JS (DESIGN §6.1): desliga contagens, scroll suave, gestos e View Transitions. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    (cb) => {
      q?.addEventListener('change', cb)
      return () => q?.removeEventListener('change', cb)
    },
    () => q?.matches ?? false,
    () => false,
  )

export const prefersReducedMotion = () => q?.matches ?? false
export const scrollBehavior = (): ScrollBehavior => (q?.matches ? 'auto' : 'smooth')
