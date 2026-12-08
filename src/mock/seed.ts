/**
 * Dados de demonstração do CS2 Arena.
 *
 * Determinístico (PRNG com semente fixa) e com datas relativas a `now`: o mesmo `now` gera sempre o mesmo banco.
 * Tudo é construído com o próprio motor e as próprias ações do store (inscrições, chaves, check-ins, reportes,
 * confirmações, disputas, W.O., avanço de estágios, finalização, snapshots de ranking), então o histórico é
 * coerente com as regras: Elo partida a partida, linhas do tempo, auditoria e notificações.
 *
 * Times, jogadores e campeonatos são fictícios.
 */
import { DEFAULT_PLACEMENT_POINTS, DEFAULT_RULES, defaultStageConfig } from '@/domain/constants'
import { createEmptyDb, stageMatches, tournamentStages } from '@/domain/db'
import type { StageDraft, TournamentDraft } from '@/domain/draft'
import { ELO_INITIAL } from '@/domain/elo'
import type { EngineContext } from '@/domain/engine/context'
import { checkInWindow, processMatchDeadline } from '@/domain/engine/deadlines'
import { fakeGamersClubUrl, simulateMatchResult } from '@/domain/engine/simulate'
import { createSequentialIdFactory } from '@/domain/ids'
import { notifyUsers } from '@/domain/notify'
import { takeRankingSnapshot } from '@/domain/ranking'
import type { Result } from '@/domain/result'
import { createRng, type Rng } from '@/domain/rng'
import { DAY, HOUR, MINUTE } from '@/domain/time'
import type {
  Database,
  ID,
  Match,
  PlacementPoints,
  PlayerPosition,
  RosterSlot,
  Season,
  StageConfig,
  StageFormat,
  Team,
  TeamMember,
  Tournament,
  User,
} from '@/domain/types'
import * as A from '@/store/actions'
import type { ActionEnv } from '@/store/actions'

/* ───────────────────────── Contas de demonstração ───────────────────────── */

export type DemoAccountKind = 'captain' | 'free_agent' | 'player' | 'admin'

export interface DemoAccount {
  id: ID
  kind: DemoAccountKind
  /** Rótulo do seletor de contas ("Capitão (time com partida hoje)"). */
  label: string
  /** O que dá para testar com a conta. */
  description: string
}

export const DEMO_USER_IDS = {
  captain: 'u_demo_capitao',
  freeAgent: 'u_demo_freeagent',
  player: 'u_demo_jogador',
  admin: 'u_admin',
} as const

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: DEMO_USER_IDS.captain,
    kind: 'captain',
    label: 'Capitão (time com partida hoje)',
    description:
      'Sabiá, capitão do Lobo Guará: check-in aberto na Copa Arena Brasil, placar aguardando confirmação do adversário na Liga Arena Série A e o elenco travado durante os campeonatos.',
  },
  {
    id: DEMO_USER_IDS.freeAgent,
    kind: 'free_agent',
    label: 'Jogador sem time (free agent)',
    description: 'Tiziu procura time: anúncio no mural de free agents, convite do Quero-Quero e pedido de entrada no Boto Rosa.',
  },
  {
    id: DEMO_USER_IDS.player,
    kind: 'player',
    label: 'Jogador de time',
    description: 'Pipoca, titular da Capivara Tática: a sala da partida está pronta na Copa Arena Brasil.',
  },
  {
    id: DEMO_USER_IDS.admin,
    kind: 'admin',
    label: 'Administrador',
    description: 'Admin Arena: disputas abertas, inscrições pendentes, tickets de suporte, auditoria e o construtor de campeonatos.',
  },
]

/* ───────────────────────── Catálogo fictício ───────────────────────── */

interface TeamSpec {
  tag: string
  name: string
  color: string
  state: string
  /** Força oculta usada só para simular resultados (não é o Elo). */
  strength: number
  bio: string
  socials?: Team['socials']
}

const TEAM_SPECS: TeamSpec[] = [
  { tag: 'LOBO', name: 'Lobo Guará', color: '#E8772E', state: 'SP', strength: 1185, bio: 'Do interior paulista para o servidor. Paciência no CT, faro de caça no TR.', socials: { instagram: 'loboguara.gg', twitch: 'loboguaragg' } },
  { tag: 'CAPI', name: 'Capivara Tática', color: '#A0703C', state: 'PR', strength: 1160, bio: 'Calma por fora, agressiva no pistol round. Treinos de segunda a quinta.', socials: { twitter: 'capivaratatica' } },
  { tag: 'FNX', name: 'Fênix do Planalto', color: '#F43F5E', state: 'DF', strength: 1240, bio: 'Renasce a cada meio. Line-up de Brasília com fome de título.', socials: { instagram: 'fenixdoplanalto' } },
  { tag: 'TPST', name: 'Tempestade Paulista', color: '#3B82F6', state: 'SP', strength: 1225, bio: 'Execuções rápidas, utilitária afiada e muito barulho no Discord.' },
  { tag: 'MDC', name: 'Mandacaru', color: '#22A06B', state: 'CE', strength: 1095, bio: 'Resistente como o cacto do sertão: não cai fácil em nenhum mapa.' },
  { tag: 'SACI', name: 'Saci Squad', color: '#DC2626', state: 'MG', strength: 1060, bio: 'Aparece onde ninguém espera. Especialistas em flanco de Inferno.' },
  { tag: 'CURU', name: 'Curupira Gaming', color: '#16A34A', state: 'AM', strength: 1015, bio: 'Os pés virados confundem qualquer leitura de rotação.' },
  { tag: 'BTT', name: 'Boitatá', color: '#F97316', state: 'PA', strength: 1135, bio: 'Molotov na mão e fogo nos olhos. Time de Belém.' },
  { tag: 'ARA', name: 'Arara Azul', color: '#2563EB', state: 'MS', strength: 990, bio: 'Do Pantanal para as lans de todo o Brasil.' },
  { tag: 'TCN', name: 'Tucano Five', color: '#EAB308', state: 'BA', strength: 1035, bio: 'Bico grande, mira maior ainda. Salvador representa.' },
  { tag: 'PRK', name: 'Pororoca', color: '#0EA5E9', state: 'AP', strength: 965, bio: 'Quando entra no bombsite, leva tudo junto.' },
  { tag: 'VRG', name: 'Vila Rica Gaming', color: '#A855F7', state: 'MG', strength: 1075, bio: 'Tradição mineira: pão de queijo antes do treino é obrigatório.' },
  { tag: 'CRD', name: 'Cerrado Clan', color: '#CA8A04', state: 'GO', strength: 1020, bio: 'Clã goiano com três irmãos no elenco e nenhuma paciência para eco.' },
  { tag: 'MARE', name: 'Maré Alta', color: '#06B6D4', state: 'PE', strength: 1090, bio: 'Recife no topo. Crescendo a cada campeonato.' },
  { tag: 'CHQ', name: 'Chapa Quente', color: '#EA580C', state: 'RS', strength: 1000, bio: 'Churrasco no domingo, retake no sábado à noite.' },
  { tag: 'PMP', name: 'Pampa Rush', color: '#65A30D', state: 'RS', strength: 970, bio: 'Rush B é estilo de vida. Gaúchos sem medo de fumaça.' },
  { tag: 'GRA', name: 'Garoa', color: '#64748B', state: 'SP', strength: 1050, bio: 'Chega devagar e quando você percebe já tomou o mapa.' },
  { tag: 'JGD', name: 'Jangada', color: '#0891B2', state: 'CE', strength: 940, bio: 'Fortaleza no leme. Time novo, vontade de veterano.' },
  { tag: 'MULA', name: 'Mula sem Cabeça', color: '#7C3AED', state: 'MG', strength: 930, bio: 'Sem cabeça, mas com muito headshot.' },
  { tag: 'IARA', name: 'Iara Five', color: '#14B8A6', state: 'PA', strength: 1005, bio: 'O canto da Iara atrai o adversário direto para a crossfire.' },
  { tag: 'TRV', name: 'Trovão Carioca', color: '#FBBF24', state: 'RJ', strength: 1115, bio: 'Barulho de trovão, estrago de tempestade. Direto do Méier.' },
  { tag: 'NBL', name: 'Neblina Sul', color: '#94A3B8', state: 'PR', strength: 950, bio: 'Curitibanos especialistas em smoke one-way.' },
  { tag: 'IPE', name: 'Ipê Roxo', color: '#9333EA', state: 'DF', strength: 1030, bio: 'Florescem no segundo semestre, como manda a tradição.' },
  { tag: 'BOTO', name: 'Boto Rosa', color: '#EC4899', state: 'AM', strength: 920, bio: 'Time de Manaus em reconstrução. Procurando um entry.' },
  { tag: 'CNG', name: 'Cangaço', color: '#B91C1C', state: 'PB', strength: 1070, bio: 'Chapéu de couro e AWP na mão. Paraíba no mapa.' },
  { tag: 'QQ', name: 'Quero-Quero', color: '#84CC16', state: 'RS', strength: 900, bio: 'Defendem o ninho com unhas e dentes. Elenco aberto para novos talentos.' },
  { tag: 'CATG', name: 'Caatinga', color: '#D97706', state: 'RN', strength: 980, bio: 'Secos no clutch, verdes na humildade. Natal.' },
  { tag: 'ONCA', name: 'Onça-Pintada', color: '#F59E0B', state: 'MT', strength: 1165, bio: 'Caçadores de Cuiabá. Emboscada é com eles.' },
  { tag: 'KRKN', name: 'Kraken do Litoral', color: '#0F766E', state: 'ES', strength: 1010, bio: 'Tentáculos em todos os bombsites. Vitória-ES.' },
  { tag: 'BDT', name: 'Bonde Tático', color: '#EF4444', state: 'RJ', strength: 1055, bio: 'O bonde passa e leva o round. Niterói.' },
  { tag: 'SRT5', name: 'Sertão Five', color: '#B45309', state: 'PE', strength: 955, bio: 'Do agreste pernambucano, na base da raça.' },
  { tag: 'GUAR', name: 'Guaraná Power', color: '#BE123C', state: 'AM', strength: 910, bio: 'Energia de sobra até o último round.' },
]

const NICK_BASES = [
  'farofa', 'caju', 'tatu', 'brisa', 'guaraná', 'maracujá', 'jabuti', 'tapioca', 'cuscuz', 'paçoca', 'quindim', 'cocada',
  'pamonha', 'curau', 'açaí', 'bauru', 'coxinha', 'pastel', 'torresmo', 'baião', 'forró', 'xaxado', 'frevo', 'batuque',
  'berimbau', 'ginga', 'drible', 'caneta', 'lençol', 'trivela', 'calango', 'preá', 'gambá', 'carcará', 'siriema', 'jacu',
  'socó', 'tiê', 'bem-te-vi', 'xodó', 'cafuné', 'bagual', 'pirulito', 'marrento', 'sossego', 'chimarrão', 'tchê', 'uai',
  'oxente', 'arretado', 'bizu', 'brabo', 'zica', 'cria', 'trampo', 'rolê', 'ligeiro', 'faísca', 'sinistro', 'mito',
  'treta', 'mandioca', 'brigadeiro', 'goiabada', 'rapadura', 'umbu', 'cajá', 'pequi', 'jambu', 'tucupi', 'moqueca', 'vatapá',
  'acarajé', 'baru', 'jatobá', 'aroeira', 'ipê', 'buriti', 'carnaúba', 'jequitibá', 'peroba', 'sucupira', 'tamanduá', 'quati',
  'ariranha', 'jaguar', 'sagui', 'mico', 'bugio', 'cutia', 'paca', 'tracajá', 'pirarucu', 'tambaqui', 'dourado', 'pintado',
  'lambari', 'traíra', 'jaraqui', 'mandi', 'piau', 'surubim', 'carrapeta', 'pião', 'bolinha', 'pipa', 'rabiola', 'cerol',
  'estilingue', 'bodoque', 'bafo', 'taco', 'queimada', 'pique', 'garrafão', 'amarelinha', 'gude', 'tampinha', 'chiclete',
  'paçoquinha', 'maria-mole', 'suspiro', 'cocadinha', 'pé-de-moleque', 'canjica', 'mungunzá', 'sarapatel', 'buchada', 'tutu',
  'feijoada', 'farinha', 'beiju', 'grude', 'caldinho', 'pirão', 'quentão', 'cuca', 'sonho', 'bolacha', 'biscoito',
]

const NICK_SUFFIXES = ['', '', '', '', '', 'zin', 'inho', 'BR', '7', '99', 'X', 'gg', 'zão', '01', '_']

const FIRST_NAMES = [
  'Lucas', 'Gabriel', 'Pedro', 'Matheus', 'Rafael', 'Guilherme', 'Felipe', 'Bruno', 'Thiago', 'Vinícius', 'Leonardo',
  'Gustavo', 'João', 'Caio', 'Diego', 'Igor', 'Rodrigo', 'André', 'Henrique', 'Eduardo', 'Murilo', 'Daniel', 'Victor',
  'Arthur', 'Enzo', 'Samuel', 'Davi', 'Breno', 'Otávio', 'Renan', 'Júlia', 'Ana', 'Beatriz', 'Larissa', 'Camila',
  'Fernanda', 'Mariana', 'Letícia', 'Yuri', 'Kauã', 'Ícaro', 'Wesley', 'Natan', 'Heitor', 'Luan',
]

const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Almeida', 'Costa', 'Rodrigues', 'Gomes',
  'Martins', 'Araújo', 'Ribeiro', 'Carvalho', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Nascimento', 'Cardoso', 'Teixeira',
  'Mendes', 'Freitas', 'Vieira', 'Monteiro', 'Cavalcanti', 'Batista', 'Pinto', 'Moura', 'Nogueira', 'Bezerra',
]

const PLAYER_BIOS = [
  'Entry de coração. Se eu não morrer primeiro, alguém errou a call.',
  'AWP desde o 1.6. Hoje no CS2 com a mesma paciência.',
  'IGL nas horas vagas, analista de demo nas outras.',
  'Suporte raiz: flash na hora certa vale mais que 3 kills.',
  'Lurker silencioso. Gosto de terminar o round sozinho.',
  'Jogo desde a lan house do bairro. Hoje sonho com o primeiro título.',
  'Treino todo dia depois da faculdade. Bora subir de nível!',
  'Rifler versátil, adaptável a qualquer função.',
  'Clutch é comigo. Só não me peça para comprar armadura no eco.',
]

const AVAILABILITY = ['Seg–Sex 20h–00h', 'Todos os dias após 19h', 'Fins de semana', 'Ter, Qui e Sáb à noite', 'Seg–Qui 21h–01h']

const UFS = ['SP', 'RJ', 'MG', 'RS', 'PR', 'SC', 'BA', 'PE', 'CE', 'GO', 'DF', 'PA', 'AM', 'ES', 'MT', 'MS', 'PB', 'RN']

const ROLE_ROTATION: PlayerPosition[] = ['igl', 'awp', 'entry', 'support', 'lurker']

/* ───────────────────────── Utilidades de tempo ───────────────────────── */

const floorTo = (t: number, step: number) => Math.floor(t / step) * step
const BRT_OFFSET = 3 * HOUR

/** `t` no dia (horário de Brasília) às `hour:min`, em ms UTC. */
function brtAt(t: number, hour: number, min = 0): number {
  const d = new Date(t - BRT_OFFSET)
  d.setUTCHours(hour, min, 0, 0)
  return d.getTime() + BRT_OFFSET
}

/* ───────────────────────── Construção ───────────────────────── */

type Side = 'A' | 'B'

type PlayMode = 'normal' | 'auto_confirm' | 'walkover' | 'dispute_resolved' | 'rescheduled'

interface MatchPlan {
  /** Vencedor forçado (roteiro); ausente = simulação pela força dos times. */
  winner?: Side
  mode?: PlayMode
}

type Decider = (m: Match) => MatchPlan | undefined

interface TournamentSpec {
  name: string
  tagline: string
  description: string
  seasonId: ID
  tier: Tournament['tier']
  region: string
  prize?: string
  prizePool?: number
  bannerColors: [string, string]
  minTeams: number
  maxTeams: number
  minGcLevel?: number
  createdAt: number
  registrationOpensAt: number
  registrationClosesAt: number
  startsAt: number
  placementPoints?: PlacementPoints[]
  featured?: boolean
  stages: StageDraft[]
}

function stage(
  format: StageFormat,
  name: string,
  overrides: Partial<StageConfig>,
  extra: { seeding?: StageDraft['seeding']; startsAt?: number } = {},
): StageDraft {
  const draft: StageDraft = { name, format, config: defaultStageConfig(format, overrides), seeding: extra.seeding ?? 'elo' }
  if (extra.startsAt != null) draft.startsAt = new Date(extra.startsAt).toISOString()
  return draft
}

const PRO_POINTS: PlacementPoints[] = [
  { from: 1, to: 1, points: 1500 },
  { from: 2, to: 2, points: 1000 },
  { from: 3, to: 4, points: 600 },
  { from: 5, to: 8, points: 300 },
  { from: 9, to: 16, points: 150 },
  { from: 17, to: 999, points: 50 },
]

/**
 * Gera o banco de demonstração relativo a `now`.
 */
export function buildSeed(now: Date = new Date()): Database {
  const NOW = now.getTime()
  const db = createEmptyDb()
  const rng = createRng('cs2-arena:seed:v1')
  const ids = createSequentialIdFactory()
  const ctx: EngineContext = { now: new Date(NOW), ids, notify: false }
  /** Notificações só para a última semana (o resto do histórico não gera aviso). */
  const notifyFrom = NOW - 7 * DAY
  let quiet = false
  const at = (t: number) => {
    ctx.now = new Date(Math.min(t, NOW))
    ctx.notify = !quiet && t >= notifyFrom
  }
  const silently = (fn: () => void) => {
    quiet = true
    ctx.notify = false
    try {
      fn()
    } finally {
      quiet = false
      ctx.notify = ctx.now.getTime() >= notifyFrom
    }
  }
  const act = <T>(userId: ID, label: string, fn: (env: ActionEnv) => Result<T>): T => {
    const me = db.users[userId]
    ctx.actorId = userId
    const r = fn({ w: db, me, ctx })
    delete ctx.actorId
    if (!r.ok) throw new Error(`[seed] ${label}: ${r.error}`)
    return r.value
  }
  const iso = (t: number) => new Date(t).toISOString()
  const r5 = (offset: number) => floorTo(NOW + offset, 5 * MINUTE)

  /* ── Temporadas ── */
  const year = now.getUTCFullYear()
  const activeStart = Math.min(Date.UTC(year, 0, 1, 3), NOW - 120 * DAY)
  const activeEnd = Math.max(Date.UTC(year, 11, 31, 23, 59, 59), NOW + 60 * DAY)
  const prevEnd = activeStart - 1000
  const prevStart = prevEnd - 365 * DAY
  const prevSeason: Season = {
    id: `s_${year - 1}`,
    name: `Temporada ${year - 1}`,
    startsAt: iso(prevStart),
    endsAt: iso(prevEnd),
    active: false,
  }
  const activeSeason: Season = {
    id: `s_${year}`,
    name: `Temporada ${year}`,
    startsAt: iso(activeStart),
    endsAt: iso(activeEnd),
    active: true,
  }
  db.seasons[prevSeason.id] = prevSeason
  db.seasons[activeSeason.id] = activeSeason

  /* ── Usuários e times ── */
  const userRng = rng.fork('users')
  const usedNicks = new Set<string>(['sabiá', 'pipoca', 'tiziu', 'admin arena'])
  const nickFor = (r: Rng): string => {
    for (let i = 0; i < 50; i++) {
      const base = r.pick(NICK_BASES)
      const suffix = r.pick(NICK_SUFFIXES)
      const style = r.int(0, 9)
      let nick = base + suffix
      if (style === 0) nick = nick.toUpperCase()
      else if (style <= 3) nick = nick.charAt(0).toUpperCase() + nick.slice(1)
      if (!usedNicks.has(nick.toLowerCase())) {
        usedNicks.add(nick.toLowerCase())
        return nick
      }
    }
    const fallback = `jogador${usedNicks.size}`
    usedNicks.add(fallback)
    return fallback
  }
  const steamId = (r: Rng) => `7656119${String(r.int(0, 9_999_999_999)).padStart(10, '0')}`
  const levelFor = (strength: number, r: Rng) =>
    Math.max(3, Math.min(21, Math.round(9 + (strength - 900) / 30 + r.int(-3, 3))))

  const createUser = (fields: Partial<User> & Pick<User, 'id' | 'nickname'>, r: Rng, createdAt: number, strength = 1000): User => {
    const user: User = {
      steamId: steamId(r),
      avatarUrl: null,
      avatarHue: r.int(0, 359),
      role: 'player',
      country: 'BR',
      state: r.pick(UFS),
      positions: [],
      gcLevel: levelFor(strength, r),
      createdAt: iso(createdAt),
      teamId: null,
      bannedAt: null,
      ...fields,
    }
    if (user.realName === undefined && r.chance(0.75)) user.realName = `${r.pick(FIRST_NAMES)} ${r.pick(LAST_NAMES)}`
    if (user.gcProfileUrl === undefined && r.chance(0.7)) user.gcProfileUrl = `https://gamersclub.com.br/player/${r.int(180_000, 2_900_000)}`
    if (user.bio === undefined && r.chance(0.35)) user.bio = r.pick(PLAYER_BIOS)
    db.users[user.id] = user
    return user
  }

  const ADMIN = DEMO_USER_IDS.admin
  createUser(
    {
      id: ADMIN,
      nickname: 'Admin Arena',
      realName: 'Organização CS2 Arena',
      role: 'admin',
      state: 'SP',
      positions: [],
      gcLevel: 15,
      bio: 'Organização dos campeonatos do CS2 Arena. Dúvidas? Abra um ticket no suporte.',
      gcProfileUrl: 'https://gamersclub.com.br/player/1000001',
    },
    userRng.fork('admin'),
    prevStart - 400 * DAY,
  )

  const strength = new Map<ID, number>()
  const teamIdOf = (tag: string) => `t_${tag.toLowerCase()}`

  for (const spec of TEAM_SPECS) {
    const r = userRng.fork(`team:${spec.tag}`)
    const teamId = teamIdOf(spec.tag)
    strength.set(teamId, spec.strength)
    const createdAt = prevStart - r.int(20, 260) * DAY
    const roles = r.shuffle(ROLE_ROTATION)
    const extras: RosterSlot[] =
      spec.tag === 'LOBO' ? ['reserve'] : spec.tag === 'CAPI' ? ['reserve', 'coach'] : spec.tag === 'QQ' || spec.tag === 'BOTO' ? [] : r.chance(0.35) ? (r.chance(0.3) ? ['reserve', 'coach'] : ['reserve']) : r.chance(0.15) ? ['coach'] : []
    const slots: RosterSlot[] = ['starter', 'starter', 'starter', 'starter', 'starter', ...extras]
    const members: TeamMember[] = []
    let captainId = ''
    slots.forEach((slot, i) => {
      let id: ID
      let fixed: Partial<User> = {}
      if (spec.tag === 'LOBO' && i === 0) {
        id = DEMO_USER_IDS.captain
        fixed = { nickname: 'Sabiá', realName: 'Rafael Sabino', state: 'SP', bio: 'Capitão do Lobo Guará. Call tranquila, mira nervosa.', gcLevel: 17, gcProfileUrl: 'https://gamersclub.com.br/player/2214587' }
      } else if (spec.tag === 'CAPI' && i === 1) {
        id = DEMO_USER_IDS.player
        fixed = { nickname: 'Pipoca', realName: 'Lucas Pereira', state: 'PR', bio: 'AWP da Capivara Tática. Estoura na hora certa.', gcLevel: 16 }
      } else {
        id = ids('u')
      }
      const positions: PlayerPosition[] =
        slot === 'coach' ? ['coach'] : slot === 'reserve' ? ['rifler', r.pick(ROLE_ROTATION)] : [roles[i] as PlayerPosition]
      if (slot === 'starter' && r.chance(0.35)) positions.push(r.pick(['rifler', 'support', 'entry'] as PlayerPosition[]))
      const joinedAt = i === 0 ? createdAt : createdAt + r.int(0, 30) * DAY
      const user = createUser(
        {
          id,
          nickname: (fixed.nickname as string | undefined) ?? nickFor(r),
          positions: [...new Set(positions)],
          teamId,
          state: r.chance(0.7) ? spec.state : r.pick(UFS),
          ...fixed,
        },
        r,
        joinedAt - r.int(5, 300) * DAY,
        spec.strength,
      )
      if (i === 0) captainId = user.id
      members.push({ userId: user.id, slot, joinedAt: iso(joinedAt) })
      db.memberships.push({ userId: user.id, teamId, joinedAt: iso(joinedAt), leftAt: null })
    })
    const team: Team = {
      id: teamId,
      name: spec.name,
      tag: spec.tag,
      logoUrl: null,
      color: spec.color,
      captainId,
      members,
      state: spec.state,
      bio: spec.bio,
      createdAt: iso(createdAt),
      elo: ELO_INITIAL,
      disbandedAt: null,
      bannedAt: null,
    }
    if (spec.socials) team.socials = spec.socials
    db.teams[teamId] = team
  }

  // Free agents (sem time)
  const faRng = userRng.fork('free-agents')
  const demoFa = createUser(
    {
      id: DEMO_USER_IDS.freeAgent,
      nickname: 'Tiziu',
      realName: 'Caio Nogueira',
      state: 'AM',
      positions: ['entry', 'rifler'],
      gcLevel: 14,
      bio: 'Entry agressivo procurando time sério para a temporada. Ex-Boto Rosa.',
      gcProfileUrl: 'https://gamersclub.com.br/player/2675310',
    },
    faRng.fork('demo'),
    prevStart - 90 * DAY,
  )
  const freeAgents: User[] = [demoFa]
  for (let i = 0; i < 11; i++) {
    const r = faRng.fork(`fa:${i}`)
    const s = r.int(900, 1180)
    freeAgents.push(
      createUser(
        { id: ids('u'), nickname: nickFor(r), positions: r.sample(['entry', 'awp', 'igl', 'support', 'lurker', 'rifler'] as PlayerPosition[], r.int(1, 2)) },
        r,
        prevStart - 100 * DAY - r.int(0, 300) * DAY,
        s,
      ),
    )
  }
  const bannedUser = createUser(
    { id: ids('u'), nickname: 'Fantasma', positions: ['awp'], bio: 'Conta suspensa.' },
    faRng.fork('banned'),
    prevStart + 30 * DAY,
    1100,
  )

  // Ex-jogadores (histórico de elencos)
  const formerSpells: [User, string, number, number][] = [
    [demoFa, 'BOTO', prevStart + 20 * DAY, NOW - 70 * DAY],
    [freeAgents[1] as User, 'MULA', prevStart + 60 * DAY, prevEnd - 30 * DAY],
    [freeAgents[2] as User, 'SACI', prevStart + 10 * DAY, prevStart + 200 * DAY],
    [freeAgents[3] as User, 'LOBO', prevStart - 60 * DAY, prevStart + 40 * DAY],
    [bannedUser, 'CNG', prevStart + 45 * DAY, NOW - 15 * DAY],
  ]
  for (const [user, tag, joined, left] of formerSpells) {
    const teamCreated = Date.parse(db.teams[teamIdOf(tag)]?.createdAt ?? iso(prevStart))
    const start = Math.max(joined, teamCreated + 5 * DAY, Date.parse(user.createdAt) + DAY)
    db.memberships.push({ userId: user.id, teamId: teamIdOf(tag), joinedAt: iso(start), leftAt: iso(Math.max(left, start + 20 * DAY)) })
  }
  db.memberships.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))

  const captainOf = (teamId: ID) => db.teams[teamId]?.captainId as ID
  const rosterOf = (teamId: ID) => (db.teams[teamId]?.members ?? []).map((m) => m.userId)

  /* ── Campeonatos: helpers ── */

  const createTournament = (spec: TournamentSpec, publishAt?: number): ID => {
    at(spec.createdAt)
    const draft: TournamentDraft = {
      name: spec.name,
      tagline: spec.tagline,
      description: spec.description,
      rules: DEFAULT_RULES,
      seasonId: spec.seasonId,
      status: 'draft',
      bannerColors: spec.bannerColors,
      tier: spec.tier,
      region: spec.region,
      minTeams: spec.minTeams,
      maxTeams: spec.maxTeams,
      minRoster: 5,
      maxRoster: 8,
      registrationOpensAt: iso(spec.registrationOpensAt),
      registrationClosesAt: iso(spec.registrationClosesAt),
      startsAt: iso(spec.startsAt),
      checkInOpensMinutes: 30,
      checkInClosesMinutes: 5,
      reportConfirmMinutes: 60,
      placementPoints: (spec.placementPoints ?? DEFAULT_PLACEMENT_POINTS).map((p) => ({ ...p })),
      featured: spec.featured ?? false,
      stages: spec.stages,
    }
    if (spec.prize) draft.prize = spec.prize
    if (spec.prizePool != null) draft.prizePool = spec.prizePool
    if (spec.minGcLevel != null) draft.minGcLevel = spec.minGcLevel
    const id = act(ADMIN, `criar ${spec.name}`, (env) => A.adminSaveTournament(env, draft))
    if (publishAt != null) {
      at(publishAt)
      act(ADMIN, `abrir inscrições ${spec.name}`, (env) => A.adminSetTournamentStatus(env, id, 'registration'))
    }
    return id
  }

  const register = (tournamentId: ID, teamIds: ID[], from: number, to: number) => {
    const r = rng.fork(`reg:${tournamentId}`)
    const times = teamIds.map(() => r.int(from, to)).sort((a, b) => a - b)
    teamIds.forEach((teamId, i) => {
      at(times[i] as number)
      act(captainOf(teamId), `inscrever ${teamId}`, (env) => A.registerTeam(env, tournamentId, rosterOf(teamId)))
    })
  }

  const approve = (tournamentId: ID, teamIds: ID[], from: number, stepMinutes = 7) => {
    teamIds.forEach((teamId, i) => {
      const reg = Object.values(db.registrations).find((x) => x.tournamentId === tournamentId && x.teamId === teamId)
      if (!reg) throw new Error(`[seed] inscrição não encontrada: ${teamId}`)
      at(from + i * stepMinutes * MINUTE)
      act(ADMIN, `aprovar ${teamId}`, (env) => A.adminSetRegistrationStatus(env, reg.id, 'approved'))
    })
  }

  const closeAndGenerate = (tournamentId: ID, closeAt: number, generateAt: number) => {
    at(closeAt)
    act(ADMIN, 'fechar inscrições', (env) => A.adminSetTournamentStatus(env, tournamentId, 'registration_closed'))
    at(generateAt)
    const first = tournamentStages(db, tournamentId)[0]
    if (!first) throw new Error('[seed] campeonato sem estágios')
    act(ADMIN, 'gerar estágio 1', (env) => A.adminGenerateStage(env, first.id))
  }

  /* ── Partidas ── */

  const strengthOf = (teamId: ID | null) => (teamId ? (strength.get(teamId) ?? 1000) : 1000)
  const sideTeam = (m: Match, side: Side) => (side === 'A' ? m.teamAId : m.teamBId) as ID
  const other = (side: Side): Side => (side === 'A' ? 'B' : 'A')

  /** Alguém do elenco faz o check-in (normalmente o capitão). */
  const checkInBy = (m: Match, side: Side, r: Rng): ID => {
    const teamId = sideTeam(m, side)
    const roster = rosterOf(teamId)
    return r.chance(0.7) ? captainOf(teamId) : (r.pick(roster) as ID)
  }

  const simulate = (m: Match, plan: MatchPlan, r: Rng) =>
    simulateMatchResult(r, m.bestOf, strengthOf(m.teamAId), strengthOf(m.teamBId), plan.winner ? { forceWinner: plan.winner } : {})

  const reportInput = (sim: ReturnType<typeof simulate>) => ({
    scoreA: sim.scoreA,
    scoreB: sim.scoreB,
    matchUrl: sim.matchUrl,
    ...(sim.maps ? { maps: sim.maps } : {}),
  })

  const durationOf = (m: Match, sim: ReturnType<typeof simulate>, r: Rng) =>
    (m.bestOf === 1 ? r.int(42, 58) : (sim.maps?.length ?? m.bestOf) * r.int(44, 54)) * MINUTE

  /** Joga a partida inteira com as ações do store, do check-in à confirmação. */
  const playMatch = (matchId: ID, plan: MatchPlan) => {
    const r = createRng(`cs2-arena:match:${matchId}`)
    let m = db.matches[matchId] as Match
    let mode: PlayMode = plan.mode ?? 'normal'
    const knownAt = Math.max(0, ...m.events.map((e) => Date.parse(e.at)))
    if (mode === 'rescheduled' && knownAt > (checkInWindow(db, m)?.opensAt ?? 0) - 4 * HOUR) mode = 'normal'
    if (mode === 'rescheduled') {
      const win = checkInWindow(db, m) as NonNullable<ReturnType<typeof checkInWindow>>
      at(win.opensAt - 3 * HOUR)
      const newTime = win.scheduledAt + 60 * MINUTE
      act(ADMIN, 'reagendar', (env) => A.adminRescheduleMatch(env, matchId, iso(newTime)))
      m = db.matches[matchId] as Match
      mode = 'normal'
    }
    const win = checkInWindow(db, m) as NonNullable<ReturnType<typeof checkInWindow>>
    const sim = simulate(m, plan, r)
    const winnerSide: Side = sim.winner
    const tA = win.opensAt + r.int(1, 14) * MINUTE
    const tB = win.opensAt + r.int(1, 20) * MINUTE

    if (mode === 'walkover') {
      at(winnerSide === 'A' ? tA : tB)
      act(checkInBy(m, winnerSide, r), 'check-in', (env) => A.checkIn(env, matchId))
      at(win.closesAt + 30_000)
      processMatchDeadline(db, matchId, ctx)
      return
    }

    const order: Side[] = tA <= tB ? ['A', 'B'] : ['B', 'A']
    for (const side of order) {
      at(side === 'A' ? tA : tB)
      act(checkInBy(db.matches[matchId] as Match, side, r), 'check-in', (env) => A.checkIn(env, matchId))
    }
    m = db.matches[matchId] as Match
    if (r.chance(0.75) && m.lobby.hostTeamId) {
      at(win.scheduledAt - r.int(2, 4) * MINUTE)
      act(captainOf(m.lobby.hostTeamId), 'link da sala', (env) =>
        A.setLobbyRoomUrl(env, matchId, `https://gamersclub.com.br/lobby/${r.int(4_000_000, 9_999_999)}`),
      )
    }

    const reportAt = win.scheduledAt + durationOf(m, sim, r)
    const reporter: Side = r.chance(0.6) ? winnerSide : other(winnerSide)
    at(reportAt)
    act(captainOf(sideTeam(m, reporter)), 'reportar placar', (env) => A.reportScore(env, matchId, reportInput(sim)))
    const t = db.tournaments[m.tournamentId] as Tournament

    if (mode === 'auto_confirm') {
      at(reportAt + t.reportConfirmMinutes * MINUTE + 40_000)
      processMatchDeadline(db, matchId, ctx)
      return
    }
    if (mode === 'dispute_resolved') {
      const contester = other(reporter)
      at(reportAt + r.int(4, 9) * MINUTE)
      act(captainOf(sideTeam(m, contester)), 'contestar', (env) =>
        A.contestScore(env, matchId, {
          scoreA: sim.scoreB,
          scoreB: sim.scoreA,
          matchUrl: fakeGamersClubUrl(r),
          reason: 'O placar informado está invertido. A partida na GamersClub mostra a nossa vitória.',
        }),
      )
      const disputeId = db.matches[matchId]?.disputeId as ID
      at(reportAt + r.int(25, 40) * MINUTE)
      act(ADMIN, 'mensagem da disputa', (env) =>
        A.adminDisputeMessage(env, disputeId, 'Recebemos os dois reportes. Estamos conferindo os links da partida na GamersClub.', false),
      )
      at(reportAt + r.int(55, 80) * MINUTE)
      act(ADMIN, 'resolver disputa', (env) =>
        A.adminResolveDispute(env, disputeId, {
          scoreA: sim.scoreA,
          scoreB: sim.scoreB,
          winnerId: sideTeam(m, winnerSide),
          note: 'Placar conferido no link da GamersClub enviado no reporte original.',
        }),
      )
      return
    }
    at(reportAt + r.int(2, 12) * MINUTE)
    act(captainOf(sideTeam(m, other(reporter))), 'confirmar placar', (env) => A.confirmScore(env, matchId))
  }

  /** Avança/finaliza campeonatos cujo estágio atual terminou (o admin age 30 min depois da última partida). */
  const maybeAdvance = (tournamentId: ID, until: number): boolean => {
    const t = db.tournaments[tournamentId]
    if (!t || t.status !== 'ongoing') return false
    const stages = tournamentStages(db, tournamentId)
    if (stages.some((s) => s.status === 'ongoing')) return false
    const last = [...stages].reverse().find((s) => s.status === 'finished')
    if (!last) return false
    const lastDecided = Math.max(...stageMatches(db, last.id).map((x) => Date.parse(x.result?.decidedAt ?? x.scheduledAt ?? iso(0))))
    const when = lastDecided + 30 * MINUTE
    if (when > until) return false
    at(when)
    act(ADMIN, `avançar ${t.name}`, (env) => A.adminAdvanceStage(env, tournamentId))
    return true
  }

  interface SnapshotPlan {
    at: number
    seasonId: ID
  }

  /** Joga, em ordem de horário, todas as partidas marcadas até `until` dos campeonatos informados. */
  const runUntil = (tournamentIds: ID[], until: number, decide: Decider, snapshots: SnapshotPlan[] = []) => {
    const pendingSnapshots = [...snapshots].sort((a, b) => a.at - b.at)
    const flush = (limit: number) => {
      while (pendingSnapshots.length && (pendingSnapshots[0] as SnapshotPlan).at <= limit) {
        const s = pendingSnapshots.shift() as SnapshotPlan
        at(s.at)
        takeRankingSnapshot(db, s.seasonId, ctx)
      }
    }
    for (let guard = 0; guard < 2000; guard++) {
      let advanced = false
      for (const id of tournamentIds) advanced = maybeAdvance(id, until) || advanced
      const next = Object.values(db.matches)
        .filter(
          (m) =>
            tournamentIds.includes(m.tournamentId) &&
            m.status === 'scheduled' &&
            !!m.teamAId &&
            !!m.teamBId &&
            !!m.scheduledAt &&
            Date.parse(m.scheduledAt) <= until,
        )
        .sort((a, b) => (a.scheduledAt as string).localeCompare(b.scheduledAt as string) || a.id.localeCompare(b.id))[0]
      if (!next) {
        if (advanced) continue
        break
      }
      flush(Date.parse(next.scheduledAt as string) - 45 * MINUTE)
      playMatch(next.id, decide(next) ?? {})
    }
    flush(until)
  }

  /** Roteiro: times que vencem todas as partidas do campeonato + variedade (W.O., auto-confirmação, disputa). */
  const scripted =
    (champions: ID[], custom?: (m: Match) => MatchPlan | undefined): Decider =>
    (m) => {
      const fixed = custom?.(m)
      if (fixed) return fixed
      const r = createRng(`cs2-arena:plan:${m.id}`)
      let winner: Side | undefined
      if (m.teamAId && champions.includes(m.teamAId)) winner = 'A'
      else if (m.teamBId && champions.includes(m.teamBId)) winner = 'B'
      const isFinal = !m.nextMatchId && (m.side === 'upper' || m.side === 'grand_final' || m.side === 'third_place')
      const roll = r.next()
      let mode: PlayMode = 'normal'
      if (!isFinal) {
        if (roll < 0.04) mode = 'walkover'
        else if (roll < 0.09) mode = 'auto_confirm'
        else if (roll < 0.12) mode = 'dispute_resolved'
        else if (roll < 0.14) mode = 'rescheduled'
      }
      return { ...(winner ? { winner } : {}), mode }
    }

  const T = teamIdOf

  /* ── Temporada anterior ── */

  const a1Start = brtAt(prevStart + 100 * DAY, 20)
  const a1 = createTournament(
    {
      name: `Copa Arena Abertura ${year - 1}`,
      tagline: 'O pontapé inicial da temporada: 16 times, mata-mata em MD3.',
      description:
        'A primeira copa da temporada reuniu 16 times em eliminação simples, todas as séries em melhor de 3 e disputa de terceiro lugar.',
      seasonId: prevSeason.id,
      tier: 'open',
      region: 'Brasil',
      prize: 'R$ 2.000 + medalhas',
      prizePool: 2000,
      bannerColors: ['#FFB21A', '#FF5A1F'],
      minTeams: 8,
      maxTeams: 16,
      createdAt: a1Start - 30 * DAY,
      registrationOpensAt: a1Start - 25 * DAY,
      registrationClosesAt: a1Start - 3 * DAY,
      startsAt: a1Start,
      stages: [stage('single_elim', 'Mata-mata', { bestOf: 3, finalBestOf: 3, thirdPlaceMatch: true, roundIntervalMinutes: 1440 })],
    },
    a1Start - 25 * DAY,
  )
  const a1Teams = ['FNX', 'TPST', 'LOBO', 'CAPI', 'ONCA', 'BTT', 'TRV', 'MDC', 'VRG', 'MARE', 'CNG', 'GRA', 'SACI', 'BDT', 'TCN', 'IPE'].map(T)
  register(a1, a1Teams, a1Start - 24 * DAY, a1Start - 5 * DAY)
  approve(a1, a1Teams, a1Start - 3 * DAY + 2 * HOUR)
  closeAndGenerate(a1, a1Start - 2 * DAY, a1Start - 1 * DAY)
  runUntil([a1], Infinity, scripted([T('FNX')]))

  const a2Start = brtAt(prevStart + 230 * DAY, 19)
  const a2 = createTournament(
    {
      name: 'Liga Cerrado Open',
      tagline: 'Dupla eliminação: perdeu uma, ainda dá para buscar o título.',
      description: 'Oito times em dupla eliminação, séries em MD3 e grande final em MD5 com reset de chave.',
      seasonId: prevSeason.id,
      tier: 'amateur',
      region: 'Centro-Oeste',
      prize: 'R$ 1.500',
      prizePool: 1500,
      bannerColors: ['#CA8A04', '#65A30D'],
      minTeams: 6,
      maxTeams: 8,
      createdAt: a2Start - 28 * DAY,
      registrationOpensAt: a2Start - 21 * DAY,
      registrationClosesAt: a2Start - 2 * DAY,
      startsAt: a2Start,
      stages: [stage('double_elim', 'Chave dupla', { bestOf: 3, finalBestOf: 5, grandFinalReset: true, roundIntervalMinutes: 240 })],
    },
    a2Start - 21 * DAY,
  )
  const a2Teams = ['LOBO', 'FNX', 'ONCA', 'BTT', 'CRD', 'KRKN', 'CURU', 'IARA'].map(T)
  register(a2, a2Teams, a2Start - 20 * DAY, a2Start - 4 * DAY)
  approve(a2, a2Teams, a2Start - 2 * DAY + HOUR)
  closeAndGenerate(a2, a2Start - 2 * DAY + 3 * HOUR, a2Start - 1 * DAY)
  runUntil([a2], Infinity, scripted([T('LOBO')]))

  const g2Start = brtAt(prevStart + 300 * DAY, 21)
  const g2 = createTournament(
    {
      name: 'Torneio Relâmpago Noturno',
      tagline: 'Uma noite, oito times, tudo em MD1.',
      description: 'Torneio rápido de uma noite só, em eliminação simples e MD1.',
      seasonId: prevSeason.id,
      tier: 'open',
      region: 'Brasil',
      prize: 'R$ 500',
      prizePool: 500,
      bannerColors: ['#7C3AED', '#EC4899'],
      minTeams: 8,
      maxTeams: 8,
      createdAt: g2Start - 15 * DAY,
      registrationOpensAt: g2Start - 12 * DAY,
      registrationClosesAt: g2Start - DAY,
      startsAt: g2Start,
      stages: [stage('single_elim', 'Chave', { bestOf: 1, finalBestOf: 1, roundIntervalMinutes: 75 })],
    },
    g2Start - 12 * DAY,
  )
  const g2Teams = ['GUAR', 'QQ', 'BOTO', 'MULA', 'JGD', 'NBL', 'PMP', 'SRT5'].map(T)
  register(g2, g2Teams, g2Start - 11 * DAY, g2Start - 2 * DAY)
  approve(g2, g2Teams, g2Start - DAY + HOUR)
  closeAndGenerate(g2, g2Start - DAY + 2 * HOUR, g2Start - 6 * HOUR)
  runUntil([g2], Infinity, scripted([T('GUAR')]))
  at(g2Start + 12 * DAY)
  act(ADMIN, 'arquivar g2', (env) =>
    A.adminDeleteTournament(
      env,
      g2,
      'Resultados anulados: a organização confirmou contas irregulares no elenco campeão. A premiação não foi paga.',
    ),
  )
  at(prevEnd - HOUR)
  takeRankingSnapshot(db, prevSeason.id, ctx)

  /* ── Temporada ativa: campeonatos finalizados ── */

  const a3Start = brtAt(NOW - 95 * DAY, 20)
  const a3 = createTournament(
    {
      name: 'Desafio das Capitais',
      tagline: 'Fase de grupos e playoffs entre oito capitais.',
      description: 'Dois grupos de quatro em turno único (MD1). Os dois melhores de cada grupo vão para os playoffs em MD3.',
      seasonId: activeSeason.id,
      tier: 'amateur',
      region: 'Brasil',
      prize: 'R$ 3.000',
      prizePool: 3000,
      bannerColors: ['#06B6D4', '#2563EB'],
      minTeams: 8,
      maxTeams: 8,
      createdAt: a3Start - 30 * DAY,
      registrationOpensAt: a3Start - 26 * DAY,
      registrationClosesAt: a3Start - 4 * DAY,
      startsAt: a3Start,
      stages: [
        stage('round_robin', 'Fase de grupos', { groups: 2, bestOf: 1, advancePerGroup: 2, roundIntervalMinutes: 1440 }),
        stage('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 3, roundIntervalMinutes: 1440 }, { seeding: 'previous_stage', startsAt: a3Start + 4 * DAY }),
      ],
    },
    a3Start - 26 * DAY,
  )
  const a3Teams = ['CAPI', 'FNX', 'MARE', 'TRV', 'CHQ', 'ARA', 'CATG', 'PRK'].map(T)
  register(a3, a3Teams, a3Start - 25 * DAY, a3Start - 6 * DAY)
  approve(a3, a3Teams, a3Start - 4 * DAY + HOUR)
  closeAndGenerate(a3, a3Start - 3 * DAY, a3Start - 2 * DAY)
  runUntil([a3], Infinity, scripted([T('CAPI')]), [{ at: a3Start + 20 * DAY, seasonId: activeSeason.id }])

  const a4Start = brtAt(NOW - 40 * DAY, 19)
  const a4 = createTournament(
    {
      name: `Arena Masters ${year}`,
      tagline: 'O torneio de elite da temporada: suíço + playoffs.',
      description:
        'Dezesseis times no sistema suíço (MD1, 3 vitórias classificam, 3 derrotas eliminam). Os oito classificados disputam os playoffs em MD3, com final em MD5.',
      seasonId: activeSeason.id,
      tier: 'pro',
      region: 'Brasil',
      prize: 'R$ 5.000 + troféu',
      prizePool: 5000,
      bannerColors: ['#F43F5E', '#FFB21A'],
      minTeams: 16,
      maxTeams: 16,
      createdAt: a4Start - 30 * DAY,
      registrationOpensAt: a4Start - 25 * DAY,
      registrationClosesAt: a4Start - 4 * DAY,
      startsAt: a4Start,
      placementPoints: PRO_POINTS,
      stages: [
        stage('swiss', 'Fase suíça', { bestOf: 1, advancePerGroup: 8, swissWins: 3, swissLosses: 3, roundIntervalMinutes: 1440 }),
        stage('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 5, roundIntervalMinutes: 1440 }, { seeding: 'previous_stage', startsAt: a4Start + 6 * DAY }),
      ],
    },
    a4Start - 25 * DAY,
  )
  const a4Teams = ['TPST', 'FNX', 'LOBO', 'CAPI', 'ONCA', 'BTT', 'TRV', 'MDC', 'SACI', 'VRG', 'CNG', 'KRKN', 'IPE', 'BDT', 'GRA', 'CRD'].map(T)
  register(a4, a4Teams, a4Start - 24 * DAY, a4Start - 5 * DAY)
  approve(a4, a4Teams, a4Start - 4 * DAY + HOUR, 5)
  closeAndGenerate(a4, a4Start - 3 * DAY, a4Start - 2 * DAY)
  runUntil([a4], Infinity, scripted([T('TPST')]), [{ at: a4Start + 16 * DAY, seasonId: activeSeason.id }])

  /* ── Arquivado (temporada ativa): cancelado antes de começar ── */

  const g1Start = brtAt(NOW - 12 * DAY, 20)
  const g1 = createTournament(
    {
      name: 'Copa Litoral Solidária',
      tagline: 'Copa beneficente com inscrição solidária.',
      description: 'Copa beneficente em eliminação simples (MD1). As inscrições arrecadariam alimentos para instituições do litoral.',
      seasonId: activeSeason.id,
      tier: 'open',
      region: 'Litoral',
      prize: 'R$ 1.000',
      prizePool: 1000,
      bannerColors: ['#0EA5E9', '#14B8A6'],
      minTeams: 8,
      maxTeams: 16,
      createdAt: g1Start - 30 * DAY,
      registrationOpensAt: g1Start - 26 * DAY,
      registrationClosesAt: g1Start - 2 * DAY,
      startsAt: g1Start,
      stages: [stage('single_elim', 'Chave', { bestOf: 1, finalBestOf: 3, roundIntervalMinutes: 90 })],
    },
    g1Start - 26 * DAY,
  )
  register(g1, ['KRKN', 'PRK', 'JGD', 'CATG', 'SRT5'].map(T), g1Start - 25 * DAY, g1Start - 18 * DAY)
  approve(g1, ['KRKN', 'PRK'].map(T), g1Start - 17 * DAY)
  at(g1Start - 15 * DAY)
  act(ADMIN, 'arquivar g1', (env) =>
    A.adminDeleteTournament(env, g1, 'Patrocinador desistiu da premiação e o campeonato foi cancelado antes do início.'),
  )

  // Convite antigo do Lobo Guará (antes do elenco travar), recusado pelo jogador
  at(NOW - 10 * DAY)
  act(captainOf(T('LOBO')), 'convite LOBO', (env) =>
    A.inviteToTeam(env, T('LOBO'), (freeAgents[4] as User).id, 'Precisamos de um reserva para a temporada. Bora?'),
  )
  at(NOW - 9 * DAY)
  {
    const fa4 = (freeAgents[4] as User).id
    const loboInvite = Object.values(db.invites).find(
      (i) => i.teamId === T('LOBO') && i.userId === fa4 && i.status === 'pending',
    )
    if (!loboInvite) throw new Error('[seed] convite LOBO não encontrado')
    act(fa4, 'recusar convite LOBO', (env) => A.respondInvite(env, loboInvite.id, false))
  }

  /* ── Em andamento: (c) grupos → dupla eliminação; (b) suíço → playoffs ── */

  const cGroupsStart = floorTo(NOW - 6 * DAY - 4 * HOUR, 30 * MINUTE)
  const cPlayoffsStart = floorTo(NOW - 2 * DAY - 8 * HOUR, 30 * MINUTE)
  const c = createTournament(
    {
      name: 'Liga Arena Série A',
      tagline: 'Grupos em MD1 e playoffs em dupla eliminação.',
      description:
        'Quatro grupos de quatro em turno único (MD1). Os dois primeiros de cada grupo avançam para a dupla eliminação em MD3, com grande final em MD5 e reset de chave.',
      seasonId: activeSeason.id,
      tier: 'amateur',
      region: 'Brasil',
      prize: 'R$ 4.000',
      prizePool: 4000,
      bannerColors: ['#22A06B', '#0EA5E9'],
      minTeams: 12,
      maxTeams: 16,
      createdAt: NOW - 22 * DAY,
      registrationOpensAt: NOW - 20 * DAY,
      registrationClosesAt: NOW - 8 * DAY,
      startsAt: cGroupsStart,
      stages: [
        stage('round_robin', 'Fase de grupos', { groups: 4, bestOf: 1, advancePerGroup: 2, roundIntervalMinutes: 1440 }),
        stage(
          'double_elim',
          'Playoffs',
          { bestOf: 3, finalBestOf: 5, grandFinalReset: true, roundIntervalMinutes: 1440 },
          { seeding: 'previous_stage', startsAt: cPlayoffsStart },
        ),
      ],
    },
    NOW - 20 * DAY,
  )
  const cTeams = ['LOBO', 'ONCA', 'CRD', 'CURU', 'ARA', 'PRK', 'CHQ', 'PMP', 'JGD', 'MULA', 'IARA', 'NBL', 'KRKN', 'CATG', 'SRT5', 'GUAR'].map(T)
  register(c, cTeams, NOW - 19 * DAY, NOW - 9 * DAY)
  approve(c, cTeams, NOW - 8 * DAY + 2 * HOUR, 4)
  closeAndGenerate(c, NOW - 7 * DAY - 12 * HOUR, NOW - 7 * DAY)

  const bStart = floorTo(NOW - 50 * HOUR, 30 * MINUTE)
  const b = createTournament(
    {
      name: 'Copa Arena Brasil',
      tagline: 'O maior campeonato da temporada: suíço em MD1 e playoffs em MD3.',
      description:
        'Dezesseis times no suíço (MD1): três vitórias classificam, três derrotas eliminam. Os oito classificados vão aos playoffs em MD3, com final em MD5. Todas as partidas na GamersClub.',
      seasonId: activeSeason.id,
      tier: 'pro',
      region: 'Brasil',
      prize: 'R$ 8.000 + vaga no Arena Masters',
      prizePool: 8000,
      bannerColors: ['#FFB21A', '#F43F5E'],
      minTeams: 16,
      maxTeams: 16,
      createdAt: NOW - 18 * DAY,
      registrationOpensAt: NOW - 15 * DAY,
      registrationClosesAt: NOW - 4 * DAY,
      startsAt: bStart,
      placementPoints: PRO_POINTS,
      featured: true,
      stages: [
        stage('swiss', 'Fase suíça', { bestOf: 1, advancePerGroup: 8, swissWins: 3, swissLosses: 3, roundIntervalMinutes: 1440 }),
        stage(
          'single_elim',
          'Playoffs',
          { bestOf: 3, finalBestOf: 5, roundIntervalMinutes: 1440 },
          { seeding: 'previous_stage', startsAt: brtAt(NOW + 3 * DAY, 20) },
        ),
      ],
    },
    NOW - 15 * DAY,
  )
  const bTeams = ['LOBO', 'CAPI', 'FNX', 'TPST', 'BTT', 'TRV', 'MDC', 'SACI', 'VRG', 'MARE', 'CNG', 'GRA', 'TCN', 'IPE', 'BDT', 'ONCA'].map(T)
  register(b, bTeams, NOW - 14 * DAY, NOW - 5 * DAY)
  approve(b, bTeams, NOW - 4 * DAY + HOUR, 4)
  closeAndGenerate(b, NOW - 3 * DAY - 12 * HOUR, NOW - 3 * DAY)

  const lobo = T('LOBO')
  const capi = T('CAPI')
  const cDecide = scripted([], (m) => {
    if (m.tournamentId !== c) return undefined
    const side: Side | null = m.teamAId === lobo ? 'A' : m.teamBId === lobo ? 'B' : null
    if (!side) return undefined
    const st = db.stages[m.stageId]
    if (st?.format === 'round_robin') return { winner: side, mode: 'normal' }
    if (m.side === 'upper' && m.round === 1) return { winner: other(side), mode: 'normal' }
    return { winner: side, mode: 'normal' }
  })
  // Capivara Tática chega 2-0 na rodada 3; o Lobo Guará chega com campanha diferente (nunca no mesmo confronto)
  const bDecide = scripted([], (m) => {
    if (m.tournamentId !== b) return undefined
    if (m.teamAId === capi || m.teamBId === capi) return { winner: m.teamAId === capi ? 'A' : 'B', mode: 'normal' }
    if (m.teamAId === lobo || m.teamBId === lobo) {
      const side: Side = m.teamAId === lobo ? 'A' : 'B'
      return { winner: m.round === 1 ? side : other(side), mode: 'normal' }
    }
    return undefined
  })
  runUntil(
    [c, b],
    NOW - 10 * HOUR,
    (m) => (m.tournamentId === c ? cDecide(m) : bDecide(m)),
    [
      { at: NOW - 7 * DAY - 6 * HOUR, seasonId: activeSeason.id },
      { at: NOW - 3 * DAY, seasonId: activeSeason.id },
      { at: NOW - 30 * HOUR, seasonId: activeSeason.id },
    ],
  )

  /* ── Hoje: estados ao vivo ── */

  type Step = { at: number; run: () => void }
  const steps: Step[] = []
  const step = (t: number, run: () => void) => steps.push({ at: t, run })
  /** Reagenda pelo admin (evento, notificação e auditoria) logo depois de a partida ser definida. */
  const reschedule = (matchId: ID, t: number) => {
    const m = db.matches[matchId] as Match
    if (m.scheduledAt === iso(t)) return
    const knownAt = Math.max(0, ...m.events.map((e) => Date.parse(e.at)))
    at(Math.min(knownAt + 20 * MINUTE, t - 6 * HOUR))
    act(ADMIN, 'reagendar (hoje)', (env) => A.adminRescheduleMatch(env, matchId, iso(t)))
  }
  const checkInAt = (matchId: ID, side: Side, t: number, who?: ID) =>
    step(t, () => {
      at(t)
      const m = db.matches[matchId] as Match
      act(who ?? captainOf(sideTeam(m, side)), 'check-in (hoje)', (env) => A.checkIn(env, matchId))
    })
  const reportAt = (matchId: ID, side: Side, t: number, score: { scoreA: number; scoreB: number; maps?: A.ReportScoreInput['maps'] }, matchUrl: string) =>
    step(t, () => {
      at(t)
      const m = db.matches[matchId] as Match
      act(captainOf(sideTeam(m, side)), 'reporte (hoje)', (env) =>
        A.reportScore(env, matchId, { scoreA: score.scoreA, scoreB: score.scoreB, matchUrl, ...(score.maps ? { maps: score.maps } : {}) }),
      )
    })

  // (c) Playoffs: rodada 2 da chave inferior
  const cLower2 = Object.values(db.matches).filter((m) => m.tournamentId === c && m.side === 'lower' && m.round === 2)
  for (const m of cLower2) {
    const r = createRng(`cs2-arena:today:${m.id}`)
    const loboSide: Side | null = m.teamAId === lobo ? 'A' : m.teamBId === lobo ? 'B' : null
    if (loboSide) {
      // Lobo Guará venceu e informou o placar: aguardando a confirmação do adversário
      const sched = r5(-95 * MINUTE)
      reschedule(m.id, sched)
      checkInAt(m.id, other(loboSide), sched - 27 * MINUTE)
      checkInAt(m.id, loboSide, sched - 24 * MINUTE)
      const sim = simulateMatchResult(r, m.bestOf, strengthOf(m.teamAId), strengthOf(m.teamBId), { forceWinner: loboSide })
      reportAt(m.id, loboSide, r5(-12 * MINUTE), sim, sim.matchUrl)
    } else if (m.teamAId && m.teamBId) {
      // Reportes divergentes: disputa aberta automaticamente
      const sched = r5(-135 * MINUTE)
      reschedule(m.id, sched)
      checkInAt(m.id, 'A', sched - 28 * MINUTE)
      checkInAt(m.id, 'B', sched - 22 * MINUTE)
      const sim = simulateMatchResult(r, m.bestOf, strengthOf(m.teamAId), strengthOf(m.teamBId))
      reportAt(m.id, sim.winner, r5(-32 * MINUTE), sim, sim.matchUrl)
      reportAt(m.id, other(sim.winner), r5(-24 * MINUTE), { scoreA: sim.scoreB, scoreB: sim.scoreA }, fakeGamersClubUrl(r))
      step(r5(-18 * MINUTE), () => {
        at(r5(-18 * MINUTE))
        const dm = db.matches[m.id] as Match
        if (dm.disputeId) {
          act(captainOf(sideTeam(dm, other(sim.winner))), 'mensagem na disputa', (env) =>
            A.disputeMessage(env, dm.disputeId as ID, 'Ganhamos o terceiro mapa na prorrogação. O link certo é o que enviamos no reporte.'),
          )
        }
      })
    }
  }

  // (b) Suíço: rodada 3 (hoje) com partidas em todos os estados
  const bRound3 = Object.values(db.matches)
    .filter((m) => m.tournamentId === b && m.round === 3)
    .sort((x, y) => x.position - y.position)
  const loboMatch = bRound3.find((m) => m.teamAId === lobo || m.teamBId === lobo)
  const capiMatch = bRound3.find((m) => m.teamAId === capi || m.teamBId === capi)
  const others = bRound3.filter((m) => m !== loboMatch && m !== capiMatch)

  const playToday = (m: Match, sched: number, plan: MatchPlan) => {
    reschedule(m.id, sched)
    step(sched - 30 * MINUTE, () => playMatch(m.id, plan))
  }
  const [f1, f2, f3, disputed, awaiting, later] = others
  if (f1) playToday(f1, r5(-4 * HOUR), { mode: 'normal' })
  if (f2) playToday(f2, r5(-210 * MINUTE), { mode: 'auto_confirm' })
  if (f3) playToday(f3, r5(-3 * HOUR), { mode: 'walkover' })
  if (disputed) {
    const sched = r5(-2 * HOUR)
    reschedule(disputed.id, sched)
    const r = createRng(`cs2-arena:today:${disputed.id}`)
    const sim = simulateMatchResult(r, disputed.bestOf, strengthOf(disputed.teamAId), strengthOf(disputed.teamBId))
    checkInAt(disputed.id, 'A', sched - 26 * MINUTE)
    checkInAt(disputed.id, 'B', sched - 21 * MINUTE)
    reportAt(disputed.id, sim.winner, r5(-65 * MINUTE), sim, sim.matchUrl)
    const loserSide = other(sim.winner)
    step(r5(-58 * MINUTE), () => {
      at(r5(-58 * MINUTE))
      act(captainOf(sideTeam(disputed, loserSide)), 'contestar (hoje)', (env) =>
        A.contestScore(env, disputed.id, {
          scoreA: sim.scoreB,
          scoreB: sim.scoreA,
          matchUrl: fakeGamersClubUrl(r),
          reason: 'O adversário inverteu o placar. Vencemos na prorrogação, está no link da nossa partida.',
        }),
      )
    })
    step(r5(-40 * MINUTE), () => {
      at(r5(-40 * MINUTE))
      const d = db.matches[disputed.id]?.disputeId as ID
      act(ADMIN, 'mensagem (hoje)', (env) =>
        A.adminDisputeMessage(env, d, 'Os dois links abrem partidas diferentes. Capitães, confirmem qual é a sala oficial deste confronto.', false),
      )
      act(ADMIN, 'nota interna (hoje)', (env) =>
        A.adminDisputeMessage(env, d, 'Conferir o horário de início dos dois links na GamersClub antes de decidir.', true),
      )
    })
    step(r5(-30 * MINUTE), () => {
      at(r5(-30 * MINUTE))
      const d = db.matches[disputed.id]?.disputeId as ID
      act(captainOf(sideTeam(disputed, sim.winner)), 'mensagem do capitão (hoje)', (env) =>
        A.disputeMessage(env, d, 'A sala oficial é a do nosso link: foi criada pelo anfitrião e o placar final está no histórico da GamersClub.'),
      )
    })
    step(r5(-50 * MINUTE), () => {
      at(r5(-50 * MINUTE))
      act(captainOf(sideTeam(disputed, loserSide)), 'ticket disputa', (env) =>
        A.openTicket(env, {
          category: 'dispute',
          subject: 'Placar invertido na Copa Arena Brasil',
          message: 'Contestamos o placar da rodada 3. Enviamos o link correto da GamersClub na disputa, podem conferir?',
          relatedMatchId: disputed.id,
        }),
      )
    })
  }
  if (awaiting) {
    const sched = r5(-80 * MINUTE)
    reschedule(awaiting.id, sched)
    const r = createRng(`cs2-arena:today:${awaiting.id}`)
    const sim = simulateMatchResult(r, awaiting.bestOf, strengthOf(awaiting.teamAId), strengthOf(awaiting.teamBId))
    checkInAt(awaiting.id, 'B', sched - 29 * MINUTE)
    checkInAt(awaiting.id, 'A', sched - 25 * MINUTE)
    reportAt(awaiting.id, 'A', r5(-14 * MINUTE), sim, sim.matchUrl)
  }
  if (later) reschedule(later.id, r5(2 * HOUR))

  if (capiMatch) {
    // Sala pronta (ao vivo): os dois times fizeram check-in e o anfitrião criou a sala
    const sched = r5(-10 * MINUTE)
    reschedule(capiMatch.id, sched)
    const capiSide: Side = capiMatch.teamAId === capi ? 'A' : 'B'
    checkInAt(capiMatch.id, capiSide, sched - 27 * MINUTE, DEMO_USER_IDS.player)
    checkInAt(capiMatch.id, other(capiSide), sched - 22 * MINUTE)
    step(sched - 6 * MINUTE, () => {
      at(sched - 6 * MINUTE)
      const m = db.matches[capiMatch.id] as Match
      if (m.lobby.hostTeamId) {
        act(captainOf(m.lobby.hostTeamId), 'sala (hoje)', (env) =>
          A.setLobbyRoomUrl(env, capiMatch.id, 'https://gamersclub.com.br/lobby/7731942'),
        )
      }
    })
  }
  if (loboMatch) {
    // Check-in aberto: o adversário já fez, o Lobo Guará ainda não
    const sched = r5(25 * MINUTE)
    reschedule(loboMatch.id, sched)
    const loboSide: Side = loboMatch.teamAId === lobo ? 'A' : 'B'
    const opensAt = sched - 30 * MINUTE
    step(opensAt + MINUTE, () => {
      at(opensAt + MINUTE)
      processMatchDeadline(db, loboMatch.id, ctx)
    })
    checkInAt(loboMatch.id, other(loboSide), opensAt + 3 * MINUTE)
  }

  // Equipes, mural e suporte nas últimas horas
  const qq = T('QQ')
  const boto = T('BOTO')
  step(NOW - 5 * HOUR, () => {
    at(NOW - 5 * HOUR)
    act(captainOf(qq), 'convite QQ', (env) =>
      A.inviteToTeam(env, qq, demoFa.id, 'Vimos seu anúncio no mural. Falta um entry no Quero-Quero, topa um treino hoje?'),
    )
  })
  step(NOW - 4 * HOUR, () => {
    at(NOW - 4 * HOUR)
    act(demoFa.id, 'pedido BOTO', (env) => A.requestToJoin(env, boto, 'Joguei no Boto Rosa ano passado e quero voltar. Sigo de entry.'))
  })
  step(NOW - 3 * HOUR, () => {
    at(NOW - 3 * HOUR)
    act((freeAgents[5] as User).id, 'pedido QQ', (env) =>
      A.requestToJoin(env, qq, 'Sou AWP nível 15, disponível todas as noites. Posso ficar de reserva.'),
    )
  })

  steps.sort((x, y) => x.at - y.at)
  for (const s of steps) s.run()

  /* ── Inscrições abertas (d), em breve (e), rascunho (f) ── */

  const dStart = brtAt(NOW + 12 * DAY, 20)
  const d = createTournament(
    {
      name: 'Arena Open de Verão',
      tagline: 'Inscrições abertas! Grupos GSL e playoffs em MD3.',
      description:
        'Quatro grupos GSL de quatro times (MD1): abertura, vencedores, eliminação e decisiva. Os dois melhores de cada grupo vão para os playoffs em MD3.',
      seasonId: activeSeason.id,
      tier: 'open',
      region: 'Brasil',
      prize: 'R$ 3.000 + skins',
      prizePool: 3000,
      bannerColors: ['#FB923C', '#FFB21A'],
      // GSL de 4 grupos precisa de exatamente 16 times
      minTeams: 16,
      maxTeams: 16,
      createdAt: NOW - 8 * DAY,
      registrationOpensAt: NOW - 6 * DAY,
      registrationClosesAt: brtAt(NOW + 9 * DAY, 23, 59),
      startsAt: dStart,
      featured: true,
      stages: [
        stage('gsl', 'Grupos GSL', { groups: 4, bestOf: 1, advancePerGroup: 2, roundIntervalMinutes: 120 }),
        stage('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 3, roundIntervalMinutes: 1440 }, { seeding: 'previous_stage', startsAt: dStart + 2 * DAY }),
      ],
    },
    NOW - 6 * DAY,
  )
  const dTeams = ['QQ', 'CAPI', 'FNX', 'TPST', 'MDC', 'SACI', 'BOTO', 'CURU', 'ARA', 'CHQ'].map(T)
  register(d, dTeams, NOW - 6 * DAY + 2 * HOUR, NOW - 6 * HOUR)
  approve(d, ['QQ', 'CAPI', 'FNX', 'TPST', 'MDC', 'SACI', 'BOTO'].map(T), NOW - 26 * HOUR, 9)

  const eStart = brtAt(NOW + 18 * DAY, 20)
  const e = createTournament({
    name: 'Copa dos Estados',
    tagline: 'Cada estado com seus melhores times. Inscrições em breve.',
    description:
      'Convite para os melhores times de cada região. Quatro grupos em turno único (MD1) e playoffs em MD3. Nível GC mínimo 10.',
    seasonId: activeSeason.id,
    tier: 'invitational',
    region: 'Brasil',
    prize: 'R$ 10.000',
    prizePool: 10000,
    bannerColors: ['#16A34A', '#FACC15'],
    minTeams: 12,
    maxTeams: 16,
    minGcLevel: 10,
    createdAt: NOW - 3 * DAY,
    registrationOpensAt: brtAt(NOW + 5 * DAY, 12),
    registrationClosesAt: brtAt(NOW + 15 * DAY, 23, 59),
    startsAt: eStart,
    placementPoints: PRO_POINTS,
    stages: [
      stage('round_robin', 'Fase de grupos', { groups: 4, bestOf: 1, advancePerGroup: 2, roundIntervalMinutes: 1440 }),
      stage('single_elim', 'Playoffs', { bestOf: 3, finalBestOf: 5, roundIntervalMinutes: 1440 }, { seeding: 'previous_stage' }),
    ],
  })
  silently(() => {
    at(NOW - 2 * DAY)
    act(ADMIN, 'publicar e', (env) => A.adminSetTournamentStatus(env, e, 'registration'))
  })

  const fStart = brtAt(NOW + 40 * DAY, 19)
  createTournament({
    name: 'Copa Universitária Arena',
    tagline: 'Atléticas de todo o Brasil no servidor.',
    description: 'Rascunho: copa entre atléticas universitárias. Regras de elegibilidade em definição.',
    seasonId: activeSeason.id,
    tier: 'open',
    region: 'Brasil',
    prize: 'Medalhas e troféu para a atlética campeã',
    bannerColors: ['#8B5CF6', '#06B6D4'],
    minTeams: 8,
    maxTeams: 32,
    createdAt: NOW - 2 * DAY + 3 * HOUR,
    registrationOpensAt: fStart - 20 * DAY,
    registrationClosesAt: fStart - 3 * DAY,
    startsAt: fStart,
    stages: [stage('single_elim', 'Chave', { bestOf: 1, finalBestOf: 3, roundIntervalMinutes: 90 })],
  })

  /* ── Mural de free agents ── */

  const lftMessages = [
    'Entry agressivo, comunicação boa e muita vontade de treinar. Procuro time sério para disputar campeonatos.',
    'AWP com experiência em campeonatos online. Disponível para testes nesta semana.',
    'IGL procurando line-up para construir algo a longo prazo. Gosto de estudar demos.',
    'Suporte com boa utilitária. Já joguei em times de nível 15+.',
    'Lurker paciente, jogo bem com informação. Procuro time para a próxima copa.',
    'Rifler versátil, posso jogar em qualquer função. Microfone e Discord sempre ligados.',
    'Voltando a jogar depois de um tempo parado. Procuro time para treinar e evoluir junto.',
  ]
  const lftAuthors = [demoFa, ...freeAgents.slice(1, 8)]
  lftAuthors.forEach((u, i) => {
    at(NOW - (2 + i * 3) * DAY + i * 37 * MINUTE)
    const r = createRng(`cs2-arena:lft:${u.id}`)
    act(u.id, 'anúncio LFT', (env) =>
      A.upsertFreeAgentPost(env, {
        kind: 'lft',
        positions: u.positions.length ? u.positions : ['rifler'],
        availability: r.pick(AVAILABILITY),
        message:
          u.id === demoFa.id
            ? 'Entry com 4 anos de GamersClub, nível 14. Ex-Boto Rosa. Busco time com treino fixo e vontade de disputar a Copa Arena.'
            : (lftMessages[i % lftMessages.length] as string),
      }),
    )
  })
  const lfpPosts: [string, PlayerPosition[], number, string][] = [
    ['QQ', ['entry', 'awp'], 8, 'O Quero-Quero procura entry e AWP para completar o elenco. Treinos à noite, ambiente leve e foco em evolução.'],
    ['BOTO', ['entry'], 10, 'Boto Rosa em reconstrução: procuramos um entry para a próxima temporada. Prioridade para jogadores do Norte.'],
    ['SRT5', ['support', 'igl'], 9, 'Sertão Five busca suporte com boa comunicação, de preferência com experiência de IGL.'],
  ]
  lfpPosts.forEach(([tag, positions, level, message], i) => {
    at(NOW - (1 + i * 4) * DAY - 5 * HOUR)
    const teamId = T(tag)
    act(captainOf(teamId), 'anúncio LFP', (env) =>
      A.upsertFreeAgentPost(env, { kind: 'lfp', teamId, positions, minGcLevel: level, availability: 'Seg–Qui 20h–23h', message }),
    )
  })
  // Um anúncio antigo já encerrado
  at(NOW - 40 * DAY)
  const oldPost = act((freeAgents[9] as User).id, 'anúncio antigo', (env) =>
    A.upsertFreeAgentPost(env, {
      kind: 'lft',
      positions: ['awp'],
      availability: 'Fins de semana',
      message: 'AWP procurando time para campeonatos de fim de semana.',
    }),
  )
  at(NOW - 30 * DAY)
  act((freeAgents[9] as User).id, 'encerrar anúncio', (env) => A.closeFreeAgentPost(env, oldPost))

  /* ── Suporte ── */

  const ticket = (userId: ID, t: number, input: A.OpenTicketInput): ID => {
    at(t)
    return act(userId, 'ticket', (env) => A.openTicket(env, input))
  }
  const reply = (userId: ID, ticketId: ID, t: number, body: string) => {
    at(t)
    act(userId, 'resposta ticket', (env) => A.replyTicket(env, ticketId, body))
  }
  const close = (userId: ID, ticketId: ID, t: number) => {
    at(t)
    act(userId, 'fechar ticket', (env) => A.closeTicket(env, ticketId))
  }

  const tk1 = ticket(DEMO_USER_IDS.captain, NOW - 26 * HOUR, {
    category: 'match',
    subject: 'Horário da próxima partida da Liga Arena Série A',
    message: 'Nossa partida da chave inferior caiu no mesmo dia da Copa Arena Brasil. Dá para confirmar o horário antes de abrir o check-in?',
    relatedTournamentId: c,
  })
  reply(ADMIN, tk1, NOW - 2 * HOUR, 'Oi, Sabiá! Ajustamos os horários para não bater: a partida da Liga começa antes, e o check-in da Copa abre logo depois. Boa sorte!')

  ticket(demoFa.id, NOW - 5 * HOUR - 20 * MINUTE, {
    category: 'account',
    subject: 'Nível GC desatualizado no perfil',
    message: 'Subi para o nível 14 na GamersClub, mas meu perfil aqui ainda mostrava 12. Já atualizei manualmente, é só isso mesmo?',
  })

  const someone = (tag: string, index: number) => (db.teams[T(tag)]?.members[index]?.userId ?? captainOf(T(tag))) as ID
  const tk3 = ticket(someone('TRV', 2), NOW - 12 * DAY, {
    category: 'bug',
    subject: 'Chave travando no celular',
    message: 'Ao abrir a chave dos playoffs no celular, a tela demorava para rolar na horizontal.',
  })
  reply(ADMIN, tk3, NOW - 11 * DAY - 20 * HOUR, 'Obrigado pelo aviso! Corrigimos a rolagem da chave no celular. Pode testar de novo?')
  reply(someone('TRV', 2), tk3, NOW - 11 * DAY - 10 * HOUR, 'Testei aqui e agora está liso. Valeu!')
  close(ADMIN, tk3, NOW - 11 * DAY - 9 * HOUR)

  const tk4 = ticket(captainOf(T('KRKN')), NOW - 4 * DAY, {
    category: 'team',
    subject: 'Como transferir a capitania?',
    message: 'Vou ficar uns dias sem PC e quero passar a capitania para outro jogador. Onde faço isso?',
  })
  reply(ADMIN, tk4, NOW - 4 * DAY + 2 * HOUR, 'Em Times → Gerenciar elenco, use "Transferir capitania" ao lado do jogador. Funciona mesmo com o elenco travado.')

  /* ── Moderação ── */

  at(NOW - 15 * DAY + 2 * HOUR)
  act(ADMIN, 'suspender usuário', (env) => A.adminBanUser(env, bannedUser.id, true))

  /* ── Notificações: só o recente fica; o que passou de 8 h aparece como lido ── */

  at(NOW - 6 * DAY)
  notifyUsers(db, { ...ctx, notify: true }, [DEMO_USER_IDS.captain, DEMO_USER_IDS.player, demoFa.id], {
    type: 'system',
    title: 'Bem-vindo ao CS2 Arena',
    body: 'Complete seu perfil com posições e nível GC para aparecer melhor no mural de free agents.',
    href: '/perfil',
  })

  const keepAll = new Set<ID>([DEMO_USER_IDS.captain, DEMO_USER_IDS.player, DEMO_USER_IDS.freeAgent, DEMO_USER_IDS.admin])
  for (const n of Object.values(db.notifications)) {
    const created = Date.parse(n.createdAt)
    if (!keepAll.has(n.userId) && created < NOW - 20 * HOUR) {
      delete db.notifications[n.id]
      continue
    }
    if (created < NOW - 8 * HOUR) {
      const readAt = Math.min(NOW - 5 * MINUTE, created + createRng(n.id).int(5, 180) * MINUTE)
      db.notifications[n.id] = { ...n, readAt: iso(readAt) }
    }
  }

  ctx.now = new Date(NOW)
  ctx.notify = false
  return db
}
