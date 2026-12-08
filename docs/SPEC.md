# CS2 Arena — Especificação do MVP (frontend)

Plataforma de campeonatos amadores de Counter-Strike 2. **Somente frontend**: não há servidor. Todos os dados
vivem no navegador (Zustand + `localStorage`) e começam com dados de demonstração gerados por `src/mock/seed.ts`.
As partidas são jogadas na **GamersClub**; a plataforma organiza inscrições, chaves, lobby, check-in, reporte de
placar, disputas, ranking e histórico. Idioma: **português do Brasil** em toda a interface.

Design: ver `docs/DESIGN.md` (dark esports, acento âmbar). Siga-o à risca: tokens, componentes, layout responsivo.

## Stack e convenções

- Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 (`@tailwindcss/vite`, tokens em `@theme` em `src/styles/index.css`).
- React Router (versão atual) com **hash routing** (`createHashRouter`) — funciona no GitHub Pages sem 404 hack.
- Estado: `zustand` com `persist` (chave `cs2arena-db-v1`). Ícones: `lucide-react`. Nada de UI kits pesados.
- PWA: `vite-plugin-pwa` (instalável, offline do app shell, ícones 192/512/maskable, apple-touch-icon, shortcuts).
- `base: '/cs2-arena/'` no Vite. Deploy por GitHub Actions para Pages.
- Testes: `vitest` para o motor de chaves e regras do store (`src/domain/**/*.test.ts`).
- Path alias `@/` → `src/`.
- Datas: `src/lib/format.ts` (Intl pt-BR, "há 5 min", "Ter, 05/05 · 20:00", contagem regressiva).
- Nada de nomes/logos de times profissionais reais, nem marcas da GamersClub/FACEIT/Valve como logo. Times e jogadores
  de demonstração são fictícios. "GamersClub" pode ser citada em texto como onde a partida acontece.
- Sem `any` desnecessário. Componentes funcionais, hooks, sem classes.
- Acessibilidade: navegação por teclado, `aria-*` em navs/drawer/modais, foco visível, alvos de toque ≥ 44px.
- Responsivo de 320px a 2560px. Mobile first. Nada de rolagem horizontal da página (só em carrosséis/brackets).

## Papéis

- **Visitante**: vê páginas públicas (campeonatos, chaves, ranking, times, hall da fama, histórico) — mas o app pede login
  para ações. A rota `/login` é a porta de entrada.
- **Jogador** (`role: 'player'`): pode criar time (vira capitão), aceitar convites, postar no mural de free agents,
  abrir tickets de suporte.
- **Capitão**: jogador que é `team.captainId`. Gerencia elenco, inscreve o time, faz check-in, reporta/confirma/contesta placar.
- **Admin** (`role: 'admin'`): acessa `/admin/*`. Cria/edita/apaga(arquiva)/reativa campeonatos, monta estágios,
  aprova inscrições, gera chaves, avança estágios, resolve disputas, aplica W.O., edita resultados, gerencia times/usuários,
  responde suporte, vê log de auditoria, reseta dados de demonstração.

### Login (mock de Steam)

`/login`: botão grande "Entrar com Steam" (ícone genérico, sem logo da Valve) → como ainda não há backend, abre um
seletor de **contas de demonstração**: "Capitão (time com partida hoje)", "Jogador sem time (free agent)", "Jogador de time",
"Administrador". Texto explica que a autenticação Steam (OpenID) será ligada depois. A sessão fica em
`session.userId`. Logout no drawer/perfil. Também existe um seletor rápido "Trocar conta (demo)" no perfil e no drawer.

## Rotas (todas sob `#/`)

Públicas/autenticadas (layout `AppShell` com header + bottom nav no mobile, sidebar no desktop):

| Rota | Página | Dono (agente) |
|---|---|---|
| `/login` | Login Steam (mock) + contas demo | P1 |
| `/` | Início (dashboard) | P1 |
| `/notificacoes` | Central de notificações | P1 |
| `/perfil` | Meu perfil e configurações (editar nick, posições, nível GC, link GC, bio, trocar conta demo, instalar app) | P1 |
| `/campeonatos` | Lista com filtros (Inscrições abertas, Em andamento, Em breve, Finalizados), busca | P2 |
| `/campeonatos/:id` | Página do campeonato: abas Visão geral, Chaves (por estágio), Partidas, Times, Regras; botão Inscrever time | P2 |
| `/campeonatos/:id/inscricao` | Inscrição do time (capitão escolhe elenco titular/reservas, aceita regras) | P2 |
| `/partidas/:id` | Sala da partida (lobby): times/elencos, check-in, instruções GamersClub, reporte/confirmação/contestação de placar, linha do tempo | P3 |
| `/minhas-partidas` | Próximas, aguardando ação (check-in/reporte/confirmação), histórico do meu time | P3 |
| `/times` | Diretório de times com busca | P4 |
| `/times/novo` | Criar time | P4 |
| `/times/:id` | Página do time: cabeçalho, elenco, estatísticas, **títulos em lista cronológica**, **histórico de partidas em lista cronológica**, campeonatos disputados | P4 |
| `/times/:id/gerenciar` | Gestão de elenco (capitão): convidar, remover, titular/reserva/coach, transferir capitania, pedidos de entrada, elenco travado durante campeonato | P4 |
| `/jogadores/:id` | Perfil público de jogador | P4 |
| `/free-agents` | Mural: jogadores procurando time (LFT) e times procurando jogadores (LFP), filtros por posição/nível, convidar/pedir para entrar | P4 |
| `/ranking` | Ranking de times por temporada (pontos e Elo, variação de posição, forma recente), top 3 em pódio | P5 |
| `/hall-da-fama` | Campeões por campeonato (cronológico), times com mais títulos | P5 |
| `/historico` | Histórico de competições: abas **Finalizadas** e **Arquivadas** (apagadas — seção específica, com badge "Arquivada", visíveis a todos; admin pode reativar) | P5 |
| `/suporte` | Meus tickets de suporte + abrir ticket + conversa | P5 |
| `*` | 404 | F1 |

Admin (layout `AdminShell` dentro do AppShell, com navegação própria; guard `RequireAdmin`):

| Rota | Página | Dono |
|---|---|---|
| `/admin` | Painel: KPIs, fila de disputas, partidas aguardando confirmação, check-ins vencendo, inscrições pendentes, atalhos | P7 |
| `/admin/campeonatos` | Lista de campeonatos (todos, inclusive rascunhos e arquivados) com ações editar/apagar(arquivar)/reativar/duplicar | P6 |
| `/admin/campeonatos/novo` | **Construtor de campeonato** (wizard): 1) Informações 2) Inscrições e regras 3) Estágios 4) Pontuação 5) Revisão/publicar | P6 |
| `/admin/campeonatos/:id` | Gerenciar campeonato: status, inscrições (aprovar/rejeitar/seed), gerar estágio, avançar estágio, finalizar, simular resultados (demo), editar | P6 |
| `/admin/campeonatos/:id/editar` | Mesmo wizard em modo edição | P6 |
| `/admin/disputas` | Fila de disputas + detalhe com os dois reportes, links GamersClub, mensagens, decisão | P7 |
| `/admin/partidas` | Todas as partidas com filtros; editar resultado, W.O., reagendar | P7 |
| `/admin/times` | Times: editar, banir, dissolver | P7 |
| `/admin/usuarios` | Usuários: promover/rebaixar admin, banir | P7 |
| `/admin/suporte` | Tickets de todos: responder, fechar | P7 |
| `/admin/auditoria` | Log de auditoria | P7 |
| `/admin/sistema` | Dados de demonstração: resetar, exportar/importar JSON, "processar prazos" (check-in/W.O./auto-confirmação) | P7 |

## Regras de negócio

### Campeonato e estágios
- Um campeonato tem 1..N **estágios** em ordem. Formatos: `single_elim`, `double_elim`, `round_robin` (grupos),
  `swiss`, `gsl` (grupos de 4, dupla eliminação curta). Cada estágio define `bestOf`, `finalBestOf`, nº de grupos e
  **quantos avançam** (`advancePerGroup`; no suíço = total que atinge `swissWins`). O último estágio coroa o campeão
  (`advancePerGroup = 0`).
- Validação no construtor: o número de classificados do estágio N deve ser compatível com o estágio N+1 (ex.: eliminação
  precisa de 2..64 times; dupla eliminação de 4..64; GSL de grupos de 4; suíço ≥ 8 e par). Mostrar avisos claros.
- Seeding: `elo` (padrão), `random`, `manual` (admin arrasta/numera), `previous_stage` (ordem de classificação; nos
  playoffs após grupos usar seed "1º do grupo A x 2º do grupo B").
- Fluxo do admin: rascunho → abrir inscrições → fechar → **gerar estágio 1** → partidas acontecem → **avançar estágio**
  (calcula classificação e gera o próximo) → ... → **finalizar** (calcula colocações, pontos da temporada, campeão,
  Elo já atualizado partida a partida, snapshot de ranking, notificações).
- **Apagar** = soft delete (`deletedAt`, `deletedReason`). Campeonato apagado sai das listas normais e aparece em
  `/historico` aba **Arquivadas** e em `/admin/campeonatos` (filtro). **Reativar** limpa `deletedAt` e volta ao status anterior.
- Byes: avançam automaticamente com `result.source = 'bye'`.

### Partida (lobby → GamersClub → reporte)
1. Partida com os dois times definidos e horário: `scheduled`.
2. `checkInOpensMinutes` antes (padrão 30): `checkin`. Cada capitão (ou qualquer jogador do elenco) faz check-in.
3. Ambos com check-in → `ready`: a sala mostra código da lobby (`lobby.code`), senha, time anfitrião (cria a sala na
   GamersClub e cola o link da sala em `gcRoomUrl`), passo a passo "1. Abra a GamersClub 2. Crie/entre na sala ... 3. Jogue
   4. Volte e reporte o placar com o link da partida".
4. Se ao fechar o check-in (`checkInClosesMinutes` antes do horário, padrão 5... ou no horário) só um time fez
   check-in → **W.O.** para quem fez (`walkover`, placar 1-0 em bo1 ou 2-0 em bo3). Ninguém fez → W.O. duplo
   (`winnerId: null`, admin decide em eliminação). Processado pela função `processDeadlines(now)` (chamada ao abrir o app,
   a cada minuto via `setInterval` no AppShell, e pelo botão em `/admin/sistema`).
5. Após jogar, **qualquer capitão reporta** placar + **link da partida na GamersClub** (obrigatório, validar URL
   http(s)) → `awaiting_confirmation`. O outro capitão **confirma** (→ `finished`, `source: 'agreement'`) ou **contesta**
   informando o placar que considera correto + link → abre **disputa** (`disputed`). Se os dois reportarem placares
   diferentes, a disputa abre automaticamente. Sem resposta em `reportConfirmMinutes` (padrão 60) → auto-confirma.
6. **Disputa**: a prova é o link da partida na GamersClub. Admin vê os dois reportes lado a lado com os links, pode trocar
   mensagens com os capitães e decide placar/vencedor (`source: 'admin'`). Notifica os dois times.
7. Ao finalizar uma partida: atualiza Elo dos dois times (K=32; bo3 margem 2-0 multiplica 1.1), propaga vencedor/perdedor
   para `nextMatchId`/`loserNextMatchId`, gera próxima rodada do suíço quando a rodada termina, marca estágio como
   terminado quando todas acabam, notifica.
- Placar válido: bo1 → rounds (ex.: 13-9, vencedor ≥ 13, prorrogação permitida 16-14, 19-17...) **ou** mapa 1-0; para
  simplificar o MVP o placar de bo1 é em **rounds** e de bo3/bo5 em **mapas** (com rounds por mapa opcionais).

### Times e elenco
- Nome único, tag 2–5 letras maiúsculas única. Criador vira capitão. Um usuário pertence a no máximo um time.
- Elenco: até 5 titulares, 2 reservas, 1 coach. Mín. 5 para inscrever.
- **Elenco travado** enquanto o time estiver em campeonato `ongoing` com inscrição aprovada (não pode remover nem
  adicionar; mostrar cadeado e motivo). Capitão pode transferir capitania (não travado).
- Convites (capitão → jogador) e pedidos de entrada (jogador → time), com notificações.
- Histórico de membros em `memberships` (para "ex-jogadores" na página do time e times anteriores no perfil).

### Ranking
- Por temporada. **Pontos** por colocação final (`placementPoints` do campeonato, padrão: 1º 1000, 2º 700, 3º-4º 450,
  5º-8º 250, 9º-16º 100, demais 25). Ordena por pontos, desempate Elo.
- **Elo** começa em 1000, atualizado a cada partida.
- Variação de posição vs. snapshot anterior (setas ▲▼), forma recente (últimos 5), títulos.

### Notificações
Geradas pelas ações do store (ver `NotificationType`). Badge de não lidas no sino do header e no item do bottom nav.
Clicar leva a `href` e marca como lida. "Marcar todas como lidas".

### Suporte
Usuário abre ticket (categoria, assunto, mensagem, partida relacionada opcional). Admin responde em `/admin/suporte`.

## Store — contrato (`src/store`)

Implementado em `src/store/useApp.ts` (zustand + persist) com:

```ts
interface AppState {
  db: Database
  session: { userId: ID | null }
  // ui
  toasts: Toast[]   // { id, kind: 'success'|'error'|'info'|'warning', title, description? }
  // auth
  login(userId: ID): void; logout(): void
  // generic
  toast(t: Omit<Toast,'id'>): void; dismissToast(id: ID): void
  resetDemo(): void; exportDb(): string; importDb(json: string): Result
  processDeadlines(now?: Date): void
  // profile
  updateProfile(patch: Partial<Pick<User,'nickname'|'bio'|'positions'|'gcLevel'|'gcProfileUrl'|'state'|'realName'>>): Result
  // teams
  createTeam(input: { name, tag, color, state?, bio? }): Result<ID>
  updateTeam(teamId, patch): Result
  inviteToTeam(teamId, userId, message?): Result
  respondInvite(inviteId, accept: boolean): Result
  requestToJoin(teamId, message?): Result
  respondJoinRequest(requestId, accept: boolean): Result
  removeMember(teamId, userId): Result
  setMemberSlot(teamId, userId, slot: RosterSlot): Result
  transferCaptain(teamId, userId): Result
  leaveTeam(): Result
  // free agents
  upsertFreeAgentPost(input): Result<ID>; closeFreeAgentPost(id): Result
  // tournaments (player side)
  registerTeam(tournamentId, rosterUserIds: ID[]): Result
  withdrawRegistration(registrationId): Result
  // matches
  checkIn(matchId): Result
  setLobbyRoomUrl(matchId, url): Result
  reportScore(matchId, input: { scoreA, scoreB, matchUrl, maps?, note? }): Result
  confirmScore(matchId): Result
  contestScore(matchId, input: { scoreA, scoreB, matchUrl, reason }): Result
  // notifications
  markNotificationRead(id): void; markAllNotificationsRead(): void
  // support
  openTicket(input): Result<ID>; replyTicket(ticketId, body): Result; closeTicket(ticketId): Result
  // admin (all check role === 'admin' and write AuditLogEntry)
  adminSaveTournament(input: TournamentDraft): Result<ID>  // create or update, includes stages definitions
  adminSetTournamentStatus(id, status): Result
  adminDeleteTournament(id, reason): Result   // soft delete
  adminRestoreTournament(id): Result
  adminDuplicateTournament(id): Result<ID>
  adminSetRegistrationStatus(registrationId, status): Result
  adminSetSeeds(tournamentId, orderedTeamIds: ID[]): Result
  adminGenerateStage(stageId): Result          // builds groups + matches from participants
  adminAdvanceStage(tournamentId): Result      // finish current stage, seed + generate next, or finish tournament
  adminFinishTournament(id): Result
  adminSimulateMatch(matchId): Result          // demo: random plausible result
  adminSimulateRound(stageId): Result          // demo: all playable matches in current round
  adminSetMatchResult(matchId, input: { scoreA, scoreB, winnerId, note }): Result
  adminApplyWalkover(matchId, winnerTeamId: ID | null): Result
  adminRescheduleMatch(matchId, isoDate): Result
  adminResolveDispute(disputeId, input: { scoreA, scoreB, winnerId, note }): Result
  adminDisputeMessage(disputeId, body, internal: boolean): Result
  adminSetUserRole(userId, role): Result; adminBanUser(userId, banned: boolean): Result
  adminBanTeam(teamId, banned: boolean): Result; adminUpdateTeam(teamId, patch): Result
}
type Result<T = void> = { ok: true; value: T } | { ok: false; error: string }
```

Toda ação valida permissões e regras e retorna `Result` com mensagem de erro em pt-BR; as páginas mostram `toast`.

Seletores/hooks em `src/store/selectors.ts` (todos memoizados/estáveis, usando `useShallow` quando retornam arrays/objetos):
`useCurrentUser()`, `useIsAdmin()`, `useMyTeam()`, `useIsCaptain(teamId?)`, `useUnreadCount()`, `useUser(id)`,
`useTeam(id)`, `useTournament(id)`, `useTournaments(filter)`, `useStage(id)`, `useStagesOf(tournamentId)`,
`useMatch(id)`, `useMatchesOf({ tournamentId?, stageId?, teamId?, status? })`, `useMyNextMatches()`,
`useMyPendingActions()` (check-ins, reportes, confirmações pendentes do usuário), `useRanking(seasonId)`,
`useTeamHistory(teamId)` (partidas cronológicas), `useTeamTitles(teamId)`, `useStandings(stageId, groupId?)`,
`useNotifications()`, `useDisputes(status?)`, `useTickets(scope)`, `useHallOfFame()`, `useArchivedTournaments()`,
`useActiveSeason()`. Funções puras equivalentes em `src/store/queries.ts` (recebem `db`) para reuso e testes.

## Motor de chaves (`src/domain/bracket`)

Funções puras e testadas:
- `seedOrder(n)` — ordem padrão de seeds (1v16, 8v9, ...).
- `generateSingleElim(stage, teamIds, opts)` → `Match[]` com `nextMatchId`, byes, disputa de 3º opcional.
- `generateDoubleElim(stage, teamIds, opts)` → upper, lower, grand final (+ reset opcional).
- `generateRoundRobin(stage, groups)` → método do círculo, ida ou ida e volta.
- `generateSwissRound(stage, matches, roundNumber)` → pareia times com mesmo recorde, evitando revanches; rodada 1 por seed (metade de cima x metade de baixo).
- `generateGsl(stage, groups)` → abertura (1x4, 2x3), vencedores, eliminação, decisiva.
- `computeStandings(stage, matches, groupId?)` → `StandingRow[]` (vitórias, saldo, confronto direto).
- `resolveAdvancement(stage, matches)` → times que avançam em ordem de seed para o próximo estágio.
- `computePlacements(tournament, stages, matches)` → colocações finais.
- `applyMatchResult(db, matchId, result)` → propaga vencedor/perdedor e status.
- `updateElo(a, b, result)`.
- `validateStagePlan(stages, teamCount)` → avisos/erros para o construtor.

## Dados de demonstração (`src/mock/seed.ts`)

Determinístico (PRNG com semente), datas **relativas a agora** (gerado no primeiro carregamento):
- ~32 times fictícios brasileiros (nomes criativos, tags, cores), ~170 jogadores com nicks, posições, níveis GC; 1 admin
  ("Admin Arena"); alguns free agents sem time.
- Temporada 2026 ativa + Temporada 2025 encerrada.
- Campeonatos: (a) 2 finalizados na temporada 2025 e 2 na 2026 com histórico completo (campeões diferentes);
  (b) 1 **em andamento** com Suíço (16 times, bo1, 3-3) → Playoffs eliminação simples (8, bo3) — estado no meio do suíço,
  com partidas finalizadas, uma em `checkin`, uma `ready`, uma `awaiting_confirmation`, uma `disputed`;
  (c) 1 em andamento com Grupos (4×4, round robin) → dupla eliminação; (d) 1 com **inscrições abertas**; (e) 1 em breve;
  (f) 1 **rascunho**; (g) 2 **arquivados** (apagados, com motivo).
- Notificações, convites, pedidos, posts de free agents, tickets, disputas, auditoria e 6+ snapshots de ranking.
- Contas demo: capitão com partida hoje (check-in aberto), jogador sem time, jogador de time, admin.

## Layout (resumo — detalhes em DESIGN.md)

- Mobile: header (hamburger à esquerda abre drawer; logo do time/avatar + título da página + subtítulo; sino de notificações),
  **bottom nav** fixa com 5 posições e botão central circular elevado (âmbar) que leva à **próxima partida / sala** do usuário
  (ou a campeonatos se não houver), badges de contagem. Drawer com as demais telas e o perfil/conta.
- Tablet: idem ou rail. Desktop: sidebar fixa à esquerda com todas as seções + topbar.
- Admin: subnavegação em abas roláveis no mobile / lista lateral no desktop.
- Banner de instalação do PWA (Android: `beforeinstallprompt`; iOS: instrução "Compartilhar → Adicionar à Tela de Início").
