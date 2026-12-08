/**
 * Validação de placar e do link da partida na GamersClub.
 *
 * - MD1: placar em **rounds** do mapa único (CS2, MR12): 13–x com x ≤ 11 no tempo normal; prorrogações
 *   em blocos de 6 rounds (MR3): 16–12, 16–13, 16–14, 19–15, 19–16, 19–17…
 * - MD3/MD5: placar em **mapas** (2–0, 2–1, 3–2...), com rounds por mapa opcionais.
 */
import type { BestOf, CsMap, ScoreReport } from './types'

export const ACTIVE_MAP_POOL: readonly CsMap[] = ['Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Dust2', 'Train']
export const ALL_MAPS: readonly CsMap[] = [...ACTIVE_MAP_POOL, 'Overpass', 'Vertigo']

export const ROUNDS_TO_WIN = 13
export const GAMERSCLUB_HOST = 'gamersclub.com.br'

export type MapScore = NonNullable<ScoreReport['maps']>[number]

/** Mapas necessários para vencer a série (MD3 → 2). */
export function mapsToWin(bestOf: BestOf): number {
  return Math.ceil(bestOf / 2)
}

const isScore = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 99

const OT_ERROR =
  'Placar de prorrogação inválido: o vencedor fecha com 16, 19, 22… e o perdedor fica até 2 rounds atrás (ex.: 16–14, 19–17).'

/**
 * Valida o placar em rounds de um mapa (regras MR12). Retorna `null` se válido ou a mensagem de erro.
 * `prefix` personaliza a frase do vencedor ("em MD1" / "no mapa").
 */
export function validateMapRounds(roundsA: number, roundsB: number, context = 'do mapa'): string | null {
  if (!isScore(roundsA) || !isScore(roundsB)) return 'Informe os rounds com números inteiros, sem valores negativos.'
  if (roundsA === roundsB) return 'Não existe empate: um dos times precisa vencer o mapa.'
  const winner = Math.max(roundsA, roundsB)
  const loser = Math.min(roundsA, roundsB)
  if (winner < ROUNDS_TO_WIN) {
    return `O placar não fecha: o vencedor ${context} precisa ter pelo menos 13 rounds.`
  }
  if (winner === ROUNDS_TO_WIN) {
    if (loser <= 11) return null
    return 'Com 12–12 a partida vai para a prorrogação: o vencedor precisa chegar a 16 rounds.'
  }
  if (loser < 12) return 'No tempo normal o mapa acaba quando um time chega a 13 rounds (ex.: 13–9).'
  if (winner < 16 || (winner - 16) % 3 !== 0) return OT_ERROR
  const overtime = (winner - 16) / 3
  const base = 12 + 3 * overtime
  if (loser < base || loser > base + 2) return OT_ERROR
  return null
}

export function isValidMapRounds(roundsA: number, roundsB: number): boolean {
  return validateMapRounds(roundsA, roundsB) === null
}

export type ScoreValidation = { ok: true; winner: 'A' | 'B' } | { ok: false; error: string }

export interface ScoreValidationOptions {
  /** Rounds por mapa (opcional em MD3/MD5; em MD1, se vier, precisa bater com o placar). */
  maps?: ScoreReport['maps']
  /** Aceita 1–0 em MD1 (W.O./decisão da organização). */
  allowForfeit?: boolean
}

/** Valida o placar da série conforme o formato (MD1 em rounds; MD3/MD5 em mapas). */
export function validateScore(
  bestOf: BestOf,
  scoreA: number,
  scoreB: number,
  options: ScoreValidationOptions = {},
): ScoreValidation {
  if (!isScore(scoreA) || !isScore(scoreB)) {
    return { ok: false, error: 'Informe o placar com números inteiros, sem valores negativos.' }
  }
  if (scoreA === scoreB) return { ok: false, error: 'Não existe empate: um dos times precisa vencer.' }
  const winner: 'A' | 'B' = scoreA > scoreB ? 'A' : 'B'
  const maps = options.maps ?? []

  if (bestOf === 1) {
    if (options.allowForfeit && Math.max(scoreA, scoreB) === 1 && Math.min(scoreA, scoreB) === 0) {
      return { ok: true, winner }
    }
    const error = validateMapRounds(scoreA, scoreB, 'em MD1')
    if (error) {
      const friendly = error.replace('o vencedor em MD1', 'em MD1, o vencedor')
      return { ok: false, error: friendly }
    }
    if (maps.length > 1) return { ok: false, error: 'Em MD1 só existe um mapa.' }
    const only = maps[0]
    if (only && (only.roundsA !== scoreA || only.roundsB !== scoreB)) {
      return { ok: false, error: 'Os rounds do mapa não batem com o placar informado.' }
    }
    return { ok: true, winner }
  }

  const need = mapsToWin(bestOf)
  if (Math.max(scoreA, scoreB) !== need || Math.min(scoreA, scoreB) >= need) {
    return {
      ok: false,
      error: `Em MD${bestOf}, o vencedor precisa ganhar ${need} mapas (ex.: ${need}–0 ou ${need}–${need - 1}).`,
    }
  }
  if (maps.length === 0) return { ok: true, winner }

  const played = scoreA + scoreB
  if (maps.length !== played) {
    return { ok: false, error: `Informe os rounds dos ${played} mapas jogados (ou deixe os mapas em branco).` }
  }
  const seen = new Set<string>()
  let winsA = 0
  let winsB = 0
  for (let i = 0; i < maps.length; i++) {
    const map = maps[i] as MapScore
    if (seen.has(map.map)) return { ok: false, error: `O mapa ${map.map} foi informado mais de uma vez.` }
    seen.add(map.map)
    const error = validateMapRounds(map.roundsA, map.roundsB)
    if (error) return { ok: false, error: `Mapa ${i + 1} (${map.map}): ${error}` }
    if (winsA === need || winsB === need) {
      return { ok: false, error: 'Depois que um time fecha a série, não há mais mapas para informar.' }
    }
    if (map.roundsA > map.roundsB) winsA++
    else winsB++
  }
  if (winsA !== scoreA || winsB !== scoreB) {
    return { ok: false, error: 'Os rounds por mapa não batem com o placar em mapas.' }
  }
  return { ok: true, winner }
}

export interface UrlValidation {
  ok: boolean
  /** Bloqueia o envio. */
  error?: string
  /** Não bloqueia: link fora da GamersClub. */
  warning?: string
  /** URL normalizada (sem espaços). */
  url?: string
}

export function isGamersClubUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === GAMERSCLUB_HOST || host.endsWith(`.${GAMERSCLUB_HOST}`)
  } catch {
    return false
  }
}

/** Valida o link da partida/sala: http(s) obrigatório; aviso (sem bloquear) se não for da GamersClub. */
export function validateMatchUrl(raw: string | null | undefined): UrlValidation {
  const value = (raw ?? '').trim()
  if (!value) return { ok: false, error: 'Cole o link da partida na GamersClub.' }
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    return { ok: false, error: 'Link inválido. Copie o endereço completo da partida, começando com https://.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'O link precisa começar com http:// ou https://.' }
  }
  if (!parsed.hostname.includes('.')) {
    return { ok: false, error: 'Link inválido. Confira o endereço da partida.' }
  }
  const url = parsed.toString()
  if (!isGamersClubUrl(url)) {
    return {
      ok: true,
      url,
      warning: 'Este link não é da GamersClub. Ele será aceito, mas pode não valer como prova numa disputa.',
    }
  }
  return { ok: true, url }
}

/** Placar de W.O.: 1–0 em MD1, 2–0 em MD3, 3–0 em MD5. `null` = W.O. duplo (0–0). */
export function walkoverScore(bestOf: BestOf, winner: 'A' | 'B' | null): { scoreA: number; scoreB: number } {
  if (!winner) return { scoreA: 0, scoreB: 0 }
  const need = mapsToWin(bestOf)
  return winner === 'A' ? { scoreA: need, scoreB: 0 } : { scoreA: 0, scoreB: need }
}
