import { hashString } from '../rng'
import type { ID } from '../types'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem 0/O, 1/I
const PASS_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

function encode(seed: number, alphabet: string, length: number): string {
  let h = seed >>> 0
  let out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[h % alphabet.length]
    h = Math.floor(h / alphabet.length)
    if (h === 0) h = hashString(`${seed}:${i}`)
  }
  return out
}

/** Código determinístico da sala: "ARENA-7F3K". */
export function lobbyCode(matchId: ID): string {
  return `ARENA-${encode(hashString(`lobby:${matchId}`), CODE_ALPHABET, 4)}`
}

/** Senha determinística da sala (6 caracteres, sem ambíguos). */
export function lobbyPassword(matchId: ID): string {
  return encode(hashString(`senha:${matchId}`), PASS_ALPHABET, 6)
}
