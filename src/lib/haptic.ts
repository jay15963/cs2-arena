import { prefersReducedMotion } from './hooks/useReducedMotion'

export type HapticKind = 'tap' | 'success' | 'error'

/**
 * Retorno tátil (só Android; o iOS ignora). 10ms em check-in, envio e confirmação de placar; [20, 40, 20] em erro
 * de validação. Nunca em navegação comum. Desligado com movimento reduzido (DESIGN §6.2).
 */
export function haptic(kind: HapticKind = 'tap') {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator) || prefersReducedMotion()) return
  try {
    navigator.vibrate(kind === 'error' ? [20, 40, 20] : 10)
  } catch {
    /* alguns navegadores bloqueiam vibrate sem gesto do usuário */
  }
}
