/**
 * Validação do plano de estágios no construtor de campeonato: quantidade de times que entra/sai de cada
 * estágio, compatibilidade entre formatos e avisos claros em pt-BR.
 */
import { plural } from '../result'
import type { SeedingMethod, StageConfig, StageFormat } from '../types'
import { isPowerOfTwo, nextPowerOfTwo } from './seeding'

export interface StagePlanInput {
  name: string
  format: StageFormat
  config: StageConfig
  seeding?: SeedingMethod
}

export interface StagePlanIssue {
  level: 'error' | 'warning'
  /** Índice do estágio afetado (`null` = o plano inteiro). */
  stageIndex: number | null
  message: string
}

export interface StagePlanValidation {
  /** Sem erros (avisos não bloqueiam). */
  ok: boolean
  issues: StagePlanIssue[]
  errors: StagePlanIssue[]
  warnings: StagePlanIssue[]
  /** Times que entram em cada estágio. */
  teamFlow: number[]
  /** Times que saem (avançam) de cada estágio; 0 no último. */
  advanceFlow: number[]
}

export interface SwissSimulation {
  /** Quantidades possíveis de classificados (um único valor = determinístico). */
  qualifiers: number[]
  /** Alguma rodada teria número ímpar de times vivos (folga/bye, que vale vitória sem jogar). */
  needsBye: boolean
  /** Sem folga e com número de classificados determinístico. */
  exact: boolean
}

const swissCache = new Map<string, SwissSimulation>()

/**
 * Simula as rodadas do suíço com contagens inteiras por grupo de recorde, como o gerador pareia: dentro
 * do grupo, e um time "flutua" para o grupo de baixo quando o grupo é ímpar. Jogos dentro do mesmo
 * recorde têm desfecho simétrico (metade sobe, metade desce); jogos cruzados ramificam a simulação nos
 * dois resultados possíveis.
 */
export function simulateSwiss(n: number, wins = 3, losses = 3): SwissSimulation {
  const key = `${n}:${wins}:${losses}`
  const cached = swissCache.get(key)
  if (cached) return cached
  type State = { pools: Map<string, number>; qualified: number }
  const stateKey = (s: State) =>
    `${[...s.pools.entries()]
      .filter(([, c]) => c > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, c]) => `${k}:${c}`)
      .join('|')}#${s.qualified}`
  const parse = (k: string) => k.split('-').map(Number) as [number, number]
  const finals = new Set<number>()
  let needsBye = false
  let states = new Map<string, State>()
  if (n > 0) {
    const first: State = { pools: new Map([['0-0', n]]), qualified: 0 }
    states.set(stateKey(first), first)
  } else finals.add(0)

  for (let round = 0; round < wins + losses && states.size; round++) {
    const next = new Map<string, State>()
    for (const state of states.values()) {
      const pools = [...state.pools.entries()]
        .filter(([, c]) => c > 0)
        .map(([k, c]) => ({ record: parse(k), count: c }))
        .sort((a, b) => b.record[0] - a.record[0] || a.record[1] - b.record[1])
      const total = pools.reduce((sum, p) => sum + p.count, 0)
      if (total === 0) {
        finals.add(state.qualified)
        continue
      }
      if (total % 2 === 1) {
        needsBye = true
        continue
      }
      // jogos do mesmo recorde (desfecho fixo) e jogos cruzados (ramificam)
      const fixed: { record: [number, number]; pairs: number }[] = []
      const crosses: [[number, number], [number, number]][] = []
      let carry: [number, number] | null = null
      for (const p of pools) {
        let avail = p.count
        if (carry) {
          crosses.push([carry, p.record])
          avail--
          carry = null
        }
        if (avail % 2 === 1) {
          carry = p.record
          avail--
        }
        if (avail > 0) fixed.push({ record: p.record, pairs: avail / 2 })
      }
      const base: State = { pools: new Map(), qualified: state.qualified }
      const add = (s: State, [w, l]: [number, number], count: number) => {
        if (count <= 0) return
        if (w >= wins) s.qualified += count
        else if (l < losses) s.pools.set(`${w}-${l}`, (s.pools.get(`${w}-${l}`) ?? 0) + count)
      }
      for (const f of fixed) {
        add(base, [f.record[0] + 1, f.record[1]], f.pairs)
        add(base, [f.record[0], f.record[1] + 1], f.pairs)
      }
      const combos = 2 ** crosses.length
      for (let mask = 0; mask < combos; mask++) {
        const s: State = { pools: new Map(base.pools), qualified: base.qualified }
        crosses.forEach(([x, y], i) => {
          const [winner, loser] = mask & (1 << i) ? [y, x] : [x, y]
          add(s, [winner[0] + 1, winner[1]], 1)
          add(s, [loser[0], loser[1] + 1], 1)
        })
        next.set(stateKey(s), s)
      }
    }
    states = next
  }
  for (const s of states.values()) finals.add(s.qualified)
  const qualifiers = [...finals].sort((a, b) => a - b)
  const result: SwissSimulation = { qualifiers, needsBye, exact: !needsBye && qualifiers.length === 1 }
  swissCache.set(key, result)
  return result
}

/** Quantidades de times (pares, de 8 a `max`) em que o suíço `wins`-`losses` funciona sem folga e com classificados exatos. */
export function swissValidTeamCounts(wins = 3, losses = 3, max = 128): number[] {
  const out: number[] = []
  for (let n = 8; n <= max; n += 2) if (simulateSwiss(n, wins, losses).exact) out.push(n)
  return out
}

/**
 * Classificados de um suíço de `n` times com alvos `wins`/`losses`: o valor exato quando o suíço é
 * determinístico; senão, a média aproximada (grupos de recorde divididos ao meio).
 */
export function expectedSwissQualifiers(n: number, wins = 3, losses = 3): number {
  const sim = simulateSwiss(n, wins, losses)
  if (sim.exact) return sim.qualifiers[0] as number
  let pools = new Map<string, number>([['0-0', n]])
  let qualified = 0
  for (let round = 0; round < wins + losses; round++) {
    const next = new Map<string, number>()
    for (const [key, count] of pools) {
      const [w, l] = key.split('-').map(Number) as [number, number]
      const half = count / 2
      if (w + 1 >= wins) qualified += half
      else next.set(`${w + 1}-${l}`, (next.get(`${w + 1}-${l}`) ?? 0) + half)
      if (l + 1 < losses) next.set(`${w}-${l + 1}`, (next.get(`${w}-${l + 1}`) ?? 0) + half)
    }
    pools = next
  }
  return Math.round(qualified)
}

/** "8", "8 ou 16", "8, 16 ou 32" */
function joinOr(values: readonly (string | number)[]): string {
  const list = values.map(String)
  if (list.length <= 1) return list[0] ?? ''
  return `${list.slice(0, -1).join(', ')} ou ${list[list.length - 1]}`
}

/** Faixas compactas: [9,10,11,13] → "9 a 11 e 13". */
export function compactCounts(values: readonly number[]): string {
  const sorted = [...new Set(values)].sort((a, b) => a - b)
  const parts: string[] = []
  for (let i = 0; i < sorted.length; ) {
    let j = i
    while (j + 1 < sorted.length && (sorted[j + 1] as number) === (sorted[j] as number) + 1) j++
    parts.push(j - i >= 2 ? `${sorted[i]} a ${sorted[j]}` : j === i ? `${sorted[i]}` : `${sorted[i]}, ${sorted[j]}`)
    i = j + 1
  }
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`
}

/** Quantos times saem do estágio para o próximo. */
export function stageOutputCount(format: StageFormat, config: StageConfig, incoming: number): number {
  const per = Math.max(0, config.advancePerGroup)
  switch (format) {
    case 'round_robin':
    case 'gsl':
      return per * Math.max(1, config.groups)
    default:
      return Math.min(per, incoming)
  }
}

/** Erro de capacidade do formato para `n` times (ou `null`). Usado também ao gerar o estágio. */
export function stageCapacityError(format: StageFormat, config: StageConfig, n: number): string | null {
  switch (format) {
    case 'single_elim':
      if (n < 2 || n > 64) return `A eliminação simples precisa de 2 a 64 times (este estágio recebe ${plural(n, 'time', 'times')}).`
      return null
    case 'double_elim':
      if (n < 4 || n > 64) return `A dupla eliminação precisa de 4 a 64 times (este estágio recebe ${plural(n, 'time', 'times')}).`
      return null
    case 'round_robin': {
      const groups = Math.max(1, config.groups)
      if (n < groups * 2) {
        return `Com ${plural(groups, 'grupo', 'grupos')}, são necessários pelo menos ${groups * 2} times (2 por grupo).`
      }
      return null
    }
    case 'swiss':
      if (n < 8) return `O suíço precisa de pelo menos 8 times (este estágio recebe ${plural(n, 'time', 'times')}).`
      if (n % 2 === 1) return `O suíço precisa de um número par de times (este estágio recebe ${n}).`
      return null
    case 'gsl': {
      const groups = Math.max(1, config.groups)
      if (n !== groups * 4) {
        return `O GSL usa grupos de 4: ${plural(groups, 'grupo', 'grupos')} precisam de ${groups * 4} times (este estágio recebe ${n}).`
      }
      return null
    }
  }
}

export function validateStagePlan(stages: readonly StagePlanInput[], teamCount: number): StagePlanValidation {
  const issues: StagePlanIssue[] = []
  const error = (stageIndex: number | null, message: string) => issues.push({ level: 'error', stageIndex, message })
  const warning = (stageIndex: number | null, message: string) => issues.push({ level: 'warning', stageIndex, message })
  const teamFlow: number[] = []
  const advanceFlow: number[] = []

  if (stages.length === 0) error(null, 'Adicione pelo menos um estágio.')
  if (!Number.isInteger(teamCount) || teamCount < 2) error(null, 'O campeonato precisa de pelo menos 2 times.')

  let incoming = Math.max(0, Math.floor(teamCount))
  stages.forEach((stage, i) => {
    const { format, config } = stage
    const isLast = i === stages.length - 1
    let exactSwissOut: number | null = null
    teamFlow.push(incoming)
    if (!stage.name.trim()) error(i, `Dê um nome ao estágio ${i + 1}.`)
    if (![1, 3, 5].includes(config.bestOf)) error(i, 'Escolha MD1, MD3 ou MD5.')
    if (config.finalBestOf != null && config.finalBestOf < config.bestOf) {
      warning(i, 'A final está com menos mapas que o resto do estágio.')
    }
    if (!Number.isFinite(config.roundIntervalMinutes) || config.roundIntervalMinutes < 0) {
      error(i, 'O intervalo entre rodadas precisa ser um número de minutos positivo.')
    } else if (config.roundIntervalMinutes < 30) {
      warning(i, 'Menos de 30 minutos entre rodadas costuma atrasar o campeonato.')
    }
    if (i === 0 && stage.seeding === 'previous_stage') {
      warning(i, 'O primeiro estágio não tem estágio anterior: o seeding usará o Elo dos times.')
    }

    const capacity = stageCapacityError(format, config, incoming)
    if (capacity) error(i, capacity)

    switch (format) {
      case 'single_elim':
      case 'double_elim': {
        if (!capacity && !isPowerOfTwo(incoming)) {
          const byes = nextPowerOfTwo(incoming) - incoming
          warning(i, `${plural(incoming, 'time', 'times')}: ${plural(byes, 'bye', 'byes')} na primeira rodada (os melhores seeds avançam direto).`)
        }
        if (format === 'double_elim' && !isLast) {
          error(i, 'A dupla eliminação precisa ser o último estágio (ela define o campeão).')
        }
        if (format === 'single_elim' && !isLast) {
          const per = config.advancePerGroup
          if (per < 2 || !isPowerOfTwo(per) || per >= incoming) {
            error(i, `Como estágio intermediário, a eliminação deve classificar uma potência de 2 menor que ${incoming} (ex.: 4 ou 8).`)
          }
        }
        if (config.thirdPlaceMatch && format === 'single_elim' && !isLast) {
          warning(i, 'A disputa de 3º lugar só acontece no último estágio.')
        }
        break
      }
      case 'round_robin': {
        const groups = Math.max(1, config.groups)
        if (!capacity) {
          const smallest = Math.floor(incoming / groups)
          if (incoming % groups !== 0) {
            warning(i, `${plural(incoming, 'time', 'times')} em ${plural(groups, 'grupo', 'grupos')}: os grupos terão tamanhos diferentes.`)
          }
          if (Math.ceil(incoming / groups) > 10) {
            warning(i, 'Grupos com mais de 10 times geram muitas rodadas. Considere mais grupos.')
          }
          if (!isLast && (config.advancePerGroup < 1 || config.advancePerGroup >= smallest)) {
            error(i, `Defina quantos avançam por grupo: entre 1 e ${Math.max(1, smallest - 1)}.`)
          }
        }
        if (isLast && groups > 1) error(i, 'Com mais de um grupo, a fase de grupos não define campeão: adicione um estágio de playoffs.')
        break
      }
      case 'swiss': {
        const w = config.swissWins ?? 3
        const l = config.swissLosses ?? 3
        const targetsOk = Number.isInteger(w) && Number.isInteger(l) && w >= 1 && w <= 5 && l >= 1 && l <= 5
        if (!targetsOk) error(i, 'No suíço, vitórias e derrotas-alvo devem ficar entre 1 e 5.')
        if (isLast) error(i, 'O suíço não define campeão: adicione um estágio de playoffs depois dele.')
        if (!capacity && targetsOk) {
          const sim = simulateSwiss(incoming, w, l)
          if (!sim.exact) {
            const valid = swissValidTeamCounts(w, l, Math.max(16, Math.min(128, incoming * 2)))
            const near = [...valid].sort((a, b) => Math.abs(a - incoming) - Math.abs(b - incoming) || a - b).slice(0, 2)
            const hint = near.length
              ? ` Com essas vitórias/derrotas-alvo, use ${joinOr(near.sort((a, b) => a - b))} times, ou mude os alvos.`
              : ' Mude as vitórias/derrotas-alvo.'
            const why = sim.needsBye
              ? 'alguma rodada teria um time sem adversário (folga, que vale vitória sem jogar)'
              : `o número de classificados varia (${joinOr(sim.qualifiers)}) conforme os resultados`
            error(i, `Num suíço ${w}-${l} com ${incoming} times, ${why}.${hint}`)
          } else {
            exactSwissOut = sim.qualifiers[0] as number
            if (!isLast && config.advancePerGroup !== exactSwissOut) {
              error(
                i,
                `Num suíço ${w}-${l} com ${incoming} times, exatamente ${plural(exactSwissOut, 'time se classifica', 'times se classificam')}. Ajuste "classificados" para ${exactSwissOut}.`,
              )
            }
          }
        }
        break
      }
      case 'gsl': {
        if (isLast) error(i, 'O GSL não define campeão: adicione um estágio de playoffs depois dele.')
        if (!isLast && (config.advancePerGroup < 1 || config.advancePerGroup > 2)) {
          error(i, 'No GSL avançam 1 ou 2 times por grupo.')
        }
        break
      }
    }

    if (isLast && config.advancePerGroup > 0 && format !== 'swiss' && format !== 'gsl' && !(format === 'round_robin' && config.groups > 1)) {
      warning(i, 'O último estágio define o campeão: "classificados" será ignorado.')
    }

    const out = isLast
      ? 0
      : format === 'swiss'
        ? (exactSwissOut ?? Math.max(0, config.advancePerGroup))
        : stageOutputCount(format, config, incoming)
    advanceFlow.push(out)
    if (!isLast && out < 2) error(i, 'Pelo menos 2 times precisam avançar para o próximo estágio.')
    incoming = out
  })

  const errors = issues.filter((x) => x.level === 'error')
  const warnings = issues.filter((x) => x.level === 'warning')
  return { ok: errors.length === 0, issues, errors, warnings, teamFlow, advanceFlow }
}

/**
 * Valida o plano para toda a faixa de times aprovados possível (`minTeams`..`maxTeams`): o resultado
 * é o do máximo, com um erro extra listando as quantidades do intervalo em que o plano não funciona
 * (ex.: GSL e suíço exigem um número exato de times).
 */
export function validateStagePlanRange(
  stages: readonly StagePlanInput[],
  minTeams: number,
  maxTeams: number,
): StagePlanValidation {
  const base = validateStagePlan(stages, maxTeams)
  if (!base.ok || !stages.length) return base
  const from = Math.max(2, Math.floor(Math.min(minTeams, maxTeams)))
  const to = Math.floor(maxTeams)
  const failing: number[] = []
  for (let n = from; n < to; n++) if (!validateStagePlan(stages, n).ok) failing.push(n)
  if (!failing.length) return base
  const valid: number[] = []
  for (let n = from; n <= to; n++) if (!failing.includes(n)) valid.push(n)
  const accepted = valid.length ? ` Quantidades aceitas: ${compactCounts(valid)}.` : ''
  const issue: StagePlanIssue = {
    level: 'error',
    stageIndex: null,
    message: `Os estágios não funcionam com ${compactCounts(failing)} times aprovados (o mínimo de inscritos é ${from}). Ajuste o mínimo de times ou os formatos.${accepted}`,
  }
  const issues = [...base.issues, issue]
  return { ...base, ok: false, issues, errors: [...base.errors, issue] }
}
