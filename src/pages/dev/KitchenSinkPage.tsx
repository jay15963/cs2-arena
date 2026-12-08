import { useMemo, useState, type ReactNode } from 'react'
import {
  Archive,
  Bell,
  CalendarClock,
  Check,
  Copy,
  Flag,
  Gavel,
  Hash,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Share2,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react'
import type { Match, MatchEvent, Tournament } from '@/domain/types'
import {
  Avatar,
  AvatarStack,
  Button,
  ButtonGroup,
  ButtonLink,
  Card,
  CardHeader,
  CardList,
  CardListItem,
  ChipRail,
  ChoiceCards,
  Checkbox,
  ConfirmDialog,
  Countdown,
  CountBadge,
  DataTable,
  DisputeStatusPill,
  Divider,
  EmptyState,
  EventTimeline,
  Field,
  FilterChip,
  FormatChip,
  FormBar,
  FormTracker,
  GcChip,
  GcLinkField,
  IconButton,
  Input,
  Kbd,
  LiveDot,
  LogoGlyph,
  MatchStatusPill,
  MdChip,
  Menu,
  NewDot,
  NumberStepper,
  PlacementPill,
  Popover,
  Progress,
  RadioGroup,
  RegistrationStatusPill,
  ResponsiveSheet,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  SkeletonMatchCard,
  SkeletonMatchRow,
  SkeletonText,
  Sparkline,
  StandingStatusPill,
  StatCard,
  StatGrid,
  StatusPill,
  SwitchField,
  TabPanel,
  Tabs,
  Tag,
  TeamLogo,
  Textarea,
  TicketStatusPill,
  TitleTimeline,
  Tooltip,
  TournamentStatusPill,
  YouChip,
  type DataColumn,
  validateGcLink,
} from '@/components/ui'
import {
  BrandMark,
  Calendar,
  EloBadge,
  EloRing,
  InstallButton,
  MatchCard,
  MatchCarousel,
  PageHeader,
  PlayerAvatar,
  PodiumTop3,
  PositionBadges,
  SectionHeader,
  StatusFilterChips,
  TitleBadge,
  TournamentBanner,
  TournamentCard,
  TournamentMark,
  TrophyIcon,
  matchCircleItem,
  type CalendarEvent,
  type MatchCardTeam,
} from '@/components/shared'
import { useApp } from '@/store/useApp'
import { formatNumber } from '@/lib/format'
import { STAGE_FORMATS } from '@/lib/labels'

/* ───────── Dados fictícios (só desta página) ───────── */

const NOW = Date.now()
const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString()

type DemoTeam = MatchCardTeam & { elo: number; rank: number }

const T = {
  fnx: { id: 't_fnx', name: 'Fenix Gaming', tag: 'FNX', color: '#E8590C', logoUrl: null, elo: 1120, rank: 4 },
  krv: { id: 't_krv', name: 'Kraven Esports', tag: 'KRV', color: '#1C7ED6', logoUrl: null, elo: 1060, rank: 9 },
  nox: { id: 't_nox', name: 'Noxus Five', tag: 'NOX', color: '#7048E8', logoUrl: null, elo: 1265, rank: 2 },
  vtr: { id: 't_vtr', name: 'Vetor Clan', tag: 'VTR', color: '#2F9E44', logoUrl: null, elo: 980, rank: 15 },
  abc: { id: 't_abc', name: 'ABC Gaming', tag: 'ABC', color: '#F59F00', logoUrl: null, elo: 1380, rank: 1 },
  zed: { id: 't_zed', name: 'Zero Delay', tag: 'ZED', color: '#D6336C', logoUrl: null, elo: 870, rank: 22 },
} satisfies Record<string, DemoTeam>

const ME = T.fnx.id

function fakeMatch(p: Partial<Match> & Pick<Match, 'id' | 'status'>): Match {
  return {
    tournamentId: 'tn_demo',
    stageId: 'st_demo',
    round: 1,
    position: 0,
    label: 'Quartas de final',
    teamAId: T.fnx.id,
    teamBId: T.krv.id,
    bestOf: 3,
    scheduledAt: iso(120),
    checkIn: { A: null, B: null },
    lobby: { code: 'ARENA-7F3K', password: 'k9x2', hostTeamId: T.fnx.id },
    reports: {},
    events: [],
    ...p,
  }
}

const report = (teamId: string, a: number, b: number, minutesAgo = 10) => ({
  teamId,
  reportedBy: 'u_demo',
  scoreA: a,
  scoreB: b,
  matchUrl: 'https://gamersclub.com.br/partida/123456',
  at: iso(-minutesAgo),
})

const MATCHES: Record<string, Match> = {
  scheduled: fakeMatch({ id: 'm_1', status: 'scheduled', scheduledAt: iso(26 * 60) }),
  checkin: fakeMatch({ id: 'm_2', status: 'checkin', teamBId: T.nox.id, scheduledAt: iso(25), checkIn: { A: null, B: iso(-3) } }),
  live: fakeMatch({ id: 'm_3', status: 'ready', teamAId: T.abc.id, teamBId: T.vtr.id, scheduledAt: iso(-20), checkIn: { A: iso(-40), B: iso(-38) } }),
  confirm: fakeMatch({ id: 'm_4', status: 'awaiting_confirmation', teamBId: T.zed.id, scheduledAt: iso(-90), reports: { B: report(T.zed.id, 1, 2) } }),
  waiting: fakeMatch({ id: 'm_5', status: 'awaiting_confirmation', teamBId: T.vtr.id, scheduledAt: iso(-100), reports: { A: report(T.fnx.id, 2, 0) } }),
  disputed: fakeMatch({ id: 'm_6', status: 'disputed', teamBId: T.abc.id, scheduledAt: iso(-200), reports: { A: report(T.fnx.id, 2, 1, 60), B: report(T.abc.id, 1, 2, 55) } }),
  won: fakeMatch({
    id: 'm_7',
    status: 'finished',
    bestOf: 1,
    teamBId: T.abc.id,
    scheduledAt: iso(-26 * 60),
    result: { scoreA: 13, scoreB: 9, winnerId: T.fnx.id, source: 'agreement', decidedAt: iso(-25 * 60), matchUrl: 'https://gamersclub.com.br/partida/998877' },
  }),
  lost: fakeMatch({
    id: 'm_8',
    status: 'finished',
    teamBId: T.zed.id,
    scheduledAt: iso(-50 * 60),
    result: { scoreA: 0, scoreB: 2, winnerId: T.zed.id, source: 'auto_confirm', decidedAt: iso(-49 * 60) },
  }),
  wo: fakeMatch({
    id: 'm_9',
    status: 'walkover',
    teamBId: T.nox.id,
    scheduledAt: iso(-80 * 60),
    result: { scoreA: 2, scoreB: 0, winnerId: T.fnx.id, source: 'walkover', decidedAt: iso(-80 * 60) },
  }),
  pending: fakeMatch({ id: 'm_10', status: 'pending', teamAId: null, teamBId: null, scheduledAt: iso(3 * 24 * 60), label: 'Final' }),
  cancelled: fakeMatch({ id: 'm_11', status: 'cancelled', teamBId: T.vtr.id, scheduledAt: iso(-5 * 24 * 60) }),
}

const teamOf = (id: string | null) => Object.values(T).find((t) => t.id === id) ?? null

const TOURNAMENT: Tournament = {
  id: 'tn_demo',
  slug: 'copa-arena-4',
  name: 'Copa Arena #4',
  tagline: 'Suíço MD1 → playoffs MD3 com 16 times',
  description: 'Campeonato aberto da temporada.',
  rules: 'Regras de demonstração.',
  seasonId: 'season_2026',
  status: 'registration',
  bannerColors: ['#FF9A1F', '#7048E8'],
  bannerUrl: null,
  prize: 'R$ 2.000 + medalhas',
  prizePool: 2000,
  tier: 'open',
  region: 'Brasil',
  minTeams: 8,
  maxTeams: 16,
  minRoster: 5,
  maxRoster: 8,
  minGcLevel: 10,
  registrationOpensAt: iso(-5 * 24 * 60),
  registrationClosesAt: iso(2 * 24 * 60),
  startsAt: iso(4 * 24 * 60),
  checkInOpensMinutes: 30,
  checkInClosesMinutes: 5,
  reportConfirmMinutes: 30,
  placementPoints: [{ from: 1, to: 1, points: 1000 }],
  stageIds: ['st_1', 'st_2'],
  createdBy: 'u_admin',
  createdAt: iso(-10 * 24 * 60),
  updatedAt: iso(-1 * 24 * 60),
  featured: true,
}

const EVENTS: MatchEvent[] = [
  { id: 'e1', type: 'created', at: iso(-3 * 24 * 60), message: 'Partida criada pelo chaveamento' },
  { id: 'e2', type: 'checkin_opened', at: iso(-130), message: 'Check-in aberto' },
  { id: 'e3', type: 'checked_in', at: iso(-125), teamId: T.fnx.id, message: 'FNX fez check-in' },
  { id: 'e4', type: 'lobby_ready', at: iso(-118), message: 'Sala liberada: crie a partida na GamersClub' },
  { id: 'e5', type: 'reported', at: iso(-60), teamId: T.fnx.id, message: 'FNX informou 2–1' },
  { id: 'e6', type: 'contested', at: iso(-55), teamId: T.abc.id, message: 'ABC contestou o placar' },
]

const CAL_EVENTS: CalendarEvent[] = [
  { id: 'c1', at: iso(25), title: 'Copa Arena #4 · Quartas de final', meta: 'MD3 · vs Noxus Five', tone: 'pending', kind: 'Check-in', to: '/partidas/m_2' },
  { id: 'c2', at: iso(26 * 60), title: 'Copa Arena #4 · Semifinal', meta: 'MD3 · vs Kraven Esports', tone: 'info', kind: 'Partida', tags: [{ label: 'Check-in 30 min antes', tone: 'neutral' }] },
  { id: 'c3', at: iso(2 * 24 * 60), title: 'Liga Sudeste · fim das inscrições', tone: 'brand', kind: 'Inscrições' },
  { id: 'c4', at: iso(4 * 24 * 60), title: 'Copa Arena #4 começa', tone: 'success', kind: 'Início' },
  { id: 'c5', at: iso(9 * 24 * 60), title: 'Grande final', tone: 'highlight', kind: 'Final' },
]

type RankRow = { pos: number; team: DemoTeam; pts: number; w: number; l: number; delta: number }
const RANKING: RankRow[] = Object.values(T)
  .sort((a, b) => b.elo - a.elo)
  .map((team, i) => ({ pos: i + 1, team, pts: 2400 - i * 310, w: 14 - i, l: 3 + i, delta: [2, 0, -1, 3, -2, 1][i] ?? 0 }))

/* ───────── Página ───────── */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <SectionHeader title={title} />
      {children}
    </section>
  )
}

function Demo({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-2 text-overline text-fg-subtle uppercase">{label}</p>
      {children}
    </div>
  )
}

type DemoTab = 'visao' | 'chaves' | 'partidas' | 'times' | 'regras'

/** Kit de interface (rota oculta `/dev/ui`): todos os componentes de `ui` e `shared` com dados fictícios. */
export default function KitchenSinkPage() {
  const toast = useApp((s) => s.toast)
  const [tab, setTab] = useState<DemoTab>('visao')
  const [seg, setSeg] = useState<'week' | 'month'>('week')
  const [filter, setFilter] = useState<'open' | 'live' | 'soon' | 'done'>('open')
  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [uf, setUf] = useState('SP')
  const [notify, setNotify] = useState(true)
  const [agree, setAgree] = useState(false)
  const [bo, setBo] = useState<'1' | '3' | '5'>('3')
  const [format, setFormat] = useState<'swiss' | 'single_elim'>('swiss')
  const [score, setScore] = useState(13)
  const [gc, setGc] = useState('')
  const [gcTouched, setGcTouched] = useState(false)

  const columns = useMemo<DataColumn<RankRow>[]>(
    () => [
      { id: 'pos', header: 'Pos', cell: (r) => <span className="font-score text-score-sm">{r.pos}</span>, sortValue: (r) => r.pos, mobile: 'hidden', className: 'w-14' },
      {
        id: 'team',
        header: 'Time',
        rowHeader: true,
        mobile: 'primary',
        sortValue: (r) => r.team.name,
        cell: (r) => (
          <span className="flex min-w-0 items-center gap-3">
            <TeamLogo team={r.team} size={32} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-fg">{r.team.name}</span>
              <span className="block text-xs text-fg-subtle">{r.team.tag}</span>
            </span>
          </span>
        ),
      },
      { id: 'pts', header: 'Pts', align: 'right', mobile: 'trailing', sortValue: (r) => r.pts, cell: (r) => <span className="font-score text-score-sm">{formatNumber(r.pts)}</span> },
      { id: 'elo', header: 'Elo', align: 'right', priority: 2, mobile: 'secondary', sortValue: (r) => r.team.elo, cell: (r) => <EloBadge elo={r.team.elo} size="sm" /> },
      { id: 'wl', header: 'V-D', headerTitle: 'Vitórias e derrotas', align: 'right', priority: 2, mobile: 'secondary', cell: (r) => `${r.w}-${r.l}` },
      {
        id: 'form',
        header: 'Forma',
        priority: 3,
        mobile: 'hidden',
        cell: (r) => <FormTracker results={r.pos % 2 ? ['W', 'W', 'L', 'W', 'D'] : ['L', 'W', 'WO', 'W', 'L']} />,
      },
    ],
    [],
  )

  const upcoming = [MATCHES.checkin!, MATCHES.live!, MATCHES.confirm!, MATCHES.scheduled!, MATCHES.pending!].map((m, i) =>
    matchCircleItem(m, { myTeamId: m === MATCHES.live ? T.abc.id : ME, opponent: teamOf(m.teamAId === ME ? m.teamBId : m.teamAId), now: NOW, isNext: i === 3 }),
  )
  const recent = [MATCHES.won!, MATCHES.lost!, MATCHES.wo!].map((m) => matchCircleItem(m, { myTeamId: ME, opponent: teamOf(m.teamBId), now: NOW }))

  return (
    <>
      <PageHeader
        title="Kit de interface"
        description="Componentes do CS2 Arena com dados fictícios (rota interna)."
        actions={
          <Button variant="primary" icon={Bell} onClick={() => toast({ kind: 'success', title: 'Placar confirmado', description: 'FNX 2–1 KRV' })}>
            Testar toast
          </Button>
        }
      />

      <Section title="Botões">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primário</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="success" icon={Check}>
            Confirmar
          </Button>
          <Button variant="danger" icon={Trash2}>
            Apagar
          </Button>
          <Button variant="danger-outline">Contestar</Button>
          <Button variant="link">Link</Button>
          <Button variant="primary" loading>
            Enviando
          </Button>
          <Button variant="secondary" disabled>
            Desabilitado
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm">Pequeno</Button>
          <Button size="md">Médio</Button>
          <Button size="lg">Grande</Button>
          <ButtonLink to="/campeonatos" variant="secondary" iconRight={Trophy}>
            Ver campeonatos
          </ButtonLink>
          <IconButton label="Compartilhar" icon={Share2} />
          <IconButton label="Notificações, 3 não lidas" icon={Bell} badge={3} />
          <IconButton label="Adicionar" icon={Plus} variant="brand" />
          <IconButton label="Apagar" icon={Trash2} variant="danger" size="sm" />
        </div>
        <div className="mt-3 max-w-md">
          <Button variant="primary" size="xl" block icon={Swords}>
            Fazer check-in
          </Button>
        </div>
        <ButtonGroup className="mt-3">
          <Button variant="secondary">Cancelar</Button>
          <Button variant="primary">Salvar</Button>
        </ButtonGroup>
      </Section>

      <Section title="Etiquetas e chips">
        <div className="flex flex-wrap items-center gap-2">
          {(['neutral', 'brand', 'pending', 'win', 'loss', 'draw', 'live', 'dispute', 'info', 'success', 'highlight', 'admin'] as const).map((t) => (
            <Tag key={t} tone={t}>
              {t}
            </Tag>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MdChip bestOf={1} />
          <MdChip bestOf={3} />
          <GcChip level={14} />
          <GcChip level={10} min />
          {STAGE_FORMATS.map((f) => (
            <FormatChip key={f} format={f} />
          ))}
          <YouChip />
          <PlacementPill place={1} />
          <PlacementPill place={2} />
          <PlacementPill place={3} />
          <PlacementPill place={5} to={8} />
          <span className="relative inline-flex">
            <Bell className="size-5" aria-hidden />
            <CountBadge n={12} className="absolute -top-2 -right-2" />
          </span>
          <NewDot />
          <LiveDot />
          <TitleBadge count={3} />
          <PositionBadges positions={['awp', 'igl', 'entry']} />
          <Kbd>Ctrl K</Kbd>
        </div>
        <ChipRail label="Filtros de exemplo" className="mt-3">
          <FilterChip pressed>Todos</FilterChip>
          <FilterChip pressed={false} count={4}>
            Abertas
          </FilterChip>
          <FilterChip pressed={false} icon={Gavel}>
            Em disputa
          </FilterChip>
        </ChipRail>
        <StatusFilterChips
          className="mt-2"
          label="Filtrar campeonatos por status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: 'Inscrições abertas', count: 3 },
            { value: 'live', label: 'Em andamento', count: 2 },
            { value: 'soon', label: 'Em breve', count: 1 },
            { value: 'done', label: 'Finalizados', count: 12 },
          ]}
        />
      </Section>

      <Section title="Status">
        <div className="flex flex-wrap items-center gap-2">
          {Object.values(MATCHES).map((m) => (
            <MatchStatusPill key={m.id} match={m} myTeamId={ME} now={NOW} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(['draft', 'registration', 'registration_closed', 'ongoing', 'finished', 'cancelled', 'archived'] as const).map((s) => (
            <TournamentStatusPill key={s} status={s} />
          ))}
          <RegistrationStatusPill status="pending" />
          <RegistrationStatusPill status="approved" />
          <DisputeStatusPill status="open" />
          <TicketStatusPill status="answered" />
          <StandingStatusPill status="advanced" />
          <StatusPill label="Personalizado" tone="info" dot="static" />
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader title="Base" />
            <p className="text-sm text-fg-muted">Superfície padrão com hairline.</p>
          </Card>
          <Card variant="highlight">
            <CardHeader title="Destaque" />
            <p className="text-sm text-fg-muted">Sua próxima partida ou pendência.</p>
          </Card>
          <Card variant="live">
            <CardHeader title="Ao vivo" />
            <p className="text-sm text-fg-muted">Partida acontecendo agora.</p>
          </Card>
          <Card variant="gold">
            <CardHeader title="Ouro" />
            <p className="text-sm text-fg-muted">Campeão e 1º do ranking.</p>
          </Card>
        </div>
        <Card className="mt-3">
          <CardHeader title="Lista dentro do card" overline />
          <CardList>
            {Object.values(T)
              .slice(0, 3)
              .map((t) => (
                <CardListItem key={t.id} className="flex items-center gap-3">
                  <TeamLogo team={t} size={24} />
                  <span className="flex-1 truncate text-sm font-semibold">{t.name}</span>
                  <EloBadge elo={t.elo} size="sm" />
                </CardListItem>
              ))}
          </CardList>
        </Card>
      </Section>

      <Section title="Abas e segmentado">
        <Tabs
          idPrefix="ks"
          label="Seções do campeonato"
          sticky={false}
          value={tab}
          onChange={setTab}
          items={[
            { value: 'visao', label: 'Visão geral' },
            { value: 'chaves', label: 'Chaves' },
            { value: 'partidas', label: 'Partidas', count: 24 },
            { value: 'times', label: 'Times', badge: 2 },
            { value: 'regras', label: 'Regras' },
          ]}
        />
        {(['visao', 'chaves', 'partidas', 'times', 'regras'] as const).map((v) => (
          <TabPanel key={v} idPrefix="ks" value={v} active={tab === v} className="py-4 text-sm text-fg-muted">
            Conteúdo da aba “{v}”.
          </TabPanel>
        ))}
        <SegmentedControl
          label="Visualização"
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'week', label: 'Semana' },
            { value: 'month', label: 'Mês' },
          ]}
        />
      </Section>

      <Section title="Formulários">
        <div className="grid max-w-2xl gap-4">
          <SearchInput value={search} onChange={setSearch} label="Buscar times" placeholder="Buscar times…" />
          <Field label="Nome do time" hint="De 3 a 24 caracteres." required error={name && name.length < 3 ? 'Use pelo menos 3 caracteres.' : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} icon={Users} maxLength={24} />
          </Field>
          <Field label="Tag" optional>
            <Input placeholder="FNX" icon={Hash} />
          </Field>
          <Field label="Sobre o time" optional>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} showCount rows={3} />
          </Field>
          <Field label="Estado">
            <Select
              value={uf}
              onChange={(e) => setUf(e.target.value)}
              options={[
                { value: 'SP', label: 'São Paulo' },
                { value: 'RJ', label: 'Rio de Janeiro' },
                { value: 'MG', label: 'Minas Gerais' },
              ]}
            />
          </Field>
          <SwitchField label="Avisos de check-in" description="Receber notificação quando o check-in abrir." checked={notify} onChange={setNotify} />
          <Checkbox label="Li e aceito as regras do campeonato" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <RadioGroup
            name="ks-bo"
            legend="Formato das partidas"
            value={bo}
            onChange={setBo}
            options={[
              { value: '1', label: 'Melhor de 1' },
              { value: '3', label: 'Melhor de 3' },
              { value: '5', label: 'Melhor de 5' },
            ]}
          />
          <ChoiceCards
            name="ks-format"
            legend="Formato do estágio"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'swiss', label: 'Suíço', description: 'Todos jogam o mesmo número de rodadas.' },
              { value: 'single_elim', label: 'Eliminação simples', description: 'Perdeu, está fora.' },
            ]}
          />
          <Field label="Placar da FNX">
            <NumberStepper value={score} onChange={setScore} min={0} max={30} size="lg" />
          </Field>
          <GcLinkField
            value={gc}
            onChange={(v) => {
              setGc(v)
              setGcTouched(true)
            }}
            error={gcTouched ? validateGcLink(gc) : null}
          />
        </div>
      </Section>

      <Section title="Sheets, menus e dicas">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setSheet(true)}>Abrir sheet</Button>
          <Button variant="danger-outline" onClick={() => setConfirm(true)}>
            Arquivar campeonato
          </Button>
          <Menu
            label="Ações do time"
            title="FNX · Fenix Gaming"
            items={[
              { label: 'Editar', icon: Pencil, onSelect: () => toast({ kind: 'info', title: 'Editar time' }) },
              { label: 'Copiar link', icon: Copy, onSelect: () => toast({ kind: 'success', title: 'Link copiado' }) },
              { label: 'Denunciar', icon: Flag, description: 'Abre um ticket no Suporte', onSelect: () => toast({ kind: 'warning', title: 'Ticket aberto' }) },
              { label: 'Dissolver time', icon: Trash2, destructive: true, separatorBefore: true, onSelect: () => toast({ kind: 'error', title: 'Ação bloqueada no kit' }) },
            ]}
            trigger={(p) => (
              <button {...p} type="button" aria-label="Ações do time" className="grid size-11 place-items-center rounded-xl hover:bg-white/5">
                <MoreHorizontal className="size-5" aria-hidden />
              </button>
            )}
          />
          <Popover
            label="Filtros"
            trigger={(p) => (
              <button {...p} type="button" className="inline-flex h-11 items-center gap-2 rounded-xl bg-surface-3 px-4 text-sm font-semibold">
                <Search className="size-4" aria-hidden />
                Popover
              </button>
            )}
          >
            <div className="w-64 p-3 text-sm text-fg-muted">Conteúdo livre do popover: filtros, ajuda curta, seleção.</div>
          </Popover>
          <Tooltip content="Melhor de 3 mapas">
            <button type="button" className="inline-flex h-11 items-center rounded-xl bg-surface-3 px-4 text-sm">
              Passe o mouse
            </button>
          </Tooltip>
        </div>
        <ResponsiveSheet
          open={sheet}
          onClose={() => setSheet(false)}
          title="Reagendar partida"
          description="FNX vs KRV · Quartas de final"
          icon={CalendarClock}
          iconTone="info"
          footer={
            <>
              <Button variant="ghost" onClick={() => setSheet(false)}>
                Cancelar
              </Button>
              <Button variant="primary" onClick={() => setSheet(false)}>
                Salvar horário
              </Button>
            </>
          }
        >
          <Field label="Novo horário">
            <Input type="datetime-local" />
          </Field>
        </ResponsiveSheet>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false)
            toast({ kind: 'success', title: 'Campeonato arquivado', description: 'Ele aparece em Histórico › Arquivadas.' })
          }}
          title="Arquivar Copa Arena #4?"
          description="O campeonato sai das listas e vai para Histórico › Arquivadas. Um admin pode reativá-lo depois."
          confirmLabel="Arquivar campeonato"
          icon={Archive}
          reason={{ label: 'Motivo', placeholder: 'Ex.: duplicado por engano', minLength: 5 }}
        />
      </Section>

      <Section title="Tempo e números">
        <div className="flex flex-wrap items-center gap-6">
          <Countdown to={NOW + 12 * 60_000 + 30_000} label="Check-in fecha em" />
          <Countdown to={NOW + 90 * 60_000} variant="block" label="Começa em" />
          <Countdown to={NOW + 4 * 60_000} variant="ring" totalMs={30 * 60_000} label="Check-in" />
        </div>
        <StatGrid className="mt-4">
          <StatCard label="Elo" value={1120} icon={Trophy} delta={18} note="últimos 30 dias" trend={[1040, 1062, 1055, 1080, 1097, 1102, 1120]} />
          <StatCard label="Posição" value={4} delta={2} invert format={(n) => `#${n}`} />
          <StatCard label="Vitórias" value="14V 6D" />
          <StatCard label="Títulos" value={3} icon={Trophy} />
        </StatGrid>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Demo label="Forma recente">
            <FormTracker results={['W', 'W', 'L', 'W', 'WO']} />
            <FormBar className="mt-3" items={['W', 'L', 'W', 'W', 'D', 'W', 'L', 'W'].map((r) => ({ result: r as 'W' | 'L' | 'D' }))} />
          </Demo>
          <Demo label="Sparkline e progresso">
            <Sparkline data={[3, 5, 4, 7, 6, 9, 8, 11]} height={40} />
            <Progress className="mt-3" value={12} max={16} label="Vagas preenchidas" valueText="12 de 16 times" />
          </Demo>
        </div>
      </Section>

      <Section title="Times, jogadores e marca">
        <div className="flex flex-wrap items-end gap-4">
          {[16, 20, 24, 32, 40, 56, 72, 96].map((s) => (
            <TeamLogo key={s} team={T.nox} size={s} />
          ))}
          <TeamLogo team={null} size={40} />
          <TeamLogo team={null} size={40} placeholder="bye" />
          <TeamLogo team={{ name: 'Branco Total', tag: 'BRAN', color: '#F1F3F5' }} size={56} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {Object.values(T).map((t) => (
            <span key={t.id} className="flex items-center gap-2">
              <EloRing elo={t.elo} size={40}>
                <TeamLogo team={t} size={40} />
              </EloRing>
              <EloBadge elo={t.elo} delta={t.rank % 3 ? 12 : -8} />
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <PlayerAvatar user={{ nickname: 'kvn', avatarHue: 24 }} size={56} captain />
          <PlayerAvatar user={{ nickname: 'brz', avatarHue: 210 }} size={40} />
          <Avatar name="mythz" hue={300} size={32} />
          <AvatarStack
            label="Elenco: kvn, brz, mythz, lele, tuts, pdr"
            items={['kvn', 'brz', 'mythz', 'lele', 'tuts', 'pdr'].map((n, i) => ({ key: n, node: <Avatar name={n} hue={i * 55} size={28} /> }))}
            size={28}
          />
          <TrophyIcon size={28} title="Campeão" />
          <TournamentMark tournament={TOURNAMENT} size={40} />
          <LogoGlyph size={40} title="CS2 Arena" />
          <BrandMark />
        </div>
      </Section>

      <Section title="Partidas">
        <div className="grid gap-2 lg:grid-cols-2">
          {Object.values(MATCHES).map((m) => (
            <MatchCard key={m.id} match={m} teamA={teamOf(m.teamAId)} teamB={teamOf(m.teamBId)} myTeamId={ME} now={NOW} />
          ))}
        </div>
        <Demo label="Com perspectiva (histórico do time)" className="mt-4">
          <div className="grid gap-2 lg:grid-cols-2">
            {[MATCHES.won!, MATCHES.lost!, MATCHES.wo!, MATCHES.scheduled!].map((m) => (
              <MatchCard key={m.id} match={m} teamA={teamOf(m.teamAId)} teamB={teamOf(m.teamBId)} perspective={ME} context="Copa Arena #4 · Quartas" now={NOW} />
            ))}
          </div>
        </Demo>
        <Demo label="Cards" className="mt-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <MatchCard
              variant="card"
              match={MATCHES.checkin!}
              teamA={T.fnx}
              teamB={T.nox}
              myTeamId={ME}
              overline="Suíço · Rodada 3 (1-1) · MD3"
              deadline={{ at: NOW + 20 * 60_000, label: 'Check-in fecha em' }}
              highlight
              now={NOW}
              action={
                <Button variant="primary" size="lg" block>
                  Fazer check-in
                </Button>
              }
            />
            <MatchCard variant="card" match={MATCHES.live!} teamA={T.abc} teamB={T.vtr} overline="Playoffs · Semifinal · MD3" now={NOW} />
            <MatchCard variant="card" match={MATCHES.disputed!} teamA={T.fnx} teamB={T.abc} myTeamId={ME} now={NOW} />
            <MatchCard variant="card" match={MATCHES.won!} teamA={T.fnx} teamB={T.abc} myTeamId={ME} now={NOW} />
          </div>
        </Demo>
        <Demo label="Carrossel" className="mt-4">
          <MatchCarousel upcoming={upcoming} recent={recent} />
        </Demo>
        <Demo label="Linha do tempo da partida" className="mt-4">
          <Card>
            <EventTimeline events={EVENTS} now={NOW} />
          </Card>
        </Demo>
      </Section>

      <Section title="Campeonatos">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <TournamentCard
            tournament={TOURNAMENT}
            formats={['swiss', 'single_elim']}
            registeredCount={12}
            action={
              <Button variant="primary" block>
                Inscrever time
              </Button>
            }
          />
          <TournamentCard tournament={{ ...TOURNAMENT, id: 'tn_2', name: 'Liga Sudeste', status: 'ongoing', featured: false, bannerColors: ['#1098AD', '#2F9E44'], tier: 'amateur' }} formats={['round_robin', 'double_elim']} />
          <TournamentCard tournament={{ ...TOURNAMENT, id: 'tn_3', name: 'Copa Arena #2', status: 'finished', deletedAt: iso(-60 * 24 * 60), featured: false, tier: 'pro' }} formats={['gsl']} />
        </div>
        <TournamentBanner tournament={TOURNAMENT} className="hud-corners mt-4 flex h-40 items-end rounded-2xl p-5 md:h-56">
          <div>
            <TournamentStatusPill tournament={TOURNAMENT} />
            <p className="mt-2 font-heading text-h1">{TOURNAMENT.name}</p>
          </div>
        </TournamentBanner>
      </Section>

      <Section title="Calendário">
        <Calendar events={CAL_EVENTS} />
      </Section>

      <Section title="Ranking e títulos">
        <PodiumTop3
          entries={RANKING.slice(0, 3).map((r) => ({
            id: r.team.id,
            place: r.pos as 1 | 2 | 3,
            team: r.team,
            value: `${formatNumber(r.pts)} pts`,
            detail: `Elo ${formatNumber(r.team.elo)}`,
            to: `/times/${r.team.id}`,
          }))}
        />
        <DataTable
          className="mt-6"
          caption="Ranking de times da temporada"
          rows={RANKING}
          columns={columns}
          getRowKey={(r) => r.team.id}
          rowHref={(r) => `/times/${r.team.id}`}
          rowClassName={(r) => (r.team.id === ME ? 'bg-brand/6' : undefined)}
          initialSort={{ id: 'pts', dir: 'desc' }}
          pageSize={4}
          legend="Pts pontos · V-D vitórias e derrotas"
        />
        <Card className="mt-6">
          <TitleTimeline
            items={[
              { id: 'h1', date: iso(-30 * 24 * 60), placement: 1, title: 'Copa Arena #3', description: 'Temporada 2026 · Suíço → Playoffs · 16 times', meta: 'Final: 2–1 vs KRV · +1.000 pts' },
              { id: 'h2', date: iso(-120 * 24 * 60), placement: 2, title: 'Liga Sudeste', description: 'Pontos corridos · 10 times' },
              { id: 'h3', date: iso(-400 * 24 * 60), placement: 3, placementTo: 4, title: 'Copa Arena #1' },
            ]}
          />
        </Card>
      </Section>

      <Section title="Vazio e carregando">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <EmptyState
              icon={Swords}
              invite
              title="Nenhuma partida marcada"
              description="Inscreva seu time em um campeonato para ver as próximas partidas aqui."
              actions={
                <ButtonLink to="/campeonatos" variant="primary">
                  Ver campeonatos
                </ButtonLink>
              }
            />
          </Card>
          <Card className="grid gap-3">
            <SkeletonText lines={2} />
            <SkeletonMatchRow />
            <SkeletonMatchCard />
            <Skeleton className="h-10 w-40" />
          </Card>
        </div>
        <Divider label="ou" className="my-6" />
        <InstallButton onResult={(r) => toast({ kind: 'info', title: `Instalação: ${r}` })} />
      </Section>
    </>
  )
}
