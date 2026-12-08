import { describe, expect, it } from 'vitest'
import { isGamersClubUrl, isValidMapRounds, mapsToWin, validateMapRounds, validateMatchUrl, validateScore, walkoverScore } from './score'

describe('validateMapRounds (MR12)', () => {
  it.each([
    [13, 0],
    [13, 11],
    [9, 13],
    [16, 12],
    [16, 14],
    [14, 16],
    [19, 15],
    [19, 17],
    [22, 20],
  ])('aceita %i–%i', (a, b) => {
    expect(validateMapRounds(a, b)).toBeNull()
    expect(isValidMapRounds(a, b)).toBe(true)
  })

  it.each([
    [12, 10, 'pelo menos 13 rounds'],
    [13, 12, 'prorrogação'],
    [13, 13, 'empate'],
    [14, 11, '13 rounds'],
    [15, 13, 'prorrogação inválido'],
    [16, 11, '13 rounds'],
    [16, 15, 'prorrogação inválido'],
    [17, 15, 'prorrogação inválido'],
    [19, 14, 'prorrogação inválido'],
    [-1, 13, 'números inteiros'],
    [13.5, 2, 'números inteiros'],
  ])('recusa %s–%s', (a, b, fragment) => {
    const error = validateMapRounds(a, b)
    expect(error).toBeTypeOf('string')
    expect(error).toContain(fragment)
  })
})

describe('validateScore', () => {
  it('MD1 é em rounds e indica o vencedor', () => {
    expect(validateScore(1, 13, 9)).toEqual({ ok: true, winner: 'A' })
    expect(validateScore(1, 14, 16)).toEqual({ ok: true, winner: 'B' })
  })

  it('MD1 com placar que não fecha devolve mensagem clara em pt-BR', () => {
    expect(validateScore(1, 12, 10)).toEqual({
      ok: false,
      error: 'O placar não fecha: em MD1, o vencedor precisa ter pelo menos 13 rounds.',
    })
    expect(validateScore(1, 7, 7)).toMatchObject({ ok: false, error: expect.stringContaining('empate') })
  })

  it('MD1 confere o mapa informado e aceita 1–0 só como W.O./decisão', () => {
    expect(validateScore(1, 13, 9, { maps: [{ map: 'Mirage', roundsA: 13, roundsB: 9 }] }).ok).toBe(true)
    expect(validateScore(1, 13, 9, { maps: [{ map: 'Mirage', roundsA: 13, roundsB: 8 }] })).toMatchObject({ ok: false })
    expect(validateScore(1, 1, 0).ok).toBe(false)
    expect(validateScore(1, 1, 0, { allowForfeit: true })).toEqual({ ok: true, winner: 'A' })
  })

  it('MD3 e MD5 são em mapas', () => {
    expect(validateScore(3, 2, 0)).toEqual({ ok: true, winner: 'A' })
    expect(validateScore(3, 1, 2)).toEqual({ ok: true, winner: 'B' })
    expect(validateScore(3, 3, 0).ok).toBe(false)
    expect(validateScore(3, 2, 2).ok).toBe(false)
    expect(validateScore(3, 13, 9)).toMatchObject({ ok: false, error: expect.stringContaining('MD3') })
    expect(validateScore(5, 3, 2)).toEqual({ ok: true, winner: 'A' })
    expect(validateScore(5, 2, 1).ok).toBe(false)
  })

  it('MD3 com rounds por mapa precisa bater com o placar em mapas', () => {
    const maps = [
      { map: 'Mirage' as const, roundsA: 13, roundsB: 9 },
      { map: 'Inferno' as const, roundsA: 10, roundsB: 13 },
      { map: 'Nuke' as const, roundsA: 16, roundsB: 14 },
    ]
    expect(validateScore(3, 2, 1, { maps }).ok).toBe(true)
    expect(validateScore(3, 2, 0, { maps })).toMatchObject({ ok: false })
    expect(validateScore(3, 2, 1, { maps: [maps[0], maps[0], maps[2]] as typeof maps })).toMatchObject({
      ok: false,
      error: expect.stringContaining('mais de uma vez'),
    })
    expect(validateScore(3, 2, 1, { maps: [maps[0], { ...maps[1], roundsA: 12, roundsB: 12 }, maps[2]] as typeof maps }).ok).toBe(false)
  })

  it('mapsToWin e placar de W.O.', () => {
    expect(mapsToWin(1)).toBe(1)
    expect(mapsToWin(3)).toBe(2)
    expect(mapsToWin(5)).toBe(3)
    expect(walkoverScore(1, 'A')).toEqual({ scoreA: 1, scoreB: 0 })
    expect(walkoverScore(3, 'B')).toEqual({ scoreA: 0, scoreB: 2 })
    expect(walkoverScore(5, 'A')).toEqual({ scoreA: 3, scoreB: 0 })
    expect(walkoverScore(3, null)).toEqual({ scoreA: 0, scoreB: 0 })
  })
})

describe('validateMatchUrl', () => {
  it('aceita link da GamersClub sem aviso', () => {
    expect(validateMatchUrl('  https://gamersclub.com.br/lobby/match/22334455 ')).toEqual({
      ok: true,
      url: 'https://gamersclub.com.br/lobby/match/22334455',
    })
    expect(validateMatchUrl('https://csgo.gamersclub.com.br/partida/1').warning).toBeUndefined()
    expect(isGamersClubUrl('https://www.gamersclub.com.br/x')).toBe(true)
    expect(isGamersClubUrl('https://gamersclub.com.br.golpe.io/x')).toBe(false)
  })

  it('aceita outros sites com aviso (não bloqueia)', () => {
    const r = validateMatchUrl('https://exemplo.com/partida/1')
    expect(r.ok).toBe(true)
    expect(r.warning).toContain('não é da GamersClub')
  })

  it.each([
    ['', 'Cole o link'],
    ['gamersclub.com.br/lobby/1', 'Link inválido'],
    ['ftp://gamersclub.com.br/x', 'http:// ou https://'],
    ['https://localhost/x', 'Link inválido'],
  ])('recusa %j', (raw, fragment) => {
    const r = validateMatchUrl(raw)
    expect(r.ok).toBe(false)
    expect(r.error).toContain(fragment)
  })
})
