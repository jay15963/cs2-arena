/**
 * Resultado de uma operação de domínio/store: sucesso com valor ou falha com mensagem em pt-BR
 * pronta para aparecer num toast.
 */

export type Success<T> = { ok: true; value: T }
export type Failure = { ok: false; error: string }
export type Result<T = void> = Success<T> | Failure

export function ok(): Success<void>
export function ok<T>(value: T): Success<T>
export function ok<T>(value?: T): Success<T | undefined> {
  return { ok: true, value }
}

export function err(error: string): Failure {
  return { ok: false, error }
}

export function isOk<T>(result: Result<T>): result is Success<T> {
  return result.ok
}

/** Plural simples em pt-BR: `plural(1, 'partida', 'partidas')` → "1 partida". */
export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${Math.abs(n) === 1 ? singular : pluralForm}`
}
