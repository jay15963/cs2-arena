# CS2 Arena — Design System

> **Versão 1.1** · 08/12/2026 · Direção aprovada: **"Dark esports"**. Fundo escuro em camadas, acento âmbar no
> espírito do CS2 e cards com brilho sutil (referências: FACEIT e Godly).
>
> **1.1 (revisão crítica):** offsets de safe area/sticky unificados (`--header-total`, `--nav-offset`), bottom nav com
> rótulos alinhados e botão central realmente elevado, `MatchCard` empilhado no mobile, ScoreStepper e calendário que
> cabem em 360px, sala da partida com herói em largura total no desktop, cascata dos cards com moldura corrigida,
> assinatura visual (§2.16) e componentes que faltavam (§5.25–5.29).
>
> Este é o documento de referência visual e de interação. O `docs/SPEC.md` define **o que** o produto faz; este
> documento define **como ele se parece e se comporta**. Se os dois divergirem, o SPEC decide o escopo e este
> documento decide a forma.

**Como usar**

- **Tokens.** Copie a §2.15 para `src/styles/index.css` (Tailwind v4, `@theme`). Componentes não usam hex solto,
  só as classes geradas (`bg-surface-2`, `text-fg-muted`, `bg-win/14`…). A paleta padrão do Tailwind (zinc,
  amber…) é **removida** de propósito.
- **Organização.** Componentes base ficam em `src/components/ui/*` e os de layout em
  `src/components/layout/*`. Os títulos da §5 são os nomes dos componentes.
- **Cores semânticas.** Ficam centralizadas em `src/components/ui/tones.ts` (§2.6). Nunca monte classes de cor
  por concatenação (`bg-${cor}/14`), porque o Tailwind não detecta classes geradas em tempo de execução.
- **Medidas.** Toda medida aparece em px **e** em classe Tailwind. Se as duas divergirem, vale a classe.
- **Copy.** Todo texto de interface é em pt-BR (§10). Caixa alta só via CSS (`uppercase`), nunca digitada na string.

## Sumário

1. [Princípios e referências](#1-princípios-e-referências)
2. [Tokens](#2-tokens)
3. [Layout responsivo](#3-layout-responsivo)
4. [Navegação e arquitetura de informação](#4-navegação-e-arquitetura-de-informação)
5. [Componentes](#5-componentes)
6. [Microinterações e animações](#6-microinterações-e-animações)
7. [Acessibilidade](#7-acessibilidade)
8. [PWA, GitHub Pages e roteamento](#8-pwa-github-pages-e-roteamento)
9. [Anti-padrões](#9-anti-padrões)
10. [Conteúdo e formatação (pt-BR)](#10-conteúdo-e-formatação-pt-br)
- [Apêndice A — Estados da partida → UI](#apêndice-a--estados-da-partida--ui)
- [Apêndice B — Padrões de página](#apêndice-b--padrões-de-página)
- [Apêndice C — Checklist visual de PR](#apêndice-c--checklist-visual-de-pr)

---

## 1. Princípios e referências

### 1.1 Princípios

1. **Escuro em camadas, luz por luminância.** A profundidade vem de 5 níveis de superfície, de uma hairline de 1px
   e de um realce interno no topo dos cards, não de sombra preta (é o que Linear e Muzli fazem). Nunca use `#000` puro.
2. **Âmbar significa ação ou "o seu".** Ele marca o CTA, o botão central, a aba ativa, o seu time na chave, o
   check-in e o que espera por você. Se tudo for âmbar, nada se destaca. A FACEIT usa o laranja só em ação e na aba ativa.
3. **Os dados são o conteúdo.** Placar, Elo, posição e contagem regressiva usam números tabulares e fonte display
   condensada nos tamanhos grandes. A densidade é de HLTV, com a legibilidade de um app.
4. **A base é o celular de 360px, pensado para o polegar.** As ações primárias ficam embaixo (bottom nav e CTA fixo
   acima da barra) e o topo fica para contexto. Nenhuma página tem largura fixa. A página de campeonato da
   GamersClub, que quebra em 375px, é o exemplo do que evitar.
5. **Navegação combinada.** Os destinos principais ficam sempre visíveis (bottom nav, rail ou sidebar) e o resto vai
   para o hambúrguer. Em teste da NN/g, a navegação combinada foi usada por 86% dos usuários, contra 57% da
   navegação só escondida.
6. **O estado é sempre explícito.** Cada situação de partida tem texto, cor e ícone, nunca só cor. O próximo passo do
   usuário é sempre um botão visível.
7. **Prova e confiança.** O link da partida na GamersClub é a prova. O fluxo de placar mostra quem reportou, quando,
   qual é o prazo e o que acontece se ninguém responder.
8. **Movimento com propósito.** Só anime `transform` e `opacity`, com no máximo 400ms em UI, e respeite
   `prefers-reduced-motion`.
9. **Comportamento de app nativo.** O PWA é instalável, abre offline, respeita as safe areas, não dá zoom em input no
   iOS e não faz o layout pular.
10. **Identidade em poucos gestos.** Quatro motivos recorrentes (barra de acento inclinada, cantoneiras de HUD nos
    heróis, a mira do logo como marca-d'água e os números condensados, §2.16) fazem a tela ser reconhecível sem
    imagens oficiais do jogo e sem a estética "gamer RGB".
11. **Do 360px ao 2560px, nada estica.** No celular, cada componente tem um layout pensado para 328px úteis (não uma
    versão espremida do desktop); no desktop largo, tudo tem largura máxima e o que pede ação ganha o espaço.

### 1.2 Referências usadas

Estão listadas só as fontes que de fato alimentaram decisões deste documento. A maioria foi visitada em navegador a
375px e no desktop, com estilos medidos via `getComputedStyle`. As marcadas com ◐ foram lidas parcialmente; o motivo
está entre parênteses.

**Plataformas de esports e CS2**

| Referência | URL | O que emprestamos |
|---|---|---|
| HLTV: ranking de times | https://www.hltv.org/ranking/teams | A linha de ranking: posição, variação ▲/▼/–, logo, nome, pontos e elenco em 11px separado por "•". O top 1 aparece expandido. Controle segmentado acima da lista. |
| HLTV: partidas e resultados | https://www.hltv.org/matches · https://www.hltv.org/results | Partida em uma única faixa (time A alinhado à direita, placar no centro, time B), lista agrupada por data, selo AO VIVO com chip "MD3", nomes truncados a 375px e faixa de dias para escolher a data. |
| HLTV: página de partida | https://www.hltv.org/matches/2401031/tyloo-vs-avengers-esl-challenger-league-season-52-asia-pacific-cup-4 | Hero com os logos nas laterais e o placar no centro, veto numerado, cards de mapa com parciais CT/TR e tag PICK, cabeçalho compacto que fica fixo ao rolar. |
| HLTV: página de time | https://www.hltv.org/team/8297/furia | Cabeçalho do time, tiles de ranking, faixa de troféus rolável e abas roláveis. Dela vêm as **pílulas de colocação ouro, prata e bronze** (cores e 65px de largura). |
| HLTV: evento com Swiss e playoffs | https://www.hltv.org/events/8302/pgl-major-singapore-2026 | O **Swiss visual que cabe em 355px**: 5 colunas, tiles de 61×30, círculos de 22px, tinta verde no vencedor e blocos Classificados/Eliminados. Também a chave compacta no mobile (cerca de 88px) e a vaga TBD com os logos candidatos esmaecidos. |
| ◐ Liquipedia Counter-Strike (HTML lido pela API pública; o visual ficou atrás do Cloudflare) | https://liquipedia.net/counterstrike/BLAST/Major/2025/Austin | Medidas de chave (card de 200px, 88px no mobile, 26px por time, conectores de 2px), rótulos de rodada longos e curtos conforme a largura, a tabela Swiss (# · Time · V-D · Rounds · BH · R1–R5) e a timeline por ano. |
| FACEIT: matchroom, campeonato e home | https://www.faceit.com/en | Paleta quase preta com laranja só em ação, Geist mais display condensado em caixa alta e a escala tipográfica (overline de 10–11px com tracking largo, título 22/28). Também o hero da sala com anéis nos logos, abas sticky, a lista "Detalhes" (ícone + overline + valor), a contagem de check-in em laranja e o CTA largo de 52px. |
| Challengermode: overview e chave | https://www.challengermode.com/s/PGLCS2_EU/tournaments/b564ec0a-9826-4d16-6362-08dc13bf1cb0/brackets/1 | Card de chave com linhas de 40px, vencedor mais claro e em negrito, seed sobre o avatar e pílula de status acima do card. Bye como "Sem adversário" com círculo tracejado, a próxima coluna aparecendo no mobile, timeline de fases com bloco de data e contadores Inscritos/Confirmados/Vagas. |
| start.gg: evento e chave | https://www.start.gg/tournament/lvlup-expo-2024-pc-games/event/3000-counter-strike-2-5v5s/brackets/1573788/2359431 | Letra como ID de cada partida e vagas no formato "Vencedor de A". Bottom nav de 5 itens com rótulo e rail lateral de ícones. |
| ◐ GamersClub: campeonato (só esta página abriu; a home tem Cloudflare) | https://gamersclub.com.br/tournaments/cs/10400 | Tabela de grupo (J V D E RV RP SR P, com tooltips), janela de check-in (21:00–21:55 para início às 22:00) e borda colorida pelo status. **Contraexemplo de responsividade.** |
| BLAST.tv /cs | https://blast.tv/cs | Chips roláveis cortados na borda, ticker de placar em caixinhas, contagem em Dias/Horas/Min/Seg e CTA centralizado. |
| Counter-Strike 2 (site oficial) | https://www.counter-strike.net/ | Justifica o âmbar (#E8B123) como cor do CS e dá o fade da imagem para o fundo (paradas em 60%, 80% e 100%). |
| VALORANT Esports (pt-BR) | https://valorantesports.com/pt-BR/ | Stepper de etapas com "AGORA", contagem regressiva em 4 colunas com divisórias (DIAS/H/MIN/S), glow ambiente e hambúrguer em quadrado arredondado. |
| Leetify | https://leetify.com/ | Gradiente dourado de troféu (#FFDF9D→#B77B45) para o Hall da Fama, hero "VITÓRIA 13:9" sobre o mapa escurecido e chips de metadados. |

**Fluxos de placar, check-in e W.O.** (lidos na documentação de ajuda)

| Referência | URL | O que emprestamos |
|---|---|---|
| Challengermode Support: reporte de resultado | https://support.challengermode.com/pt/participar-de-um-torneio/player-reporting | Qualquer jogador reporta. Se os dois reportes forem iguais, o resultado é automático; depois do primeiro reporte começa uma contagem; disputas vão para o admin. |
| Battlefy Help: confirmação de placar | https://help.battlefy.com/en/articles/6966478-using-score-confirmation-on-battlefy | Card "Está correto / Contestar" com contagem regressiva e confirmação automática no fim do prazo. O "I'm Ready" por partida gera W.O. |
| start.gg Help: reporte de resultado | https://help.start.gg/en/articles/13766247-reporting-match-results | Reporte rápido: vitória, derrota ou DQ, com placar opcional. |
| Toornament Help: reporte pelo participante | https://help.toornament.com/match/participant-match-reporting | A partida fica "não validada" até o admin decidir, e a decisão dele é final. |

**Modelo e renderização de chaves**

| Referência | URL | O que emprestamos |
|---|---|---|
| brackets-manager.js, brackets-model e brackets-docs | https://github.com/Drarig29/brackets-manager.js | O vocabulário (BYE × TBD, forfeit, chave superior e inferior, grande final com reset), a ordem de seeds inner_outer, a ordem de entrada na chave inferior e os nomes de rodada pela fração da final. |
| brackets-viewer.js | https://github.com/Drarig29/brackets-viewer.js | Conectores de 2px, seed "#1" antes do nome, origem das vagas e destaque do participante no hover. |
| @g-loot/react-tournament-brackets | https://github.com/g-loot/react-tournament-brackets | A fórmula de posicionamento absoluto, as ligações explícitas para a próxima partida do vencedor e do perdedor e o destaque de conector. **Não entra como dependência**: é LGPL e usa styled-components. |
| react-brackets (README) | https://cdn.jsdelivr.net/npm/react-brackets@0.4.7/README.md | A troca para visualização por rodada, com swipe, abaixo de um breakpoint. |
| Framer: 26 Tourney Bracket | https://www.framer.com/marketplace/components/26-tourney-bracket/ | No celular, abas por rodada com um ponto nas rodadas em que o seu time joga; tocar num time destaca o caminho dele. |

**Padrões mobile, navegação e acessibilidade**

| Referência | URL | O que emprestamos |
|---|---|---|
| Material 3, docs do MDC Android (BottomNavigation, NavigationRail, NavigationDrawer, FAB/BottomAppBar, TopAppBar) | https://github.com/material-components/material-components-android/tree/master/docs/components | Barra de 64dp, pílula do item ativo de 56×32 e no máximo 5 destinos. Rail de 80dp com o FAB no topo. Drawer com scrim de 60% e canto de 16dp. FAB de 56dp. No top app bar, o ícone de navegação é menu ou voltar; a barra muda de cor ao rolar. |
| Apple HIG: Tab bars e Sidebars | https://developer.apple.com/design/human-interface-guidelines/tab-bars | Até 5 abas, sem aba "Mais", rótulos sempre visíveis, badge só para o que é crítico e barra sempre visível. Em telas grandes, a tab bar vira sidebar. |
| Mobbin Glossary: tab bar, FAB, carrossel e skeleton | https://mobbin.com/glossary/tab-bar | Botão central protuberante quando o número de itens é ímpar. FAB só para ação construtiva. O skeleton espelha o layout real. |
| Pratt IxD: críticas de FotMob e Sofascore | https://ixd.prattsi.org/2021/09/design-critique-fotmob-android-app/ | O item cortado na borda indica que há rolagem. Nunca esconder os rótulos da barra. |
| Lickability: Apple Sports | https://lickability.com/blog/apple-sports/ | Placar compacto em fonte de largura variável; grade densa que trunca os nomes sem desalinhar as colunas. |
| NN/g: hambúrguer, skeleton e tabelas no mobile | https://www.nngroup.com/articles/hamburger-menus/ | Navegação combinada. Skeleton só quando a espera passa de cerca de 1s. Tabela com a primeira coluna travada e cabeçalho sticky. |
| WCAG 2.2 (SC 2.5.8) e ARIA APG Dialog | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ | Alvo mínimo de 24px (AA), com 44px como meta. Foco preso no diálogo, Esc fecha e o foco volta ao gatilho. |
| MDN: `<dialog>` e `env()` | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog | `showModal()` põe o diálogo no top layer e deixa o resto inerte; `@starting-style` anima a entrada; `env()` dá as safe areas. |
| web.dev: design de PWA, sidenav, abas e unidades de viewport | https://web.dev/learn/pwa/app-design | `viewport-fit=cover`, `display-mode: standalone`, drawer com translateX, abas com scroll-snap e `dvh`/`svh`. |
| Chrome for Developers: interactive-widget, View Transitions, overscroll e carrosséis | https://developer.chrome.com/docs/web-platform/view-transitions/same-document | Como o teclado afeta elementos fixos, transições de rota, scroll-snap e `::scroll-button` apenas como melhoria progressiva. |
| shadcn/ui: Sidebar, Blocks e Drawer | https://ui.shadcn.com/docs/components/sidebar | Sidebar de 16rem que recolhe para ícones, atalho Ctrl/Cmd+B e estado persistido. Dialog no desktop e sheet no mobile. Stat cards com container queries. |
| WebKit bug 301994 | https://bugs.webkit.org/show_bug.cgi?id=301994 | Testar `safe-area-inset-top` em PWA instalada no iOS 26.x em aparelho real. |

**Efeitos visuais e componentes em Tailwind**

| Referência | URL | O que emprestamos |
|---|---|---|
| Linear | https://linear.app/ | Overlays brancos com alfa, hairlines de 7 a 12%, status em tint de 10 a 14% e realce interno de 1px. |
| Dark Mode Design e Muzli (dark design systems; tendências mobile 2026) | https://www.darkmodedesign.com/ · https://muz.li/blog/dark-mode-design-systems-a-complete-guide-to-patterns-tokens-and-hierarchy/ | Elevação por luminância em 4 ou 5 degraus. Vidro só em barras e toasts. Zona do polegar. |
| Godly → Recent | https://recent.design/?ref=godly | Hoje godly.website redireciona para cá. Serviu de inspiração para badges de conquista e microinterações no Hall da Fama e no perfil. |
| Awwwards: Games & Entertainment | https://www.awwwards.com/websites/games-entertainment/ | Troféu como peça central e "story timeline" no Hall da Fama, sem WebGL. |
| Cruip: spotlight, bordas animadas, contador e shine | https://cruip.com/how-to-create-a-spotlight-card-hover-effect-with-tailwind-css/ | Spotlight de borda com um único listener, borda conic com `@property`, contador com `@property --num` e brilho no CTA. |
| Magic UI: Border Beam e Magic Card | https://magicui.design/docs/components | Gradiente que segue o cursor e feixe percorrendo a borda, ambos reimplementados em CSS. |
| HyperUI, Preline e Flowbite (markdown no GitHub) | https://hyperui.dev/components/application/side-menu · https://preline.co/docs/sidebar.html · https://github.com/themesberg/flowbite/blob/main/content/components/bottom-navigation.md | Grupos colapsáveis com `<details>`, a11y do toggle off-canvas e estrutura da bottom nav com botão central. |
| Tremor Tracker e Origin UI | https://www.tremor.so/docs/visualizations/tracker · https://coss.com/origin | Barra de forma recente e catálogo de padrões para timeline, stepper e notificações. |
| FontAlternatives, Google Fonts e Fontsource | https://fontalternatives.com/blog/gaming-fonts-hud-esports-branding/ | `tabular-nums` nas estatísticas. A Saira é variável em peso **e largura** (wdth 50–125%) e a Geist é variável. As duas são self-hosted pelo Fontsource. |

**PWA, build e deploy**

| Referência | URL | O que emprestamos |
|---|---|---|
| vite-plugin-pwa (guia, docs e assets generator) | https://vite-pwa-org.netlify.app/guide/ | `registerType: 'prompt'`, manifest mínimo, ícones gerados a partir de 1 SVG e `useRegisterSW`. |
| Vite: deploy no GitHub Pages | https://vite.dev/guide/static-deploy | `base` e o workflow oficial com as actions do Pages. |
| React Router v8 (guia de upgrade, changelog e `createHashRouter`) | https://reactrouter.com/api/data-routers/createHashRouter | O v8 remove o `react-router-dom`; o `RouterProvider` vem de `react-router/dom`; hash router em modo Data. |
| web.dev: install UI personalizada e enriquecida | https://web.dev/articles/customize-install · https://web.dev/articles/web-apps/richer-install-ui | `beforeinstallprompt` e `appinstalled`; screenshots `narrow` e `wide`. |
| firt.dev (PWA no iOS) e Ben Frain (iOS 26) | https://firt.dev/notes/pwa-ios/ · https://benfrain.com/ios26-safari-theme-color-tab-tinting-with-fixed-position-elements/ | No iOS a instalação é manual e só parte do manifest é honrada. O tint das barras vem do `body`, não do `theme-color`. |
| Tailwind CSS v4.3 | https://tailwindcss.com/blog/tailwindcss-v4-3 | `@theme`, `scrollbar-none`, `@container` e utilitários lógicos. |

Também consultadas, mas **sem uso como fonte**: ESL Play (não visitado); Minimal Gallery (404); Refero e
m3.material.io (renderizados só em JS e atrás de login); Lapa Ninja, Land-book, One Page Love, SiteInspire e
Landingfolio (nada aproveitável para esports em dark); Uiverse (403); e o case da Pixelmatters sobre a FACEIT, cujas
imagens não abriram.

### 1.3 Decisões de síntese (onde as pesquisas divergiram)

| Tema | Opções encontradas | Decisão | Motivo |
|---|---|---|---|
| Fonte display | Rajdhani, Teko, Saira | **Saira Variable** (eixos de peso e de largura) | Com uma só família dá para ter títulos semi-condensados (87,5%) e placares condensados (75%). É variável em peso, cobre latin-ext e tem pacote Fontsource conferido. A Teko lembraria demais a GamersClub. |
| Fonte UI | Inter, Geist | **Geist Variable**, mais **Geist Mono** para código de sala e IDs | É a stack da FACEIT e funciona muito bem entre 11 e 14px. |
| Âmbar | #FF7A1A, #FFB21A, #FBBF24, #F5A524 | **#FFB21A** como base; **#FF6B1A ("flame")** só em gradiente e destaque ao vivo | É mais "CS" que o amber-400 do Tailwind e tem 10,9:1 sobre o fundo. O texto sobre âmbar é sempre #1A1206. |
| Neutros | quentes (FACEIT #121212), frios (CS2 #0A0D12), azulados (Challengermode) | **Quase neutros, levemente frios** (#0A0B0F → #242936) | O frio realça o âmbar, que é complementar (como no site oficial do CS2), sem deixar a interface azul. |
| Tablet (768–1279px) | bottom nav ou rail | **Rail de 80px**, com hambúrguer e FAB "Partida" no topo | O Material 3 indica rail para a classe "medium". Libera altura no tablet em paisagem e mantém os mesmos destinos da bottom nav. |
| Sidebar | a partir de 1024px ou de 1280px | **A partir de 1280px (xl)**, com 256px e recolhível para 72px | Segue a definição do projeto. Entre 1024 e 1279px o rail deixa mais espaço para chaves e tabelas. |
| Drawer | Base UI Drawer, Vaul, `<dialog>` | **`<dialog>` nativo** com gesto de arrastar próprio | Não acrescenta dependência e já traz top layer, conteúdo inerte e Esc. O Vaul está sem manutenção. O Base UI fica como plano B, se surgir a necessidade de snap points. |
| Renderização da chave | brackets-viewer, g-loot, react-brackets | **Renderizador próprio**: cards em posição absoluta e uma única camada SVG para os conectores | Nenhuma lib atende ao mesmo tempo mobile, Swiss/GSL e o nosso tema. Aproveitamos a geometria do g-loot e a UX do brackets-viewer e do Framer. |
| Chave no mobile | colunas com snap e conectores; abas por rodada; modo compacto de 88px | **Abas por rodada com swipe** (padrão), **modo "Chave" compacto** como visão geral e **Tela cheia** | Os cards em largura total são fáceis de tocar, e a visão geral preserva a leitura da chave. |
| Botão central | "Jogar", "Partida" ou ação solta | **Destino "Partida"**: leva à sua próxima sala ou, sem partida, aos campeonatos | A HIG diz que abas navegam. Apps como Strava e TikTok colocam a ação principal no centro. |
| Roteamento | BrowserRouter com 404.html, HashRouter | **`createHashRouter`** | O GitHub Pages não tem rewrite. Com hash, todo link responde 200 (prévia no Discord e no WhatsApp) e funciona offline. |
| Pull-to-refresh | PTR customizado | **Não implementar no MVP** | Os dados são locais (Zustand + localStorage), então não há nada a buscar. |
| Ícones | — | **lucide-react 1.89**, com traço 1.75 (2.25 quando ativo) | Já está previsto no SPEC e combina com a direção visual. |

---

## 2. Tokens

Todos os valores abaixo estão no arquivo completo da §2.15. Os contrastes foram calculados pela fórmula WCAG 2.x
sobre as superfícies indicadas.

### 2.1 Superfícies, bordas e scrim

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `bg` | `#0A0B0F` | `bg-bg` | Canvas, `html`/`body`, cor do PWA (theme/background) e anel de recorte do botão central |
| `surface-1` | `#0F1117` | `bg-surface-1` | Barras: header ao rolar, bottom nav, rail, sidebar e drawer |
| `surface-2` | `#14171F` | `bg-surface-2` | Cards, linhas de lista, tabelas e cards do calendário |
| `surface-3` | `#1B1F29` | `bg-surface-3` | Hover, card dentro de card, linha vencedora da chave, cabeçalho de tabela e toast |
| `surface-4` | `#242936` | `bg-surface-4` | Inputs, popovers, segmento ativo, caixas de placar e sheets |
| `line` | `rgb(255 255 255 / .07)` | `border-line` | Hairline padrão e divisórias |
| `line-strong` | `rgb(255 255 255 / .12)` | `border-line-strong` | Hover, divisória forte e conectores da chave |
| `control` | `#646A7A` | `border-control` | Borda de input, checkbox e radio (3,3:1 sobre surface-2, atende WCAG 1.4.11) |
| `scrim` | `rgb(0 0 0 / .6)` | `bg-scrim` | Fundo atrás de drawer e modal |

Regras:

- Cada superfície é de 5 a 7% mais clara que a anterior. Para elevar, suba de superfície em vez de pôr sombra preta.
- O vidro (utilitário `glass`: `surface-1` a 80%, `blur(16px) saturate(140%)`) só aparece em header, bottom nav,
  drawer e toasts. Sempre tem fallback sólido. **Nunca** use vidro em tabela, formulário ou chave.
- Cards **não** levam `border` **e** `shadow-card` juntos: o `shadow-card` já desenha o anel de 1px.

### 2.2 Texto

| Token | Valor | Contraste (surface-2 / surface-4) | Uso |
|---|---|---|---|
| `fg` | `#F4F4F5` | 16,3:1 / 13,2:1 | Texto primário, nomes de time e números |
| `fg-muted` | `#B3B6BF` | 8,8:1 / 7,2:1 | Texto secundário e descrições |
| `fg-subtle` | `#8E93A0` | 5,8:1 / 4,7:1 | Terciário: metadados, rótulos de tabela, ícones inativos e perdedor na chave |
| `fg-faint` | `#585D6A` | 2,7:1 | **Só** para desabilitado e decoração (não é texto informativo) |

### 2.3 Marca (âmbar)

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `brand` | `#FFB21A` | `bg-brand` · `text-brand` | CTA, botão central, aba ativa, foco, seu time, check-in (10,9:1 sobre `bg`) |
| `brand-hover` | `#FFC247` | `hover:bg-brand-hover` | Hover do primário |
| `brand-press` | `#E89B00` | `active:bg-brand-press` | Pressionado |
| `brand-soft` | `#FFCB5C` | `text-brand-soft` | Texto sobre o tint âmbar (`bg-brand/14`), que dá 9,0:1 sobre surface-2 |
| `brand-ink` | `#1A1206` | `text-brand-ink` | Texto e ícone **sobre** âmbar (10,3:1). Branco sobre âmbar dá 1,8:1 e é proibido. |
| `flame` | `#FF6B1A` | `text-flame` · gradiente | Ponta laranja do gradiente de marca e destaque ao vivo. Não é cor de texto corrido. |

Gradiente de marca (`bg-brand-gradient`): `linear-gradient(135deg, #FFC247 0%, #FF9A1F 55%, #FF6B1A 100%)`.
O `brand-ink` mantém pelo menos 6,5:1 em qualquer ponto do gradiente.

### 2.4 Status

Cada cor de status tem uma **base**, usada em preenchimento, anel, ponto e barra, e uma variante **`-fg`**, usada em
texto sobre fundo escuro ou sobre o próprio tint. Em texto pequeno use sempre a `-fg`: a base vermelha, por exemplo,
cai para 4,4:1 sobre surface-3.

| Semântica | Base | `-fg` (texto) | Onde aparece |
|---|---|---|---|
| Vitória (`win`) | `#22C55E` | `#4ADE80` | Placar e chip "V" na perspectiva de um time, anel do carrossel, linha classificada. Texto sobre fundo verde sólido: `win-ink` `#052E16` (6,5:1). |
| Derrota (`loss`) | `#EF4444` | `#F87171` | Chip "D", anel do carrossel, linha eliminada |
| Empate (`draw`) | `#94A3B8` | `#CBD5E1` | Empate em round robin |
| Ao vivo (`live`) | `#F43F5E` | `#FB7185` | Ponto pulsante, borda animada. Pílula sólida em `live-solid` `#E11D48` com texto branco (4,7:1). |
| Pendente (`pending`) | `#FFB21A` | `#FFCB5C` | Check-in aberto, aguardando confirmação, "sua ação". É o mesmo âmbar da marca: **âmbar = algo depende de você**. |
| Disputa (`dispute`) | `#F97316` | `#FB923C` | Em disputa, junto do padrão listrado |
| Informação (`info`) | `#38BDF8` | `#7DD3FC` | Partida pronta, partida agendada no calendário, dicas |
| Sucesso (`success`) | `#34D399` | `#6EE7B7` | Inscrições abertas, inscrição aprovada, ação concluída ("Pronto" no check-in) |
| Neutro (`neutral`) | `#94A3B8` | `#CBD5E1` | Agendada, finalizada, W.O., cancelada, a definir |
| Destaque (`highlight`) | `#A78BFA` | `#C4B5FD` | Final e playoffs no calendário, formatos especiais |
| Admin (`admin`) | `#E879F9` | `#F0ABFC` | Prazos e itens exclusivos de admin |
| Perigo (`danger`) | `#DC2626` | — | Botão destrutivo sólido e **badge de contagem**. Texto branco dá 4,8:1; já o `#EF4444` com branco dá 3,8:1 e reprova. Hover em `#B91C1C`. |

**Regra de perspectiva.** Verde e vermelho só aparecem quando a tela é **do ponto de vista de um time**: histórico
do time, "Minhas partidas", carrossel. Em listas neutras (resultados do campeonato, chave), o vencedor se distingue
por **peso** (texto `fg`, 600–700) e o perdedor por `fg-subtle`, como na HLTV e na Challengermode. Pelo mesmo motivo,
a pílula "Finalizada" é **neutra** (§5.4): uma lista de 30 partidas encerradas não pode virar um mar verde.

**Pares que só se distinguem pelo matiz.** `live` × `loss` têm a mesma luminância (1,02:1) e `dispute` × `pending`
ficam a 1,55:1. Esses pares **nunca** se diferenciam só pela cor: "Ao vivo" sempre leva o rótulo e o ponto com ping
(e, no carrossel, um anel em gradiente `live → flame`, §5.18); "Em disputa" sempre leva o ícone `Gavel` e o listrado.

### 2.5 Jogo, pódio e Elo

| Token | Valor | Uso |
|---|---|---|
| `side-ct` | `#7FA2E8` | Lado CT nas parciais (7,0:1). O #5D79AE medido na HLTV dá só 4,1:1 e foi clareado. |
| `side-t` | `#DE9B35` | Lado TR nas parciais (7,6:1). Prefixo `side-` porque um token `t` geraria `.border-t { border-color }` e quebraria todo `border-t border-line` |
| `gold` / `gold-ink` | `#DEA905` / `#503D00` | Pílula de 1º lugar (4,9:1) |
| `silver` / `silver-ink` | `#C0C0C0` / `#404040` | Pílula de 2º lugar (5,7:1; o #525252 da HLTV dava 4,3:1) |
| `bronze` / `bronze-ink` | `#CD7F32` / `#3D1E02` | Pílula de 3º lugar (4,8:1; o #522B04 da HLTV dava 3,9:1) |
| `--gradient-gold` | `linear-gradient(180deg,#FFDF9D,#B77B45)` | Hall da Fama: borda e troféu do campeão (Leetify) |
| `--gradient-silver` | `linear-gradient(180deg,#E8EAEE,#8B93A1)` | Hall da Fama: 2º lugar |
| `--gradient-bronze` | `linear-gradient(180deg,#F2B48A,#8A4B2A)` | Hall da Fama: 3º lugar |

**Faixas de Elo** (o Elo de time começa em 1000). O anel de Elo (§5.5) é preenchido proporcionalmente ao progresso
dentro da faixa:

| Faixa | Elo | Cor |
|---|---|---|
| 1 | < 900 | `tier-1` `#71717A` |
| 2 | 900–1049 | `tier-2` `#22C55E` |
| 3 | 1050–1199 | `tier-3` `#FACC15` |
| 4 | 1200–1349 | `tier-4` `#FB923C` |
| 5 | ≥ 1350 | `tier-5` `#F43F5E` |

O nível GamersClub (1–21) aparece num chip **neutro** ("GC 14"), sem as cores da marca GC.

### 2.6 Tons (receita de tint) e `tones.ts`

Uma única receita vale para etiquetas, pílulas e fundos de status: **fundo na cor a 14%, texto na `-fg` e anel
interno de 1px na cor a 25–30%**. Todas as combinações ficam entre 5,6:1 (`loss`) e 10,3:1 (`neutral`) sobre
surface-2, e acima de 5,1:1 sobre surface-3.

```ts
// src/components/ui/tones.ts — strings completas para o Tailwind detectar
export const tone = {
  neutral:   'bg-white/6 text-neutral-fg ring-1 ring-inset ring-white/10',
  brand:     'bg-brand/14 text-brand-soft ring-1 ring-inset ring-brand/30',
  pending:   'bg-pending/14 text-pending-fg ring-1 ring-inset ring-pending/30',
  win:       'bg-win/14 text-win-fg ring-1 ring-inset ring-win/25',
  loss:      'bg-loss/14 text-loss-fg ring-1 ring-inset ring-loss/25',
  draw:      'bg-draw/14 text-draw-fg ring-1 ring-inset ring-draw/25',
  live:      'bg-live/14 text-live-fg ring-1 ring-inset ring-live/30',
  dispute:   'bg-dispute/14 text-dispute-fg ring-1 ring-inset ring-dispute/30',
  info:      'bg-info/14 text-info-fg ring-1 ring-inset ring-info/25',
  success:   'bg-success/14 text-success-fg ring-1 ring-inset ring-success/25',
  highlight: 'bg-highlight/14 text-highlight-fg ring-1 ring-inset ring-highlight/25',
  admin:     'bg-admin/14 text-admin-fg ring-1 ring-inset ring-admin/25',
} as const
export type Tone = keyof typeof tone

// Variantes sólidas (poucas, para ênfase máxima)
export const solid = {
  brand: 'bg-brand text-brand-ink',
  live:  'bg-live-solid text-white',
  win:   'bg-win text-win-ink',
  danger:'bg-danger text-white',
} as const

// "Pendente" de contorno (aguardando o outro time)
export const outline = {
  pending: 'bg-transparent text-pending-fg ring-1 ring-inset ring-pending/50',
} as const
```

**Etiquetas de calendário e de evento.** Usam os mesmos tons, para que a cor tenha um único significado no app:

| Etiqueta | Tom | Ícone (lucide) | Exemplo |
|---|---|---|---|
| Partida (sua) | `info` | `Swords` | "Partida · MD3" |
| Check-in | `pending` | `TimerReset` | "Check-in 19:30" |
| Inscrições | `success` | `ClipboardPen` | "Inscrições até 12/12" |
| Início de campeonato | `neutral` | `Flag` | "Início" |
| Final / Playoffs | `highlight` | `Trophy` | "Final" |
| Ao vivo | `live`, com ponto pulsante | — | "Ao vivo" |
| Disputa | `dispute` | `Gavel` | "Disputa" |
| W.O. | `neutral` | `UserX` | "W.O." |
| Prazo de admin | `admin` | `ShieldCheck` | "Gerar playoffs" |
| Arquivada | `neutral`, texto `fg-subtle` | `Archive` | "Arquivada" |

**Formatos de estágio** usam chip neutro com ícone, nunca cor, para não brigar com os status: Eliminação simples
(`Network`), Dupla eliminação (`GitMerge`), Grupos (`LayoutGrid`), Suíço (`Shuffle`), GSL (`Grid2x2`).

### 2.7 Receitas de fundo e atmosfera

| Receita | Implementação | Onde |
|---|---|---|
| Glow ambiente | utilitário `bg-ambient`: `radial-gradient(60% 50% at 50% -10%, rgb(255 140 26/.14), transparent 70%)` + `radial-gradient(40% 35% at 0% 0%, rgb(255 107 26/.08), transparent 70%)` | Topo da Início, heróis de campeonato, time e login |
| Grain | `.app-grain::before`, fixo, com SVG `feTurbulence` (baseFrequency .8, 3 oitavas) a 3,5% de opacidade e `mix-blend-mode: overlay`. **Não animar.** | `body` (opcional: desligue se o Android de entrada engasgar) |
| Fade de imagem | `bg-linear-to-b from-transparent from-55% via-bg/60 via-80% to-bg` | Sobre arte de mapa ou banner |
| Banner gerado | utilitário `banner-generated` (§2.15) com `--c1`/`--c2` vindos de `tournament.bannerColors` via `style`. As cores **nunca** entram puras: cada uma é misturada com o fundo (`color-mix(in oklab, c 45%, #0A0B0F)`), o que impede que um par berrante (verde-limão + rosa) quebre a paleta. Por cima: hachura diagonal `white/3%` a 45°, a mira do logo (§2.16) gigante a 6% no canto direito e o fade para `surface-2` nos últimos 40% | Card e herói de campeonato sem `bannerUrl` |
| Logo de time gerado | §5.5 | Times sem `logoUrl` |

### 2.8 Tipografia

**Famílias** (self-hosted via Fontsource, precacheadas pelo service worker):

| Papel | Família | Pacote (versão conferida no npm em 08/12/2026) | Import em `main.tsx` |
|---|---|---|---|
| Display: títulos, abas, CTA, placares, contagem | **Saira Variable**, eixos `wght` 100–900 e `wdth` 50–125% | `@fontsource-variable/saira@5.3.1` | `import '@fontsource-variable/saira/wdth.css'` |
| UI e texto | **Geist Variable**, `wght` 100–900 | `@fontsource-variable/geist@5.3.1` | `import '@fontsource-variable/geist'` |
| Códigos (sala, senha, IDs) | **Geist Mono Variable** | `@fontsource-variable/geist-mono@5.3.1` | `import '@fontsource-variable/geist-mono'` |

Os três pacotes cobrem latin-ext, então ç, ã, é e º renderizam corretamente.

**Utilitários tipográficos do projeto** (definidos na §2.15):

- `font-heading` aplica Saira, `font-stretch: 87.5%` (semi-condensada) e `uppercase`.
- `font-score` aplica Saira, `font-stretch: 75%` (condensada), peso 700, `tabular-nums` e `line-height: 1`.

**Escala:**

| Papel | Tamanho / altura de linha | Peso | Classe | Uso |
|---|---|---|---|---|
| Display | `clamp(36px → 68px)` / 1 | 800 | `text-display font-heading` | Login, campeão no Hall da Fama, heróis |
| H1 | `clamp(28px → 48px)` / 1.05 | 800 | `text-h1 font-heading` | Título de página (md+), nome do time ou do campeonato no herói |
| H2 | `clamp(22px → 32px)` / 1.1 | 700 | `text-h2 font-heading` | Títulos de seção |
| H3 | 18 / 24 | 600 | `text-h3` (Geist) | Título de card ou de bloco |
| Texto | 15 / 24 | 400 | `text-body` | Descrições, regras, bio (máx. `max-w-prose`) |
| Dados (padrão do `body`) | 14 / 20 | 400–600 | `text-sm` | Listas, tabelas, formulários no desktop |
| Pequeno | 13 / 18 | 400–500 | `text-[13px] leading-[18px]` | Metadados de card, linhas da chave |
| Legenda | 12 / 16 | 500 | `text-xs` | Datas, auxiliares |
| Overline | 11 / 16, tracking .12em | 600 | `text-overline uppercase` | Rótulos de seção, "AGORA", cabeçalhos de tabela |
| Micro | 10 / 14 | 700 | `text-3xs` | **Só** em peças em negrito e caixa alta: badge, StatusPill, chip "MD3", seed |
| Rótulo da bottom nav | 11 / 11 | 500 (600 quando ativo) | `text-2xs leading-none` | Itens da barra |
| Aba | 14 / 20, tracking .04em | 600 | `font-heading text-sm tracking-[0.04em]` | Abas de página |
| Botão | 14 / 20 | 600 | `text-sm font-semibold` | Botões comuns |
| CTA largo | 16 / 24, tracking .04em | 700 | `font-heading text-base font-bold tracking-[0.04em]` | CTA âmbar |
| Placar de linha | 15 | 700 | `font-score text-score-sm` | Listas e linhas da chave |
| Placar de card | 24 | 700 | `font-score text-score-md` | Card de partida, stepper do reporte |
| Placar do herói | `clamp(40px → 56px)` | 700 | `font-score text-score-lg` | Sala da partida |
| Contagem | `clamp(40px → 56px)` | 700 | `font-score text-score-lg` | Countdown em bloco |
| KPI | `clamp(28px → 36px)` | 700 | `font-score text-stat` | StatCard |

**Regras de números:**

- Placar, Elo, pontos, posição, tempo e contagem usam **sempre** `tabular-nums`. As tabelas já recebem isso no CSS base.
- Placares ficam numa célula de **largura fixa** (`min-w-[2ch] text-center`), para alinhar mesmo que a Saira não
  tenha `tnum` em algum peso. Para conferir no DevTools, renderize "1111" e "8888" lado a lado.
- Separador de milhar em pt-BR ("1.540"). O placar usa traço meia-risca: "2–1".
- Input de formulário tem **16px no mobile** (`text-base`) para o iOS não dar zoom.

**Tamanho mínimo de leitura.** Texto informativo (datas, horários, legendas, metadados, rótulos de contagem, dia da
semana) tem **no mínimo 11px** (`text-2xs`), e texto corrido no mínimo 13px. Os 10px (`text-3xs`) ficam restritos às
peças em negrito e caixa alta da linha "Micro". Em `fg-subtle`, prefira 12px (`text-xs`) sempre que couber.

### 2.9 Raios

Use a escala padrão do Tailwind v4. Não há token de raio próprio, só uma convenção de uso:

| Classe | px | Uso |
|---|---|---|
| `rounded-sm` | 4 | Tile do Swiss, pílula de colocação, chip "MD3" |
| `rounded-md` | 6 | Etiquetas (tags), `kbd`, caixa de placar pequena |
| `rounded-lg` | 8 | Caixa de placar, segmento ativo, tooltip, botão `sm` |
| `rounded-xl` | 12 | Botões, inputs, itens de navegação, linhas de lista, wrapper do card da chave |
| `rounded-2xl` | 16 | Cards, cards do calendário, CTA largo, toast, modal no desktop, drawer (cantos direitos) |
| `rounded-3xl` | 24 | Cantos de cima do bottom sheet, card herói, banner no desktop |
| `rounded-full` | — | Pílulas de status, avatar de jogador, FAB, badges, chips de filtro |
| `rounded-[22%]` | — | Logo de time (squircle) |

### 2.10 Sombras e glows

| Token | Valor | Uso |
|---|---|---|
| `shadow-card` | `inset 0 1px 0 rgb(255 255 255/.04), 0 0 0 1px rgb(255 255 255/.06)` | Todo card. Faz a borda e o realce do topo. |
| `shadow-card-hover` | `inset 0 1px 0 rgb(255 255 255/.06), 0 0 0 1px rgb(255 255 255/.10), 0 12px 40px -16px rgb(255 140 26/.35)` | Hover de card interativo, só com ponteiro fino |
| `shadow-raised` | `0 0 0 1px rgb(255 255 255/.08), 0 16px 48px -12px rgb(0 0 0/.7)` | Popover, menu, toast, sheet |
| `shadow-glow` | `0 8px 32px -8px rgb(255 122 26/.40)` | Card em destaque (sempre com `frame-brand` ou `frame-gold`, que já desenham a borda) |
| `shadow-cta` | `inset 0 1px 0 rgb(255 255 255/.35), 0 10px 30px -10px rgb(255 140 26/.60)` | Botão primário âmbar |
| `shadow-fab` | `0 8px 24px -4px rgb(255 140 26/.55)` | Botão central e FAB do rail |
| `shadow-live` | `0 8px 28px -10px rgb(244 63 94/.45)` | Card de partida ao vivo (sempre com `frame-live`) |

`shadow-glow` e `shadow-live` **não** têm anel de 1px: a borda vem da moldura (`frame-*`, §2.15). Com anel e
moldura juntos, o card ganhava borda dupla.

**Orçamento de glow.** O glow da navegação (botão central, FAB do rail ou CTA da sidebar) é fixo e não conta. Fora
dele, **no máximo dois** elementos com glow no viewport, escolhidos entre: CTA primário, card em destaque (sua
pendência ou próxima partida), partida ao vivo, campeão e o caminho do seu time na chave
(`drop-shadow(0 0 6px rgb(255 178 26/.5))`).

### 2.11 Espaçamento e dimensões de layout

A base é 4px (o `--spacing` padrão do Tailwind). O ritmo usado é **4 · 8 · 12 · 16 · 20 · 24 · 32 · 48**.

| Variável (`:root`) | Valor | Uso com Tailwind |
|---|---|---|
| `--header-h` | 56px (< md) · 64px (≥ md) | Altura **da linha** do header: `h-(--header-h)` |
| `--header-total` | `calc(var(--header-h) + env(safe-area-inset-top))` | Altura **real** do header (com a status bar do iOS em `black-translucent`). **Todo** `top` de elemento sticky usa este valor, nunca `--header-h` |
| `--nav-h` | 64px | Altura da bottom nav, sem a safe area |
| `--nav-offset` | `calc(var(--nav-h) + env(safe-area-inset-bottom))` abaixo de md · `env(safe-area-inset-bottom)` no md+ e no `short:` | Quanto a borda de baixo da tela está ocupada pela navegação. Base de `pb-nav-safe`, `bottom-above-nav` e do `scroll-padding-bottom` |
| `--cta-h` | 56px | Altura do CTA fixo (`xl`), usada para empurrar toasts e o fim do conteúdo |
| `--rail-w` | 80px | Rail do tablet: `md:pl-(--rail-w)` |
| `--sidebar-w` / `--sidebar-w-collapsed` | 256px / 72px | Sidebar do desktop |
| `--aside-w` | 320px | Painel direito (≥ 2xl) |
| `--gutter` | 16px · 24px (≥ sm) · 32px (≥ xl) | `px-gutter` (já soma as safe areas laterais); `bleed-x` + `scroll-px-gutter` para trilhos e barras que sangram até a borda |
| `--sticky-top` | `var(--header-total)` | Páginas com abas sticky somam a altura das abas (44px): `calc(var(--header-total) + 2.75rem)` |

> **Por que `--header-total`.** Com `black-translucent`, o header do iPhone instalado mede 56 + 47px (ilha
> dinâmica). Um sticky em `top-(--header-h)` grudaria 47px **atrás** do header. Use `top-(--header-total)` ou
> `top-(--sticky-top)` em abas, `thead`, cabeçalhos de data, de ano e na coluna sticky do admin.

| Medida | Valor |
|---|---|
| Largura máxima do conteúdo | 1440px (`max-w-[1440px]`) · 1600px a partir de 3xl (`3xl:max-w-[1600px]`) · chaves e tabelas largas podem usar `max-w-none` |
| Espaço entre seções | `space-y-6` (24px) no mobile · `lg:space-y-8` (32px) |
| Padding de card | `p-4` (16px) · `lg:p-5` (20px) |
| Gap de grid | `gap-3` (12px) no mobile · `md:gap-4` · `xl:gap-5` |
| Largura de leitura e de formulário | Texto corrido `max-w-prose` (65ch) · formulário simples `max-w-2xl` (672px) · wizard e inscrição `max-w-3xl` · sheets pela `--sheet-max`. **Nunca** estique um formulário até 1440px |
| Alvo de toque mínimo | 44×44px (`size-11`). Itens de navegação têm 48px ou mais. |
| Espaço entre alvos vizinhos | ≥ 8px |

> ⚠️ **Não** crie `--spacing-nav` dentro do `@theme` junto com uma `@utility pb-nav`. O Tailwind gera um `pb-nav`
> automático a partir do namespace de spacing e ele sobrescreve o seu (bug reproduzido na pesquisa de PWA). As
> dimensões de layout ficam em `:root`, fora do `@theme`.

### 2.12 Z-index

Os diálogos (`<dialog>` com `showModal()`) vão para o **top layer** e não precisam de z-index. Para o resto:

| Variável | Valor | Camada |
|---|---|---|
| `--z-raised` | 10 | Card em hover, coluna sticky de tabela |
| `--z-sticky` | 20 | Abas sticky, `thead` sticky, cabeçalhos de ano e de semana |
| `--z-header` | 30 | Header/topbar |
| `--z-nav` | 40 | Bottom nav, rail, sidebar, CTA fixo acima da barra |
| `--z-toast` | 60 | Região de toasts, aviso de offline, toast de atualização |
| `--z-tooltip` | 70 | Tooltips |
| `--z-progress` | 80 | Barra de progresso de navegação (2px) |

Uso: `z-(--z-nav)`. **Regra:** dentro de um diálogo, erros são exibidos inline e não como toast, porque o top layer
ficaria por cima da região de toasts.

### 2.13 Movimento

| Token | Valor | Uso |
|---|---|---|
| Instantâneo | 100ms | Press (`scale`) |
| Rápido | 150–160ms | Saída de toast, cor de hover |
| Base | 200ms | Hover de card, indicador da bottom nav, header ao rolar, largura da sidebar |
| Moderado | 280–320ms | Drawer, sheet, entrada de lista, indicador de aba |
| Lento | 400ms | Placar confirmado e conector da chave sendo desenhado (máximo em UI) |
| `ease-out-expo` | `cubic-bezier(.16,1,.3,1)` | Entradas (fade-up, toasts, badges) |
| `ease-drawer` | `cubic-bezier(.32,.72,0,1)` | Drawer e bottom sheet |
| `ease-standard` | `cubic-bezier(.2,0,0,1)` | Transições de estado e de rota |
| `ease-accel` | `cubic-bezier(.3,0,.8,.15)` | Saídas |

Animações nomeadas (keyframes na §2.15): `animate-live-ping` (1,6s), `animate-shimmer` (1,2s), `animate-fade-up`
(320ms), `animate-badge-pop` (240ms), `animate-spin-slow` (2,5s), `animate-border-spin` (4s) e
`animate-urgent` (1s). Todas são neutralizadas por `prefers-reduced-motion` (§6).

### 2.14 Tipografia × superfície: combinações aprovadas

| Texto \ Fundo | `bg` | `surface-1` | `surface-2` | `surface-3` | `surface-4` |
|---|---|---|---|---|---|
| `fg` | 17,9 | 17,2 | 16,3 | 15,0 | 13,2 |
| `fg-muted` | 9,7 | 9,3 | 8,8 | 8,1 | 7,2 |
| `fg-subtle` | 6,4 | 6,1 | 5,8 | 5,4 | 4,7 |
| `brand` | 10,9 | 10,5 | 9,9 | 9,1 | 8,1 |
| `win-fg` | 11,3 | 10,8 | 10,3 | 9,5 | 8,3 |
| `loss-fg` | 7,1 | 6,8 | 6,5 | 6,0 | 5,3 |
| `live-fg` | 7,3 | 7,0 | 6,7 | 6,1 | 5,4 |
| `fg-faint` | 3,0 | 2,9 | 2,7 | 2,5 | 2,2 (só desabilitado) |

### 2.15 Arquivo `src/styles/index.css` (completo)

```css
/* src/styles/index.css — CS2 Arena · Tailwind CSS v4.3 · "Dark esports" */
@import "tailwindcss";

/* ───────── Variantes do projeto ─────────
   (pointer-fine / pointer-coarse, motion-reduce, open, starting, backdrop e aria-* já são nativas do v4) */
@custom-variant standalone (@media (display-mode: standalone));
@custom-variant short (@media (orientation: landscape) and (max-height: 31.25rem) and (width < 80rem));

/* Ângulo animável (borda conic de partida ao vivo / final) */
@property --angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}

/* `static`: emite todas as variáveis, porque o CSS abaixo as usa via var() */
@theme static {
  /* Paleta exclusiva do projeto: remove zinc/amber/… do Tailwind */
  --color-*: initial;
  --color-white: #ffffff;
  --color-black: #000000;

  /* Breakpoints extras (sm 40rem, md 48rem, lg 64rem, xl 80rem e 2xl 96rem continuam) */
  --breakpoint-xs: 22.5rem;  /* 360px */
  --breakpoint-3xl: 120rem;  /* 1920px */

  /* Fontes (carregadas em main.tsx) */
  --font-sans: "Geist Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-display: "Saira Variable", "Geist Variable", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  /* Superfícies */
  --color-bg: #0A0B0F;
  --color-surface-1: #0F1117;
  --color-surface-2: #14171F;
  --color-surface-3: #1B1F29;
  --color-surface-4: #242936;
  --color-line: rgb(255 255 255 / 0.07);
  --color-line-strong: rgb(255 255 255 / 0.12);
  --color-control: #646A7A;
  --color-scrim: rgb(0 0 0 / 0.6);

  /* Texto */
  --color-fg: #F4F4F5;
  --color-fg-muted: #B3B6BF;
  --color-fg-subtle: #8E93A0;
  --color-fg-faint: #585D6A;

  /* Marca */
  --color-brand: #FFB21A;
  --color-brand-hover: #FFC247;
  --color-brand-press: #E89B00;
  --color-brand-soft: #FFCB5C;
  --color-brand-ink: #1A1206;
  --color-flame: #FF6B1A;

  /* Status: base (preenchimento/anel/ponto) e -fg (texto) */
  --color-win: #22C55E;       --color-win-fg: #4ADE80;      --color-win-ink: #052E16;
  --color-loss: #EF4444;      --color-loss-fg: #F87171;
  --color-draw: #94A3B8;      --color-draw-fg: #CBD5E1;
  --color-live: #F43F5E;      --color-live-fg: #FB7185;     --color-live-solid: #E11D48;
  --color-pending: #FFB21A;   --color-pending-fg: #FFCB5C;
  --color-dispute: #F97316;   --color-dispute-fg: #FB923C;
  --color-info: #38BDF8;      --color-info-fg: #7DD3FC;
  --color-success: #34D399;   --color-success-fg: #6EE7B7;
  --color-neutral: #94A3B8;   --color-neutral-fg: #CBD5E1;
  --color-highlight: #A78BFA; --color-highlight-fg: #C4B5FD;
  --color-admin: #E879F9;     --color-admin-fg: #F0ABFC;
  --color-danger: #DC2626;    --color-danger-hover: #B91C1C;

  /* Jogo: lados CT/T (prefixo side- porque `--color-t` colidiria com o utilitário `border-t`) */
  --color-side-ct: #7FA2E8;
  --color-side-t: #DE9B35;

  /* Pódio */
  --color-gold: #DEA905;   --color-gold-ink: #503D00;
  --color-silver: #C0C0C0; --color-silver-ink: #404040;
  --color-bronze: #CD7F32; --color-bronze-ink: #3D1E02;

  /* Faixas de Elo */
  --color-tier-1: #71717A;
  --color-tier-2: #22C55E;
  --color-tier-3: #FACC15;
  --color-tier-4: #FB923C;
  --color-tier-5: #F43F5E;

  /* Tipografia extra (text-xs…text-5xl padrão continuam) */
  --text-3xs: 0.625rem;   --text-3xs--line-height: 0.875rem;
  --text-2xs: 0.6875rem;  --text-2xs--line-height: 1rem;
  --text-body: 0.9375rem; --text-body--line-height: 1.5rem;
  --text-overline: 0.6875rem;
  --text-overline--line-height: 1rem;
  --text-overline--letter-spacing: 0.12em;
  --text-overline--font-weight: 600;
  --text-h3: 1.125rem; --text-h3--line-height: 1.5rem; --text-h3--font-weight: 600;
  --text-h2: clamp(1.375rem, 1.1rem + 1.2vw, 2rem);
  --text-h2--line-height: 1.1;
  --text-h2--letter-spacing: -0.01em;
  --text-h2--font-weight: 700;
  --text-h1: clamp(1.75rem, 1.3rem + 2vw, 3rem);
  --text-h1--line-height: 1.05;
  --text-h1--letter-spacing: -0.015em;
  --text-h1--font-weight: 800;
  --text-display: clamp(2.25rem, 1.5rem + 3.5vw, 4.25rem);
  --text-display--line-height: 1;
  --text-display--letter-spacing: -0.02em;
  --text-display--font-weight: 800;
  --text-score-sm: 0.9375rem; --text-score-sm--line-height: 1;
  --text-score-md: 1.5rem;    --text-score-md--line-height: 1;
  --text-score-lg: clamp(2.5rem, 2rem + 2.5vw, 3.5rem); --text-score-lg--line-height: 1;
  --text-stat: clamp(1.75rem, 1.5rem + 1vw, 2.25rem);   --text-stat--line-height: 1;

  /* Sombras e glows */
  --shadow-card: inset 0 1px 0 rgb(255 255 255 / 0.04), 0 0 0 1px rgb(255 255 255 / 0.06);
  --shadow-card-hover: inset 0 1px 0 rgb(255 255 255 / 0.06), 0 0 0 1px rgb(255 255 255 / 0.10), 0 12px 40px -16px rgb(255 140 26 / 0.35);
  --shadow-raised: 0 0 0 1px rgb(255 255 255 / 0.08), 0 16px 48px -12px rgb(0 0 0 / 0.7);
  --shadow-glow: 0 8px 32px -8px rgb(255 122 26 / 0.40);   /* sem anel: a borda vem do frame-* */
  --shadow-cta: inset 0 1px 0 rgb(255 255 255 / 0.35), 0 10px 30px -10px rgb(255 140 26 / 0.60);
  --shadow-fab: 0 8px 24px -4px rgb(255 140 26 / 0.55);
  --shadow-live: 0 8px 28px -10px rgb(244 63 94 / 0.45);   /* sem anel: a borda vem do frame-live */

  /* Easings */
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-accel: cubic-bezier(0.3, 0, 0.8, 0.15);

  /* Animações */
  --animate-live-ping: live-ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
  --animate-shimmer: shimmer 1.2s linear infinite;
  --animate-fade-up: fade-up 320ms cubic-bezier(0.16, 1, 0.3, 1) both;
  --animate-badge-pop: badge-pop 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
  --animate-spin-slow: spin-slow 2.5s linear infinite;
  --animate-border-spin: border-spin 4s linear infinite;
  --animate-urgent: urgent 1s ease-in-out infinite;

  @keyframes live-ping {
    0% { transform: scale(1); opacity: 0.6; }
    80%, 100% { transform: scale(2.2); opacity: 0; }
  }
  @keyframes shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
  }
  @keyframes fade-up {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: none; }
  }
  @keyframes badge-pop {
    0% { transform: scale(0.6); opacity: 0; }
    60% { transform: scale(1.15); opacity: 1; }
    100% { transform: scale(1); }
  }
  @keyframes spin-slow { to { transform: rotate(360deg); } }
  @keyframes border-spin { to { --angle: 360deg; } }
  @keyframes urgent { 50% { opacity: 0.55; } }
}

/* ───────── Layout, camadas e gradientes (fora do @theme de propósito) ───────── */
:root {
  color-scheme: dark;
  --header-h: 3.5rem;
  --header-total: calc(var(--header-h) + env(safe-area-inset-top, 0px));
  --nav-h: 4rem;
  --nav-offset: calc(var(--nav-h) + env(safe-area-inset-bottom, 0px));
  --cta-h: 3.5rem;
  --rail-w: 5rem;
  --sidebar-w: 16rem;
  --sidebar-w-collapsed: 4.5rem;
  --aside-w: 20rem;
  --gutter: 1rem;
  --sticky-top: var(--header-total);

  --z-raised: 10;
  --z-sticky: 20;
  --z-header: 30;
  --z-nav: 40;
  --z-toast: 60;
  --z-tooltip: 70;
  --z-progress: 80;

  --gradient-brand: linear-gradient(135deg, #FFC247 0%, #FF9A1F 55%, #FF6B1A 100%);
  --gradient-gold: linear-gradient(180deg, #FFDF9D, #B77B45);
  --gradient-silver: linear-gradient(180deg, #E8EAEE, #8B93A1);
  --gradient-bronze: linear-gradient(180deg, #F2B48A, #8A4B2A);
}
@media (width >= 40rem) { :root { --gutter: 1.5rem; } }
@media (width >= 48rem) { :root { --header-h: 4rem; } }
@media (width >= 80rem) { :root { --gutter: 2rem; } }
/* Sem bottom nav (rail/sidebar ou celular deitado): só a safe area ocupa a borda de baixo */
@media (width >= 48rem), (orientation: landscape) and (max-height: 31.25rem) {
  :root { --nav-offset: env(safe-area-inset-bottom, 0px); }
}
/* Alto contraste pedido pelo sistema (§7.8) */
@media (prefers-contrast: more) {
  :root {
    --color-line: rgb(255 255 255 / 0.2);
    --color-line-strong: rgb(255 255 255 / 0.28);
    --color-fg-subtle: #B3B6BF;
  }
}

/* ───────── Utilitários do projeto ───────── */
@utility font-heading {
  font-family: var(--font-display);
  font-stretch: 87.5%;
  text-transform: uppercase;
}
@utility font-score {
  font-family: var(--font-display);
  font-stretch: 75%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
@utility pt-safe { padding-top: env(safe-area-inset-top, 0px); }
@utility pb-safe { padding-bottom: env(safe-area-inset-bottom, 0px); }
@utility pl-safe { padding-left: env(safe-area-inset-left, 0px); }
@utility pr-safe { padding-right: env(safe-area-inset-right, 0px); }
@utility px-gutter {
  padding-left: max(var(--gutter), env(safe-area-inset-left, 0px));
  padding-right: max(var(--gutter), env(safe-area-inset-right, 0px));
}
/* Sangria até a borda da tela anulando o px-gutter do pai (trilhos, barras sticky full-bleed).
   Espelha o max() do px-gutter: no iPhone em paisagem a safe area lateral é maior que o gutter. */
@utility bleed-x {
  margin-left: calc(-1 * max(var(--gutter), env(safe-area-inset-left, 0px)));
  margin-right: calc(-1 * max(var(--gutter), env(safe-area-inset-right, 0px)));
}
/* Par do bleed-x em trilhos com snap: o primeiro item encaixa alinhado ao conteúdo, não à borda */
@utility scroll-px-gutter {
  scroll-padding-left: max(var(--gutter), env(safe-area-inset-left, 0px));
  scroll-padding-right: max(var(--gutter), env(safe-area-inset-right, 0px));
}
@utility pb-nav-safe { padding-bottom: calc(var(--nav-offset) + 1.5rem); }
/* página com CTA fixo: reserva também a altura do CTA */
@utility pb-cta-safe { padding-bottom: calc(var(--nav-offset) + var(--cta-h) + 2.25rem); }
@utility bottom-above-nav { bottom: calc(var(--nav-offset) + 0.75rem); }
@utility bg-brand-gradient { background-image: var(--gradient-brand); }
/* Banner gerado (§2.7): --c1/--c2 vêm de tournament.bannerColors via style */
@utility banner-generated {
  background-color: var(--color-surface-1);
  background-image:
    linear-gradient(to bottom, transparent 60%, var(--color-surface-2)),
    repeating-linear-gradient(45deg, rgb(255 255 255 / 0.03) 0 1px, transparent 1px 10px),
    radial-gradient(70% 120% at 0% 0%, color-mix(in oklab, var(--c1, #FF9A1F) 45%, #0A0B0F), transparent 70%),
    radial-gradient(60% 120% at 100% 100%, color-mix(in oklab, var(--c2, #FF6B1A) 45%, #0A0B0F), transparent 70%);
}
/* Acento de seção (§2.16): barra âmbar inclinada antes do título */
@utility accent-bar {
  &::before {
    content: "";
    display: inline-block;
    width: 0.25rem;
    height: 0.875em;
    margin-inline-end: 0.5rem;
    vertical-align: -0.05em;
    border-radius: 1px;
    background: var(--gradient-brand);
    transform: skewX(-14deg);
  }
}
@utility bg-ambient {
  background-image:
    radial-gradient(60% 50% at 50% -10%, rgb(255 140 26 / 0.14), transparent 70%),
    radial-gradient(40% 35% at 0% 0%, rgb(255 107 26 / 0.08), transparent 70%);
}
@utility glass {
  background-color: rgb(15 17 23 / 0.8);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  backdrop-filter: blur(16px) saturate(140%);
}

/* ───────── Base ───────── */
@layer base {
  html {
    background-color: var(--color-bg); /* o Safari 26 tinge as barras a partir daqui (ignora theme-color) */
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  body {
    min-height: 100dvh;
    background-color: var(--color-bg);
    color: var(--color-fg);
    font-family: var(--font-sans);
    font-size: 0.875rem;
    line-height: 1.25rem;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  :focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
  ::selection { background-color: rgb(255 178 26 / 0.3); color: var(--color-fg); }
  table { font-variant-numeric: tabular-nums; }
  button, a, [role="button"], summary, label { touch-action: manipulation; }
  html {
    /* foco e âncoras nunca ficam sob as barras fixas (WCAG 2.4.11) */
    scroll-padding-top: calc(var(--header-total) + 1rem);
    scroll-padding-bottom: calc(var(--nav-offset) + 1rem);
  }
  @media (pointer: coarse) {
    input, textarea, select { font-size: 16px; } /* evita o zoom do iOS no foco */
  }
  @media (pointer: fine) {
    * { scrollbar-width: thin; scrollbar-color: #2A2F3B transparent; }
    /* reserva a calha da barra de rolagem: abrir um dialog (overflow: hidden) não desloca o layout */
    html { scrollbar-gutter: stable; }
  }
}

/* ───────── Componentes com pseudo-elementos ───────── */
@layer components {
  /* Fallback do vidro */
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .glass { background-color: rgb(15 17 23 / 0.97); }
  }

  /* Grain global (opcional) */
  .app-grain::before {
    content: "";
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    opacity: 0.035;
    mix-blend-mode: overlay;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  }

  /* Spotlight de borda: o grid pai (.spotlight-group) atualiza --mx/--my */
  .spotlight { position: relative; isolation: isolate; }
  .spotlight::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 1px;
    border-radius: inherit;
    pointer-events: none;
    background: radial-gradient(260px circle at var(--mx, -999px) var(--my, -999px), rgb(255 178 26 / 0.55), transparent 60%);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    opacity: 0;
    transition: opacity 250ms ease-out;
  }
  @media (hover: hover) and (pointer: fine) {
    .spotlight-group:hover .spotlight::before { opacity: 1; }
  }

  /* Moldura em gradiente (card em destaque). Nome "frame-*" para não colidir com utilitários border-{cor}.
     ATENÇÃO À CASCATA: este bloco está em @layer components, e utilitários (@layer utilities) vencem.
     Um card com moldura NÃO pode levar bg-surface-2 nem bg-linear-to-b: o background-image do utilitário
     apagaria a moldura. Por isso cada frame-* já traz o preenchimento completo (sheen do topo + surface-2),
     e o Card usa `cardShape` + frame-* em vez de `cardShape` + `cardFill` (§5.2). */
  .frame-brand {
    border: 1px solid transparent;
    background:
      radial-gradient(80% 60% at 100% 0%, rgb(255 178 26 / 0.10), transparent 60%) padding-box,
      linear-gradient(to bottom, rgb(255 255 255 / 0.035), transparent 40%) padding-box,
      linear-gradient(var(--color-surface-2), var(--color-surface-2)) padding-box,
      linear-gradient(135deg, rgb(255 194 71 / 0.6), rgb(255 107 26 / 0.15) 45%, rgb(255 255 255 / 0.06)) border-box;
  }
  .frame-gold {
    border: 1px solid transparent;
    background:
      radial-gradient(80% 60% at 50% 0%, rgb(255 223 157 / 0.08), transparent 60%) padding-box,
      linear-gradient(var(--color-surface-2), var(--color-surface-2)) padding-box,
      var(--gradient-gold) border-box;
  }

  /* Borda girando (partida ao vivo / final) */
  .frame-live {
    border: 1px solid transparent;
    background:
      linear-gradient(to bottom, rgb(255 255 255 / 0.035), transparent 40%) padding-box,
      linear-gradient(var(--color-surface-2), var(--color-surface-2)) padding-box,
      conic-gradient(from var(--angle), rgb(255 255 255 / 0.06) 80%, var(--color-live) 86%, var(--color-flame) 90%, var(--color-live) 94%, rgb(255 255 255 / 0.06)) border-box;
    animation: var(--animate-border-spin);
  }

  /* Cantoneiras de HUD (§2.16): só em heróis. Usa ::after, livre nos heróis (o ::before é do spotlight) */
  .hud-corners { position: relative; }
  .hud-corners::after {
    content: "";
    position: absolute;
    inset: 0.75rem;
    pointer-events: none;
    border-radius: inherit;
    --c: rgb(255 255 255 / 0.18);
    background:
      linear-gradient(var(--c), var(--c)) top left / 14px 1px no-repeat,
      linear-gradient(var(--c), var(--c)) top left / 1px 14px no-repeat,
      linear-gradient(var(--c), var(--c)) top right / 14px 1px no-repeat,
      linear-gradient(var(--c), var(--c)) top right / 1px 14px no-repeat,
      linear-gradient(var(--c), var(--c)) bottom left / 14px 1px no-repeat,
      linear-gradient(var(--c), var(--c)) bottom left / 1px 14px no-repeat,
      linear-gradient(var(--c), var(--c)) bottom right / 14px 1px no-repeat,
      linear-gradient(var(--c), var(--c)) bottom right / 1px 14px no-repeat;
  }

  /* Padrão listrado de disputa */
  .stripes-dispute {
    background-image: repeating-linear-gradient(135deg, transparent 0 6px, rgb(249 115 22 / 0.07) 6px 12px);
  }

  /* Skeleton */
  .skeleton {
    border-radius: 0.5rem;
    background-color: rgb(255 255 255 / 0.06);
    background-image: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.05), transparent);
    background-size: 200% 100%;
    animation: var(--animate-shimmer);
  }

  /* Drawer lateral (<dialog class="drawer">) */
  dialog.drawer {
    position: fixed;
    inset: 0 auto 0 0;
    margin: 0;
    width: min(86vw, 20rem);
    max-width: none;
    height: 100dvh;
    max-height: none;
    padding: 0;
    border: 0;
    border-right: 1px solid var(--color-line);
    border-radius: 0 1rem 1rem 0;
    background: var(--color-surface-1);
    color: inherit;
    overscroll-behavior: contain;
    translate: -100% 0;
    /* saída: valores do estado fechado (200ms, acelerando) */
    transition: translate 200ms var(--ease-accel), overlay 200ms allow-discrete, display 200ms allow-discrete;
  }
  /* entrada: valores do estado aberto (280ms, desacelerando) */
  dialog.drawer[open] {
    translate: 0 0;
    transition: translate 280ms var(--ease-drawer), overlay 280ms allow-discrete, display 280ms allow-discrete;
  }
  @starting-style { dialog.drawer[open] { translate: -100% 0; } }

  /* Sheet responsivo (<dialog class="sheet">): de baixo no mobile, centralizado no md+ */
  dialog.sheet {
    position: fixed;
    inset: auto 0 0 0;
    margin: 0 auto;
    width: 100%;
    max-width: 40rem;
    max-height: calc(100dvh - 4rem);
    padding: 0;
    border: 0;
    border-radius: 1.5rem 1.5rem 0 0;
    background: var(--color-surface-3);
    color: inherit;
    box-shadow: var(--shadow-raised);
    overscroll-behavior: contain;
    translate: 0 100%;
    transition: translate 320ms var(--ease-drawer), overlay 320ms allow-discrete, display 320ms allow-discrete;
  }
  dialog.sheet[open] { translate: 0 0; }
  @starting-style { dialog.sheet[open] { translate: 0 100%; } }
  @media (width >= 48rem) {
    dialog.sheet {
      inset: 0;
      margin: auto;
      width: calc(100% - 3rem);
      max-width: var(--sheet-max, 30rem);
      max-height: min(85dvh, 48rem);
      border-radius: 1rem;
      translate: none;
      opacity: 0;
      scale: 0.96;
      transition: opacity 200ms var(--ease-standard), scale 200ms var(--ease-standard), overlay 200ms allow-discrete, display 200ms allow-discrete;
    }
    dialog.sheet[open] { opacity: 1; scale: 1; }
    @starting-style { dialog.sheet[open] { opacity: 0; scale: 0.96; } }
  }

  /* Backdrop comum */
  dialog.drawer::backdrop,
  dialog.sheet::backdrop {
    background-color: rgb(0 0 0 / 0);
    transition: background-color 280ms, overlay 280ms allow-discrete, display 280ms allow-discrete;
  }
  dialog.drawer[open]::backdrop,
  dialog.sheet[open]::backdrop {
    background-color: var(--color-scrim);
    -webkit-backdrop-filter: blur(2px);
    backdrop-filter: blur(2px);
  }
  @starting-style {
    dialog.drawer[open]::backdrop,
    dialog.sheet[open]::backdrop { background-color: rgb(0 0 0 / 0); }
  }
  html:has(dialog[open]) { overflow: hidden; } /* trava o scroll do fundo */

  /* Teclado virtual aberto: esconde a bottom nav e os CTAs fixos (só em touch) */
  @media (pointer: coarse) {
    body:has(:is(input:not([type="checkbox"], [type="radio"], [type="range"]), textarea, select):focus) :is(.bottom-nav, .sticky-cta) {
      transform: translateY(calc(100% + 6rem));
    }
  }

  /* Região de toasts: fica acima da nav e, se houver CTA fixo, acima dele (nunca cobre o CTA) */
  .toast-region { bottom: calc(var(--nav-offset) + 0.75rem); }
  body:has(.sticky-cta) .toast-region { bottom: calc(var(--nav-offset) + var(--cta-h) + 1.5rem); }
  @media (width >= 48rem) {
    .toast-region, body:has(.sticky-cta) .toast-region { bottom: 1.5rem; }
  }
}

/* ───────── Movimento reduzido ───────── */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
    scroll-behavior: auto !important;
  }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}
```

> No Firefox, a saída animada do `<dialog>` (`overlay`/`allow-discrete`) pode não acontecer: ele fecha sem
> animação, o que é aceitável. A entrada funciona em Chrome/Edge 117+, Safari 17.5+ e Firefox 129+.

### 2.16 Assinatura visual (motivos de marca)

Tokens sozinhos dão um "dark mode genérico". Quatro motivos, todos em CSS/SVG e usados com parcimônia, fazem a
interface ser reconhecível como CS2 Arena sem cair na estética "gamer RGB" (§9.2):

| Motivo | Implementação | Onde | Onde **não** |
|---|---|---|---|
| **Barra de acento** | `accent-bar` (§2.15): barra de 4px em `--gradient-brand`, inclinada a −14° (o ângulo das facas e da HUD do CS2), antes do texto | Título de seção (`SectionHeader`, §5.25) e título de página no desktop | Dentro de cards, em listas e em botões |
| **Cantoneiras de HUD** | `hud-corners` (§2.15): 4 cantos de 14px em `white/18`, a 12px da borda | Heróis: sala da partida, campeonato, time, login e Hall da Fama | Cards comuns e qualquer coisa que se repita na tela |
| **Mira (crosshair)** | o glifo do logo (§8.4) como SVG inline, `aria-hidden`, a 6% de opacidade, 160–240px, cortado pela borda | Banner gerado (§2.7), herói do campeonato sem imagem, splash, login e EmptyState de página inteira | Ao lado de texto pequeno (vira ruído) |
| **Números condensados** | `font-score` (Saira a 75%) com o separador em `fg-faint`: "13–9", "2 : 1" | Placar, Elo, posição, contagem, KPI | Texto corrido |

**Lockup da marca.** Símbolo de 32px + "CS2" em `font-heading font-bold text-fg` + "ARENA" em
`font-heading font-bold text-brand`, com 2px de espaço entre as palavras e `tracking-[0.02em]`. Na sidebar recolhida
e no header mobile, só o símbolo. Sobre âmbar (nunca recomendado), o lockup inteiro vira `brand-ink`.

**Gradiente dourado em ícones.** Ícones do lucide são traços, então `bg-clip-text` não funciona neles. O `AppShell`
monta uma vez `<svg width="0" height="0" aria-hidden><defs><linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1">`
com as paradas `#FFDF9D → #B77B45`, e o ícone usa `<Trophy color="url(#g-gold)" />`. O mesmo vale para `g-brand`
(`#FFC247 → #FF6B1A`).

---

## 3. Layout responsivo

### 3.1 Breakpoints

| Nome | `min-width` | Faixa | O que muda |
|---|---|---|---|
| (base) | 0 | 320–359px | Suporte gracioso: mesma UI de 360px, círculos do Swiss caem para 20px e nomes de time viram a tag |
| `xs` | 360px | 360–639px | **Base do design.** 1 coluna, gutter de 16px, bottom nav + drawer |
| `sm` | 640px | 640–767px | Gutter de 24px, colunas extras nas tabelas, grids de cards em 2 colunas |
| `md` | 768px | 768–1023px | **Rail de 80px** no lugar da bottom nav, header de 64px, tabelas de verdade, chave completa |
| `lg` | 1024px | 1024–1279px | Rail continua; grids em 3 colunas; sala da partida em 2 colunas |
| `xl` | 1280px | 1280–1535px | **Sidebar de 256px** (recolhível para 72px) + topbar; sala em 3 colunas; bento de 12 colunas; gutter de 32px |
| `2xl` | 1536px | 1536–1919px | Painel direito de 320px (Início e Minhas partidas); conteúdo com no máximo 1440px |
| `3xl` | 1920px | ≥ 1920px | Conteúdo com no máximo 1600px, cards da chave com 240px, grids até 4 colunas |
| `short:` | landscape, altura ≤ 500px e largura < 1280px | celular deitado | Bottom nav vira **rail compacto** (sem rótulos, itens de 48px, §3.3), o hambúrguer sai do header (está no rail), o header perde o subtítulo e o CTA fixo encosta na safe area (`--nav-offset` = só a safe area) |

### 3.2 Mobile (< 768px)

```
  ┌────────────────────────────────────┐ ← env(safe-area-inset-top)
  │ [≡] (av) Título                [o]³│ header 56px · sticky · transparente → vidro ao rolar
  │          subtítulo                 │
  ├────────────────────────────────────┤
  │ ABA 1  ABA 2  ABA 3  ABA 4 ›       │ abas sticky opcionais · 44px
  │                                    │
  │      conteúdo · px-gutter (16px)   │
  │                                    │
  │ [====== CTA contextual 56px ======]│ ← fixo em bottom-above-nav (quando houver)
  ├──────────────(  X  )───────────────┤ botão central de 56px, topo 20px acima da barra
  │ casa  troféu   Partida  medalha eu │ bottom nav 64px · vidro · 5 rótulos na mesma linha de base
  └────────────────────────────────────┘ ← env(safe-area-inset-bottom)
```

- **Header.** `sticky top-0 z-(--z-header) pt-safe`. A linha interna tem `h-14 px-3 flex items-center gap-2`
  (detalhes na §4.3).
- **Conteúdo.** `<main id="conteudo" class="px-gutter pt-4 pb-nav-safe">`. Esse padding inferior impede que o
  conteúdo fique atrás da barra.
- **Bottom nav.** Detalhes na §4.1. Fica sempre visível. Some apenas quando o teclado está aberto, em modal de tela
  cheia e no modo `short:`.
- **Drawer.** Abre pelo hambúrguer (§5.13). Não existe gesto de abrir pela borda esquerda, porque ele conflita com o
  "voltar" do iOS e do Android.
- **CTA contextual fixo.** Aparece em telas de ação (inscrever, check-in, informar e confirmar placar):
  `sticky-cta fixed inset-x-3 bottom-above-nav z-(--z-nav)`, botão `xl` em largura total, sobre uma faixa
  `before:absolute before:-inset-x-3 before:-bottom-3 before:-top-6 before:-z-10 before:bg-linear-to-t
  before:from-bg before:from-40% before:to-transparent` para o conteúdo que passa por trás não brigar com o botão. A
  partir de `md` ele volta para dentro do card (`md:static md:inset-auto md:before:hidden`). O `<main>` troca
  `pb-nav-safe` por `pb-cta-safe`, e a região de toasts sobe sozinha acima do CTA (regra `.toast-region`, §2.15).
- **Busca no mobile.** Não há busca global no header mobile (o espaço é do título). Campeonatos, Times e Free agents
  têm o próprio campo de busca no topo da página; a busca global aparece no header a partir de md (§3.3).

### 3.3 Tablet (768–1279px): rail lateral

**Decisão: rail de 80px**, não bottom nav. O Material 3 recomenda rail para a classe "medium". No tablet em paisagem
(1024×768) a bottom nav ocuparia altura que faz falta para chaves e tabelas. Os destinos são os mesmos da bottom
nav, então o modelo mental não muda.

```
  ┌──────┬──────────────────────────────────────────────┐
  │ [≡]  │ Campeonatos / Copa Arena  [buscar] [o]³ (av) │ header 64px (breadcrumb)
  │ [XX]³│──────────────────────────────────────────────│
  │Partida│                                             │
  │ ──── │                                              │
  │ casa │      conteúdo · grid de 2 a 3 colunas        │
  │Início│      px-gutter (24px)                        │
  │troféu│                                              │
  │Torneios                                             │
  │medalha                                              │
  │Ranking                                              │
  │      │                                              │
  │ (av) │                                              │
  └──────┴──────────────────────────────────────────────┘
   80px
```

- **Rail.** `hidden md:flex xl:hidden short:flex fixed inset-y-0 left-0 z-(--z-nav) w-(--rail-w) flex-col items-center
  gap-1 overflow-y-auto scrollbar-none border-r border-line bg-surface-1 pt-[calc(env(safe-area-inset-top)+0.75rem)]
  pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pl-safe`.
- **Ordem dos itens.**
  1. Hambúrguer: `size-12 rounded-xl`, abre o drawer completo.
  2. FAB **Partida**: `size-14 rounded-2xl bg-brand-gradient text-brand-ink shadow-fab`, com badge e o rótulo
     "Partida" (11px, `text-brand`) embaixo. Os estados (anel girando no check-in, ponto ao vivo) são os do §4.2.
  3. Divisor `h-px w-8 bg-line my-2`.
  4. Início, Torneios e Ranking.
  5. Um `flex-1` para empurrar o restante para baixo.
  6. Perfil: avatar de 32px com badge e o rótulo "Perfil". Ativo, o avatar ganha `ring-2 ring-brand ring-offset-2
     ring-offset-surface-1`.
- **Item do rail.** `flex min-h-16 w-full flex-col items-center justify-center gap-1`, com pílula `h-8 w-14
  rounded-full` atrás do ícone de 24px e rótulo `text-2xs`. O estado ativo é igual ao da bottom nav.
- **Rail compacto (`short:`).** Num celular deitado a altura útil é ~360px e o rail completo mede ~390px. No `short:`
  os rótulos viram `short:sr-only`, os itens `short:min-h-12`, o FAB `short:size-12` e o hambúrguer `short:size-11`
  (total ~330px). O `overflow-y-auto` é a rede de segurança.
- **Conteúdo.** `md:pl-(--rail-w)`, no `short:` também.
- **Header.** `h-16`. Fica sem hambúrguer, porque ele está no rail, e sem a bottom nav. Na esquerda vai o
  **breadcrumb** (o título da página é o `<h1>` do `PageHeader` no corpo, §5.25); na direita, o botão de busca
  (`size-11`, ícone, a partir de lg vira um campo de 240px), o sino e o avatar.

### 3.4 Desktop (≥ 1280px): sidebar fixa, topbar e grid

```
  ┌─────────────────┬──────────────────────────────────────────────────┬───────────────┐
  │ (logo) CS2 ARENA│ Campeonatos / Copa Arena #4   [Buscar…  Ctrl K] [o]³ (av) │ topbar 64px
  │ [ XX Minha partida  19:30 ]│────────────────────────────────────────────────────│
  │ PRINCIPAL       │                                                  │ (só 2xl+)     │
  │ > Início        │   PageHeader (h1 + ações) · bg-ambient           │ Próxima       │
  │   Campeonatos   │                                                  │ partida       │
  │   Minhas partidas ²                                                │ Pendências    │
  │   Ranking       │   conteúdo · max-w-[1440px] · grid de 12 col     │ Notificações  │
  │ COMUNIDADE      │                                                  │ Top 5         │
  │   Times …       │                                                  │               │
  │ ─────────────── │                                                  │               │
  │ (av) nick · TAG │                                                  │               │
  │ [<<] Recolher   │                                                  │   320px       │
  └─────────────────┴──────────────────────────────────────────────────┴───────────────┘
        256px (72px recolhida)
```

- **Sidebar.** `hidden xl:flex fixed inset-y-0 left-0 z-(--z-nav) w-(--sidebar-w) flex-col border-r border-line
  bg-surface-1 transition-[width] duration-200 ease-standard`. Quando recolhida (`data-sidebar="collapsed"` no
  shell), fica com `w-(--sidebar-w-collapsed)`. O estado é salvo em `localStorage('cs2a:sidebar')` e o atalho é
  **Ctrl/Cmd+B**. A anatomia está na §4.4.
- **Conteúdo.** `xl:pl-(--sidebar-w)`, com `transition-[padding] duration-200`. Recolhida, vira
  `xl:pl-(--sidebar-w-collapsed)`.
- **Topbar.** `sticky top-0 z-(--z-header) h-16 glass border-b border-line px-gutter flex items-center gap-4`, com:
  - breadcrumb: `text-sm text-fg-subtle`, último item em `text-fg font-medium`;
  - busca: botão em forma de pílula `h-10 w-72 rounded-xl bg-surface-2 ring-1 ring-line` com o texto "Buscar times,
    jogadores, campeonatos…" e o atalho `kbd` "Ctrl K";
  - sino;
  - avatar (`size-9`), que abre um menu com Perfil, Trocar conta (demo) e Sair.

  A paleta de busca é opcional (v1.1). No MVP, o botão pode levar a `/times?busca=`.
- **Container de página.** `mx-auto w-full max-w-[1440px] 3xl:max-w-[1600px] px-gutter py-4 md:py-6 xl:py-8`.
  Páginas de chave podem usar `max-w-none`.
- **Painel direito (2xl+).** É opt-in por página, não fica no shell. O layout da página usa
  `2xl:grid 2xl:grid-cols-[minmax(0,1fr)_var(--aside-w)] 2xl:gap-6`, e o `<aside>` recebe `sticky
  top-[calc(var(--header-total)+1.5rem)] max-h-[calc(100dvh-var(--header-total)-3rem)] overflow-y-auto`. Abaixo de
  2xl, os mesmos blocos aparecem na coluna principal. Usam o painel: **Início** (Notificações recentes e Top 5, B.2) e
  **Minhas partidas** (Pendências e Agenda da semana).
- **Telas muito largas (≥ 1920px).** O conteúdo para em 1600px e fica centralizado; as laterais vazias recebem só o
  `bg-ambient` do topo da página (nunca padrões repetidos). Cards **não** crescem além de 4 colunas, o pódio do
  ranking fica em `max-w-3xl mx-auto` e formulários respeitam as larguras do §2.11.

### 3.5 Esqueleto do `AppShell`

```tsx
<div data-sidebar={collapsed ? 'collapsed' : 'expanded'} className="group/shell min-h-dvh bg-bg text-fg">
  <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-(--z-progress) focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">
    Pular para o conteúdo
  </a>
  <NavProgress />                     {/* barra de 2px enquanto um chunk lazy carrega (§8) */}
  <Sidebar />                         {/* xl+ */}
  <Rail />                            {/* md–xl e short: */}
  <div className="md:pl-(--rail-w) short:pl-(--rail-w) xl:pl-(--sidebar-w) xl:group-data-[sidebar=collapsed]/shell:pl-(--sidebar-w-collapsed) transition-[padding] duration-200">
    <TopBar />                        {/* header mobile / topbar tablet e desktop, mesmo componente */}
    <OfflinePill />
    <main id="conteudo" tabIndex={-1} className="@container/main mx-auto w-full max-w-[1440px] 3xl:max-w-[1600px] px-gutter pt-4 pb-nav-safe md:py-6 xl:py-8 short:pb-6 outline-none">
      <Outlet />
    </main>
  </div>
  <BottomNav />                       {/* < md */}
  <AppDrawer />                       {/* <dialog class="drawer"> */}
  <Toaster />                         {/* região aria-live */}
  <ReloadPrompt />                    {/* toast de atualização do PWA */}
  <ScrollRestoration />
</div>
```

### 3.6 Safe areas, viewport e teclado

- **Meta viewport.** `width=device-width, initial-scale=1, viewport-fit=cover`. **Nunca** use `maximum-scale` nem
  `user-scalable=no`.
- **Paddings de safe area.**
  - header: `pt-safe`;
  - bottom nav: `pb-safe`;
  - laterais em paisagem: `px-gutter`, que já calcula `max(gutter, env(safe-area-inset-*))`;
  - rail: `pl-safe`.
- **Altura.** O shell usa `min-h-dvh`. Heróis e telas cheias usam `svh`, que é estável e não pula quando a barra
  do navegador some. `100vh` não é usado em lugar nenhum.
- **iOS.**
  - `html` e `body` usam fundo `#0A0B0F`. O Safari 26 tinge as barras a partir do `body` e de elementos fixos
    visíveis, ignorando o `theme-color`.
  - A status bar é `black-translucent`, então o conteúdo passa por baixo dela e o header precisa do `pt-safe`.
  - Teste em iPhone real, por causa do WebKit 301994 (`safe-area-inset-top` = 0 em PWA instalada no iOS 26.1).
  - Se o comportamento ficar inconsistente, use `apple-mobile-web-app-status-bar-style="black"`.
- **Teclado virtual.** Mantenha o `interactive-widget` padrão (`resizes-visual`). Com o teclado aberto, a bottom nav e
  o `.sticky-cta` saem de cena (regra CSS na §2.15). Formulários longos (informar placar, inscrição) ficam numa
  página ou num sheet, com o botão de enviar no fim do fluxo.
- **Rolagem horizontal.** A página **nunca** rola na horizontal. Só rolam carrosséis, abas, chaves e tabelas, sempre
  dentro de um container `overflow-x-auto overscroll-x-contain`.

### 3.7 Grids e container queries

| Padrão | Classes |
|---|---|
| Cards de campeonato, time e free agent | `grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4 gap-3 md:gap-4` |
| Stat cards / KPIs | `@container/main` no `<main>` + `grid grid-cols-2 gap-3 @3xl/main:grid-cols-4` |
| Início (bento, xl+) | `xl:grid xl:grid-cols-12 xl:gap-5`: próxima partida `col-span-8`, pendências `col-span-4`, agenda `col-span-8`, top 5 `col-span-4`, destaques `col-span-12` |
| Sala da partida | herói sempre em **largura total** em cima; embaixo `grid gap-4 lg:grid-cols-[minmax(0,1fr)_22.5rem] xl:grid-cols-[18rem_minmax(0,1fr)_18rem]`. No xl a coluna central (flexível) é a do estado e da linha do tempo, e os elencos ficam nas laterais de 288px. **Nunca** o contrário: o bloco que pede ação é o que ganha largura |
| Página do time ou campeonato | `lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6`, com o conteúdo das abas + uma coluna de "Detalhes". Na aba **Chaves** do campeonato, a coluna de Detalhes some e a chave usa a largura toda (`max-w-none`) |
| Grupos (round robin e GSL) | `grid grid-cols-1 lg:grid-cols-2 3xl:grid-cols-4 gap-4` |
| Formulários | `max-w-2xl` (simples) ou `max-w-3xl` (wizard, inscrição), alinhados à esquerda da coluna de conteúdo |

**Componentes usam container queries, não media queries de viewport.** Um mesmo `MatchCard` ou `RankingRow` aparece
na coluna principal, no painel direito e no drawer. O componente declara `@container` e se adapta com as variantes
de container.

> **Tamanhos de container do Tailwind v4** (não confundir com os breakpoints de viewport): `@3xs` 256 · `@2xs` 288 ·
> `@xs` 320 · `@sm` 384 · `@md` 448 · `@lg` 512 · `@xl` 576 · `@2xl` 672 · `@3xl` 768 · `@4xl` 896px. Num celular de
> 360px, um card com gutter de 16px tem container de **328px**: `@xs` é verdadeiro e `@sm` é falso. Por isso a troca
> "layout de celular → layout largo" dos componentes usa `@md` (448px), e `@max-xs` só pega aparelhos abaixo de 352px.

### 3.8 Matriz de teste

Viewports obrigatórios a cada PR visual: **320×568, 360×640, 390×844, 414×896, 740×360 e 844×390 (`short:`),
768×1024, 1024×768, 1280×800, 1440×900, 1920×1080 e 2560×1440**. Em cada um, confira:

- a página não rola na horizontal;
- alvos de toque têm pelo menos 44px;
- nada fica escondido atrás da bottom nav, do CTA fixo ou da safe area;
- abas, `thead` e cabeçalhos sticky grudam **abaixo** do header (simule `safe-area-inset-top: 47px` no DevTools);
- toast e CTA fixo nunca se sobrepõem;
- o teclado aberto não cobre o input em foco;
- o foco é visível do começo ao fim usando só Tab;
- em 1920 e 2560, nada estica além das larguras máximas (conteúdo 1600px, formulários 672/768px, pódio 768px).

---

## 4. Navegação e arquitetura de informação

### 4.1 Bottom nav (< 768px)

São **5 posições: 4 destinos e o botão central**. É o limite da Apple HIG e do Material 3. Com 360px de largura,
cada posição fica com 72px; com uma sexta, cairia para 60px e o rótulo de 11px não caberia. As demais telas vão para
o drawer (§4.4). As notificações ficam no sino do header.

| # | Rótulo | Ícone (lucide) | Destino | Ativo quando | Badge |
|---|---|---|---|---|---|
| 1 | Início | `House` | `#/` | `/` (exato) | — |
| 2 | Torneios | `Trophy` | `#/campeonatos` | `/campeonatos*` | — |
| 3 | **Partida** (central) | `Swords` | sala relevante (§4.2) ou `#/campeonatos` | `/partidas/*`, `/minhas-partidas` | nº de ações pendentes |
| 4 | Ranking | `Medal` | `#/ranking` | `/ranking` | — |
| 5 | Perfil | avatar de 24px (logado) ou `CircleUserRound` | `#/perfil` (logado) ou `#/login` | `/perfil`, `/jogadores/{meu id}` | convites + pedidos de entrada (se capitão) |

O rótulo é **"Torneios"** só na barra, porque "Campeonatos" a 11px não cabe em 64–72px. Drawer, sidebar e títulos
dizem "Campeonatos".

```tsx
<nav aria-label="Navegação principal"
     className="bottom-nav glass fixed inset-x-0 bottom-0 z-(--z-nav) border-t border-line pb-safe transition-transform duration-200 md:hidden short:hidden">
  <ul className="mx-auto grid h-(--nav-h) max-w-lg grid-cols-5">
    <li>
      <NavLink to="/" end viewTransition
        className="group flex h-full flex-col items-center justify-end gap-1 pb-2 text-2xs leading-none font-medium text-fg-subtle transition-transform duration-100 active:scale-95 aria-[current=page]:font-semibold aria-[current=page]:text-brand">
        <span className="relative grid h-8 w-14 place-items-center">
          {/* pílula separada do ícone: anima scale-x sem deformar o ícone */}
          <span aria-hidden className="absolute inset-0 scale-x-50 rounded-full bg-brand/14 opacity-0 transition-[transform,opacity] duration-200 ease-standard group-aria-[current=page]:scale-x-100 group-aria-[current=page]:opacity-100" />
          <House className="relative size-6" strokeWidth={1.75} aria-hidden />   {/* 2.25 quando ativo */}
          {/* <CountBadge n={x} className="absolute -top-1 right-2" /> */}
        </span>
        Início
      </NavLink>
    </li>
    {/* … Torneios … */}
    <li className="relative">
      <CenterMatchButton />   {/* §4.2 */}
    </li>
    {/* … Ranking, Perfil … */}
  </ul>
</nav>
```

- **Alinhamento.** Todos os itens, inclusive o central, usam `h-full flex-col justify-end pb-2`, então os **5 rótulos
  ficam na mesma linha de base** (8px acima da safe area). O círculo central é `absolute` (§4.2) e não empurra o
  rótulo dele. Nada de margem negativa nem de `overflow-hidden` na `nav` (cortaria o círculo).
- **Item inativo.** Ícone e rótulo em `fg-subtle` (6,2:1 sobre o vidro), com traço 1.75.
- **Item ativo.** Pílula `bg-brand/14` atrás do ícone (entra com `scale-x` 50% → 100%), ícone e rótulo em `brand`,
  traço 2.25.
- **Perfil.** Logado, o ícone é o avatar de 24px; ativo, ele ganha `ring-2 ring-brand ring-offset-2
  ring-offset-surface-1` em vez de ficar sobre a pílula.
- **Toque.** O press faz `active:scale-95` em 100ms. Em touch não existe hover (o `hover:` do Tailwind v4 só vale com
  `(hover: hover)`), então o press é o único retorno antes da troca de rota.
- **A11y.** `aria-current="page"` no item ativo. O badge entra no nome acessível, por exemplo `aria-label="Perfil, 2
  convites"`.

### 4.2 Botão central "Partida"

É um **destino**, não uma ação solta. A rota vem de `useCenterTarget()` e é escolhida nesta ordem de prioridade:

1. partida do usuário que **exige ação agora** (check-in aberto, reportar placar, confirmar ou contestar);
2. partida `ready` (pronta ou ao vivo);
3. próxima partida `scheduled`;
4. sem nenhuma partida: `#/campeonatos?status=registration`;
5. visitante: `#/login`.

```tsx
<Link to={target} viewTransition aria-label={label /* ex.: "Partida: check-in aberto contra FNX, 2 pendências" */}
  className="group relative flex h-full flex-col items-center justify-end pb-2 text-2xs leading-none font-semibold text-brand">
  {/* anel do check-in: irmão ANTERIOR do círculo (dentro dele, o translate do círculo cria um contexto de
      empilhamento e o -z-10 cobriria o botão); `.checkin-ring` gira o ângulo do conic, não o elemento */}
  {checkinOpen && <span aria-hidden className="checkin-ring absolute -top-[1.625rem] left-1/2 size-[4.25rem] -translate-x-1/2 rounded-full" />}
  {/* círculo fora do fluxo: topo 20px acima da barra, centro alinhado à coluna */}
  <span className="absolute -top-5 left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full bg-brand-gradient text-brand-ink shadow-fab ring-4 ring-bg transition-transform duration-100 group-active:scale-[0.94]">
    <Swords className="size-7" strokeWidth={2.25} aria-hidden />
    {pending > 0 && <CountBadge n={pending} className="absolute -right-1 -top-1" style={{ '--badge-ring': 'var(--color-bg)' }} />}
    {isLive && <span aria-hidden className="absolute -left-0.5 -top-0.5 size-3 rounded-full bg-live ring-2 ring-bg" />}
  </span>
  Partida
  {/* indicador de rota ativa: absoluto, dentro do pb-2, não desloca o rótulo */}
  <span aria-hidden className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-brand opacity-0 group-aria-[current=page]:opacity-100" />
</Link>
```

**Geometria.** Barra de 64px; círculo de 56px de `top: -20px` a `36px`; rótulo "Partida" de 45 a 56px (mesma linha
dos outros); 9px de respiro entre o círculo e o rótulo. Com o `ring-4`, o recorte visual começa 24px acima da barra.
Os ícones dos outros itens ficam centrados em 25px (pílula de 9 a 41px), e o do central em 8px: a diferença de 17px
é o que dá a leitura de "botão elevado" do layout de referência. O badge do central usa `--badge-ring: bg`, porque
metade dele fica sobre o conteúdo, fora da barra.

| Estado | Visual |
|---|---|
| Visitante ou sem partida | Círculo âmbar estático. Leva a campeonatos ou ao login. |
| Partida agendada | Estático, sem badge |
| Check-in aberto | Anel conic de 2px girando em 2,5s (estático com movimento reduzido), mais badge |
| Placar para confirmar ou contestação aberta | Badge com o nº de pendências |
| Pronta ou ao vivo | Ponto rose de 12px no canto superior esquerdo |
| Rota ativa | Ponto de 4px âmbar sob o rótulo (absoluto, não desloca o rótulo) |

O "recorte" na barra vem do `ring-4 ring-bg`. A sombra âmbar (`shadow-fab`) é o único glow da barra. O anel girando
é **exclusivo** do botão central (e do FAB do rail): no carrossel e nos cards o mesmo estado aparece estático, para
haver uma única animação de destaque por tela (§6.1).

### 4.3 Header (top app bar)

**Ícone de navegação (padrão M3).** Em destinos de topo (rotas que aparecem na nav ou no drawer), o botão da esquerda
é o **hambúrguer** (`Menu`). Em páginas de detalhe (`/campeonatos/:id`, `/partidas/:id`, `/times/:id`,
`/jogadores/:id`, `/times/:id/gerenciar`, `/campeonatos/:id/inscricao`, `/admin/.../:id`), ele vira **Voltar**
(`ArrowLeft`). O Voltar usa `navigate(-1)` quando houver histórico e, sem histórico, vai para a rota-mãe. Isso é
essencial no PWA iOS, que não tem botão voltar.

```tsx
<header className="app-header group/header sticky top-0 z-(--z-header) pt-safe transition-colors duration-200 data-[scrolled=true]:glass data-[scrolled=true]:shadow-[0_1px_0_var(--color-line)] md:glass md:border-b md:border-line"
        data-scrolled={scrolled} data-past-hero={pastHero}>
  <div className="flex h-14 items-center gap-2 px-3 md:h-16 md:px-gutter">
    <IconButton aria-label="Abrir menu" aria-haspopup="dialog" aria-controls="app-drawer" aria-expanded={open} className="md:hidden short:hidden"><Menu /></IconButton>
    {/* ou <IconButton aria-label="Voltar"><ArrowLeft /></IconButton> nas páginas de detalhe (visível em todos os breakpoints) */}
    <TeamLogo size={36} … className="shrink-0 md:hidden" />   {/* ou Avatar, ou logo do app */}
    <div className="min-w-0 flex-1 md:hidden">
      <TitleTag /* h1, ou p nas páginas com herói */ data-hero-title={hasHero}
        className="truncate text-base leading-5 font-semibold transition-opacity duration-200 data-[hero-title=true]:opacity-0 group-data-[past-hero=true]/header:opacity-100">{title}</TitleTag>
      <p className="truncate text-xs text-fg-subtle short:hidden">{subtitle}</p>
    </div>
    <Breadcrumb className="hidden min-w-0 flex-1 md:flex" />
    <NotificationBell />                                 {/* size-11 + badge */}
    <UserMenu className="hidden md:inline-flex" />
  </div>
</header>
```

- **Medidas.** Hambúrguer e voltar: `size-11 rounded-xl hover:bg-white/5 active:bg-white/8` (ícone de 22px). Avatar
  ou logo: 36px, com `ring-2 ring-brand/40` quando for o seu time. Título: 16px/600. Subtítulo: 12px `fg-subtle`.
  Sino: `size-11`.
- **A 360px.** Hambúrguer (44) + logo (36) + sino (44) + 3 gaps (24) + `px-3` (24) deixam **188px** para título e
  subtítulo. Por isso o header mobile **não tem** botão de compartilhar: "Compartilhar" fica nas ações do herói
  (time, campeonato, partida), que já existem no corpo da página.
- **Ao rolar.** Um sentinel de 1px no topo do `<main>`, observado por `IntersectionObserver`, liga
  `data-scrolled`. Em repouso o header é transparente; rolando, ganha vidro e hairline em 200ms. A altura **não muda**,
  para não gerar salto de layout.
- **Título que entra ao rolar (páginas com herói).** Time, campeonato, jogador e sala da partida têm um herói com o
  nome grande. Para o nome não aparecer duas vezes, nessas páginas o título do header começa com `opacity-0` e só entra
  (200ms) quando o nome do herói passa por baixo do header: um segundo `IntersectionObserver`, com
  `rootMargin: "-{header-total}px 0px 0px 0px"`, observa o nome e liga `data-past-hero` no header. O subtítulo continua
  sempre visível, então o header nunca fica vazio. É o "large title" do iOS, feito com uma única troca de opacidade.
- **Um único `<h1>` por página.**
  - Páginas **sem herói:** no mobile o título do header é o `<h1>`; no md+ o `<h1>` é o do `PageHeader` (§5.25),
    `hidden md:block`, e o bloco de título do header some (`md:hidden`). Como `display: none` tira o elemento da
    árvore de acessibilidade, nunca existem dois `<h1>` ao mesmo tempo.
  - Páginas **com herói:** o nome no herói é sempre o `<h1>`, e o título do header é um `<p>` (`TitleTag`).
- **`usePageMeta`.** `usePageMeta({ title, subtitle, back?, avatar?, hero? })` alimenta o header e define
  `document.title = "{title} · CS2 Arena"`.

| Rota | Esquerda | Avatar/Logo | Título | Subtítulo (exemplo) |
|---|---|---|---|---|
| `/` | Menu | seu avatar (ou logo do app) | "Olá, {nick}" | "FNX · #12 no ranking" · "Sem time · crie ou entre em um" |
| `/campeonatos` | Menu | logo do app | Campeonatos | "Temporada 2026 · 3 com inscrições abertas" |
| `/campeonatos/:id` | Voltar | logo gerado do campeonato | {nome} | "Suíço → Playoffs · Em andamento" |
| `/campeonatos/:id/inscricao` | Voltar | logo do time | Inscrição | {nome do campeonato} |
| `/partidas/:id` | Voltar | logo do adversário (ou do campeonato, para quem não joga) | "FNX vs KRV" | "Copa Arena · Quartas · MD3" |
| `/minhas-partidas` | Menu | logo do seu time | Minhas partidas | "2 aguardando você" |
| `/ranking` | Menu | logo do app | Ranking | "Temporada 2026 · atualizado há 2 h" |
| `/times` | Menu | logo do app | Times | "32 times" |
| `/times/novo` | Voltar | — | Criar time | "Você será o capitão" |
| `/times/:id` | Voltar | logo do time | {nome} | "FNX · #12 · Elo 1.120" |
| `/times/:id/gerenciar` | Voltar | logo do time | Gerenciar elenco | "5 titulares · 2 reservas · elenco travado" |
| `/jogadores/:id` | Voltar | avatar | {nick} | "FNX · AWP · GC 14" |
| `/free-agents` | Menu | logo do app | Free agents | "18 procuram time · 6 times procuram jogadores" |
| `/hall-da-fama` | Menu | logo do app | Hall da Fama | "12 campeões" |
| `/historico` | Menu | logo do app | Histórico | "Finalizadas e arquivadas" |
| `/notificacoes` | Menu | logo do app | Notificações | "4 não lidas" |
| `/perfil` | Menu | seu avatar | Perfil | "Conta e preferências" |
| `/suporte` | Menu | logo do app | Suporte | "1 ticket aberto" |
| `/admin/*` | Menu (lista) / Voltar (detalhe) | ícone `ShieldCheck` | "Admin" | {seção} |
| `/login` | sem shell | — | — | — |

### 4.4 Drawer e sidebar: uma única árvore

Drawer (< xl), sidebar (xl+) e rail leem **a mesma configuração** (`src/components/layout/nav.ts`). O drawer
esconde os itens marcados com `inBottomNav`, porque eles já estão visíveis na bottom nav ou no rail.

```ts
export const navGroups: NavGroup[] = [
  { id: 'principal', label: 'Principal', items: [
    { id: 'inicio',      label: 'Início',          to: '/',                icon: House,  end: true, inBottomNav: true },
    { id: 'campeonatos', label: 'Campeonatos',     to: '/campeonatos',     icon: Trophy,            inBottomNav: true },
    { id: 'partidas',    label: 'Minhas partidas', to: '/minhas-partidas', icon: Swords,  badge: 'pendingActions', auth: true },
    { id: 'ranking',     label: 'Ranking',         to: '/ranking',         icon: Medal,             inBottomNav: true },
  ]},
  { id: 'comunidade', label: 'Comunidade', items: [
    { id: 'times',       label: 'Times',           to: '/times',           icon: Users },
    { id: 'free-agents', label: 'Free agents',     to: '/free-agents',     icon: UserSearch },
    { id: 'hall',        label: 'Hall da Fama',    to: '/hall-da-fama',    icon: Crown },
    { id: 'historico',   label: 'Histórico',       to: '/historico',       icon: History },
  ]},
  { id: 'meu-time', label: 'Meu time', auth: true, items: [
    { id: 'meu-time',    label: 'Página do time',   to: '/times/:myTeamId',           icon: Shield,   requires: 'team' },
    { id: 'elenco',      label: 'Gerenciar elenco', to: '/times/:myTeamId/gerenciar', icon: UserCog,  requires: 'captain', badge: 'joinRequests' },
    { id: 'criar-time',  label: 'Criar time',       to: '/times/novo',                icon: Plus,     requires: 'noTeam' },
  ]},
  { id: 'conta', label: 'Conta', items: [
    { id: 'perfil',      label: 'Perfil',          to: '/perfil',          icon: CircleUserRound, inBottomNav: true, auth: true, badge: 'invites' },
    { id: 'notificacoes',label: 'Notificações',    to: '/notificacoes',    icon: Bell,     auth: true, badge: 'unread' },
    { id: 'suporte',     label: 'Suporte',         to: '/suporte',         icon: LifeBuoy, auth: true, badge: 'ticketReplies' },
  ]},
  { id: 'admin', label: 'Admin', role: 'admin', items: [
    { id: 'admin',       label: 'Painel admin',    to: '/admin',           icon: LayoutDashboard, badge: 'adminQueue', end: true },
    { id: 'disputas',    label: 'Disputas',        to: '/admin/disputas',  icon: Gavel,           badge: 'openDisputes' },
  ]},
]
```

A subnavegação completa do admin fica no `AdminShell` (§4.6), o que mantém o drawer curto.

**Anatomia da sidebar (xl+):**

1. **Marca.** `h-16 px-4 flex items-center gap-2`: símbolo de 32px mais o texto "CS2 ARENA" em `font-heading
   text-lg font-bold tracking-[0.02em]`. Recolhida, só o símbolo.
2. **CTA Partida.** `mx-3 mt-2 h-11 rounded-xl bg-brand-gradient text-brand-ink shadow-fab font-semibold text-sm`, com
   ícone `Swords`, o texto "Minha partida" e, à direita, a hora ou contagem (`font-score`) ou o badge. Recolhida, vira
   `size-11`. O destino e os estados são os do botão central (§4.2), e o glow dele é o "glow da navegação", que não
   entra no orçamento de dois glows do conteúdo (§2.10).
3. **Grupos.** Ficam em `nav aria-label="Seções"` com `overflow-y-auto overscroll-contain px-3 pb-4`.
   - Rótulo do grupo: `px-3 pt-5 pb-2 text-overline uppercase text-fg-subtle`. Recolhida, vira um divisor `mx-3 my-3
     h-px bg-line`.
   - Item: `relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted hover:bg-white/5
     hover:text-fg aria-[current=page]:bg-brand/10 aria-[current=page]:text-fg`, ícone `size-5` com traço 1.75. No
     item ativo, o ícone fica em `text-brand` e aparece a barra `before:absolute before:left-0 before:top-1/2
     before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-brand`.
   - Badge: `ml-auto`, pílula `h-5 min-w-5`.
   - Recolhida: o rótulo fica `sr-only`, o ícone centraliza, o badge vira ponto, e um tooltip aparece à direita com
     atraso de 300ms (`ms-3 rounded-lg bg-surface-4 px-2 py-1 text-xs shadow-raised`).
4. **Rodapé.** `border-t border-line p-3`:
   - card do usuário: avatar de 36px, nick, tag do time e chevron, abrindo o menu Perfil / Trocar conta (demo) / Sair;
   - "Instalar app", quando disponível;
   - botão Recolher (`PanelLeftClose`/`PanelLeftOpen`), com tooltip "Recolher (Ctrl+B)".

**Anatomia do drawer (< xl).** A especificação completa está na §5.13.

1. **Topo.** Card do usuário: avatar de 48px, nick, tag e logo do time, chip de Elo (`h-6 rounded-full bg-brand/14
   text-brand-soft text-2xs font-score`), chip "GC 14" e o link "Ver perfil". Para visitante, entra o CTA "Entrar com
   Steam".
2. **Grupos.** A mesma árvore, sem os itens `inBottomNav`. No mobile, o grupo PRINCIPAL mostra só "Minhas partidas".
   Item: `h-12 rounded-xl px-3 gap-3 text-sm font-medium`, ícone de 20px. O estado ativo é igual ao da sidebar.
3. **Rodapé fixo.** "Instalar app" (§5.22), "Trocar conta (demo)", "Sair" (`text-loss-fg`) e a versão em `text-2xs
   text-fg-subtle` (é informação, então não pode ficar em `fg-faint`).

### 4.5 Rail (768–1279px e `short:`)

Os destinos são os mesmos da bottom nav: Partida (FAB), Início, Torneios, Ranking e Perfil (avatar no rodapé). O
hambúrguer no topo abre o drawer completo. A especificação visual está na §3.3.

### 4.6 Subnavegação do admin (`AdminShell`)

- **Abaixo de lg.** Abas roláveis sticky abaixo do header (§5.7), na ordem Painel · Campeonatos · Partidas · Disputas ·
  Times · Usuários · Suporte · Auditoria · Sistema. Cada aba tem um badge (`h-5`) quando há fila.
- **A partir de lg.** Uma coluna `w-56 shrink-0` com lista vertical sticky (`top-[calc(var(--header-total)+1.5rem)]`) e o
  conteúdo ao lado. Os itens têm o mesmo estilo da sidebar, e o cabeçalho mostra "ADMIN" com o chip `admin`.
- **Identidade.** Toda página admin mostra no `PageHeader` o chip `tone.admin` "Admin", para lembrar que as ações
  são privilegiadas.

### 4.7 Badges: de onde vem cada número

| Onde | Fonte | Formato |
|---|---|---|
| Sino (header e topbar) | `useUnreadCount()` | número, `99+` |
| Botão central, FAB do rail, CTA da sidebar, "Minhas partidas" | `useMyPendingActions().length` (check-in, reportar, confirmar, disputa aberta) | número |
| Perfil (bottom nav e rail) | convites pendentes + pedidos de entrada (se capitão) | número |
| Notificações (drawer e sidebar) | não lidas | número |
| Gerenciar elenco | pedidos de entrada pendentes | número |
| Suporte | tickets com resposta não vista | ponto |
| Painel admin | disputas abertas + inscrições pendentes + check-ins vencendo | número |
| Disputas (admin) | disputas `open` e `in_review` | número |
| Ícone do app instalado | `navigator.setAppBadge(unread)` | número (§8) |

O SPEC pede badge de não lidas "no sino do header e no item do bottom nav". O sino mostra as não lidas. Na barra, o
badge do botão central conta as **pendências**, que são a origem das notificações mais urgentes, e o do Perfil conta
os convites. Badges são só para o que é **crítico** (HIG). Novidades que não exigem ação não ganham badge.

---

## 5. Componentes

Todos os componentes seguem estas convenções:

- Props tipadas, sem `any`.
- `className` é mesclado no final.
- Estados de foco, hover, pressionado, desabilitado e carregando estão definidos.
- O alvo de toque é ≥ 44px. Um controle visualmente menor ganha a área extra via `after:absolute after:-inset-1`.
- **Retorno ao toque.** No Tailwind v4 o `hover:` só existe com `(hover: hover)`; no celular, todo elemento clicável
  precisa de um `active:` próprio: `active:bg-white/8` em linhas, itens de menu e IconButtons, e `active:scale-[0.97]`
  (ou `0.99` em cards grandes) em botões e cards.
- **Pseudo-elementos têm dono.** Para variantes não brigarem pelo mesmo `::before`:
  - `::before` do card → spotlight (§5.2). Nada mais usa o `::before` de um card interativo.
  - `::after` do link principal → área clicável do *stretched link* (§5.6).
  - `::after` de heróis → `hud-corners` (§2.16).
  - Barras de status e de "seu time" são um `<span aria-hidden className="absolute …">` real, não pseudo-elemento.
  - Brilho de canto do Destaque está dentro do `frame-brand` (camada de fundo), não num pseudo-elemento.

### 5.1 Button

| Tamanho | Altura | Classes | Uso |
|---|---|---|---|
| `sm` | 36px | `h-9 px-3 text-[13px] rounded-lg` + `after:absolute after:-inset-1` (alvo de 44px) | Toolbars e tabelas admin no desktop |
| `md` | 44px | `h-11 px-4 text-sm rounded-xl` | Padrão |
| `lg` | 48px | `h-12 px-5 text-[15px] rounded-xl` | Ações principais em card ou formulário |
| `xl` | 56px | `h-14 px-6 rounded-2xl font-heading text-base font-bold tracking-[0.04em]` | **CTA largo âmbar** (mobile: `w-full`) |

```ts
export const buttonBase =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold ' +
  'transition-[background-color,box-shadow,color,transform] duration-150 ease-standard active:scale-[0.97] ' +
  'disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none aria-busy:cursor-progress motion-reduce:active:scale-100'

export const buttonVariant = {
  primary:          'bg-brand text-brand-ink shadow-cta hover:bg-brand-hover active:bg-brand-press focus-visible:outline-fg',
  secondary:        'bg-white/6 text-fg ring-1 ring-inset ring-line-strong hover:bg-white/10',
  ghost:            'text-fg-muted hover:bg-white/5 hover:text-fg',
  outline:          'text-brand-soft ring-1 ring-inset ring-brand/50 hover:bg-brand/10',
  success:          'bg-win text-win-ink hover:brightness-110',
  danger:           'bg-danger text-white hover:bg-danger-hover',
  'danger-outline': 'text-loss-fg ring-1 ring-inset ring-loss/50 hover:bg-loss/10',
  link:             'h-auto px-0 text-brand-soft underline-offset-4 hover:underline',
} as const
```

- **Primário.** Só **um** por tela ou card. Sobre âmbar, o foco é outline `fg` (o outline âmbar sumiria no fundo âmbar).
- **Ícone.** Lucide de 18px (`size-[18px]`) antes do texto. No `xl`, 20px.
- **Carregando.** O ícone vira `Loader2 animate-spin`, o texto continua, e o botão recebe `aria-busy="true"` e
  `disabled`. A largura não muda.
- **IconButton.** `size-11 grid place-items-center rounded-xl text-fg-muted hover:bg-white/5 hover:text-fg`. O
  `aria-label` é obrigatório. A versão densa é `size-9` com a área de toque estendida.
- **Brilho (só no CTA `xl` primário, com `pointer-fine`).** `before:absolute before:inset-0 before:rounded-[inherit]
  before:bg-[linear-gradient(45deg,transparent_25%,rgb(255_255_255/0.45)_50%,transparent_75%)] before:bg-[length:250%_250%]
  before:bg-[position:200%_0] before:bg-no-repeat hover:before:bg-[position:-100%_0] hover:before:transition-[background-position]
  hover:before:duration-[1500ms] motion-reduce:before:hidden`.
- **Grupos de botões.**
  - Mobile: `grid gap-2`, com o **primário por último** (embaixo, mais perto do polegar).
  - md+: `flex justify-end gap-2`, com o primário à direita.
  - Ações destrutivas ficam sempre à esquerda ou no topo, separadas.
- **CTA fixo (mobile).** `.sticky-cta fixed inset-x-3 bottom-above-nav z-(--z-nav)` com botão `xl w-full`. No md+
  ele volta para dentro do card: `md:static md:w-auto md:min-w-48`.

### 5.2 Card

O card é montado em duas partes, para que as molduras não sejam apagadas pela cascata (§2.15):

```ts
export const cardShape = 'relative rounded-2xl'
export const cardPad = {
  base:   'p-4 lg:p-5',
  framed: 'p-[15px] lg:p-[19px]', // frame-* tem 1px de borda transparente: compensa para alinhar com o base
  none:   '',                     // heróis com banner: o padding vai no bloco abaixo do banner
} as const
export const cardFill  = 'bg-surface-2 bg-linear-to-b from-white/[0.035] to-transparent to-40% shadow-card'
```

> **Nunca empilhe duas classes do mesmo grupo** (`p-4` + `p-0`, `rounded-2xl` + `rounded-xl`). O projeto não usa
> tailwind-merge: quem vence é a ordem no CSS gerado, não a ordem na string, e `lg:p-5` venceria um `p-0` no desktop.
> Por isso o padding fica fora do `cardShape` e o componente `Card` escolhe o `cardPad` pela variante.

| Variante | Classes | Quando usar |
|---|---|---|
| Base | `cardShape` + `cardPad.base` + `cardFill` | Todo bloco de conteúdo |
| Interativo | (qualquer variante) + `transition duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.99] motion-reduce:transform-none spotlight`, mais `hover:shadow-card-hover` **só** na Base (nas molduras o anel de 1px da sombra de hover viraria borda dupla) | Card que é um link (campeonato, time, partida) |
| Destaque | `cardShape` + `cardPad.framed` + `frame-brand shadow-glow` (**sem** `cardFill`; o brilho de canto já está no `frame-brand`) | Sua próxima partida, pendência, campeão atual |
| Ao vivo | `cardShape` + `cardPad.framed` + `frame-live shadow-live` | Partida acontecendo agora, final em andamento |
| Ouro | `cardShape` + `cardPad.framed` + `frame-gold` | Campeão no Hall da Fama, 1º do ranking |
| Interno | `rounded-xl bg-surface-3 p-3` | Bloco dentro de um card: lobby, reporte, detalhes |

> Como a moldura tem 1px de borda transparente e o card base não, um card com moldura ficaria 1px "maior" por
> dentro. O `cardPad.framed` desconta esse 1px, e uma grade de cards mistos fica alinhada.

- **Cabeçalho de card.** `flex items-center justify-between gap-3 mb-3`, com o título `text-h3` (ou o overline
  `text-overline uppercase text-fg-subtle` para seções de dados) e, à direita, o link "Ver tudo"
  (`text-sm text-brand-soft hover:underline` + `ChevronRight size-4`, alvo estendido com `after:-inset-2`). Títulos de
  **seção da página** (fora de cards) usam o `SectionHeader` (§5.25).
- **Listas dentro do card.** `divide-y divide-line -mx-4 lg:-mx-5` (no card com moldura, `-mx-[15px] lg:-mx-[19px]`).
  Cada linha `px-4 lg:px-5`. Quando a lista começa no topo, o card usa `cardPad.none` e o cabeçalho leva o próprio
  `px-4 pt-4 lg:px-5 lg:pt-5`, sem margem negativa.
- **Spotlight (só com ponteiro fino).** O grid pai recebe `spotlight-group` e um único listener:

```ts
export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const root = ref.current
    if (!root || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        root.querySelectorAll<HTMLElement>('.spotlight').forEach((el) => {
          const r = el.getBoundingClientRect()
          el.style.setProperty('--mx', `${e.clientX - r.left}px`)
          el.style.setProperty('--my', `${e.clientY - r.top}px`)
        })
      })
    }
    root.addEventListener('pointermove', onMove, { passive: true })
    return () => { cancelAnimationFrame(raf); root.removeEventListener('pointermove', onMove) }
  }, [])
  return ref
}
```

### 5.3 Badge, Tag, Chip e afins

| Peça | Classes | Notas |
|---|---|---|
| **Tag** (`<Tag tone icon>`) | `inline-flex h-6 items-center gap-1 rounded-md px-2 text-2xs font-semibold` + `tone[t]` | Escrita normal (sem caixa alta), ícone de 12px. `sm`: `h-5 px-1.5 text-2xs`. Calendário, formatos e metadados. |
| **CountBadge** | `grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-3xs font-bold leading-none text-white tabular-nums ring-2 ring-(--badge-ring) animate-badge-pop` | `--badge-ring` é a superfície de baixo (padrão `surface-1`). Mostra `99+` acima de 99. Para "novo" sem número, use o ponto `size-2 rounded-full bg-danger ring-2`. Reanime com `key={n}`. |
| **FilterChip** | `relative h-9 rounded-full px-4 text-[13px] font-medium bg-surface-2 text-fg-muted ring-1 ring-inset ring-line hover:text-fg active:bg-surface-3 aria-pressed:bg-brand/14 aria-pressed:text-brand-soft aria-pressed:ring-brand/40 after:absolute after:-inset-y-1 after:inset-x-0` | Contador opcional `ms-1 text-fg-subtle tabular-nums` (no chip ativo, `text-brand-soft/80`). Trilho: `flex gap-2 overflow-x-auto scrollbar-none bleed-x px-gutter snap-x` com a máscara de fade nas bordas das abas (§5.7), que sinaliza a rolagem mesmo quando o último chip não fica cortado. |
| **Chip de formato** | `tone.neutral` + ícone do formato (§2.6) | Ex.: "Suíço", "Dupla eliminação" |
| **Chip MD** | `inline-flex h-5 items-center rounded-sm bg-white/6 px-1.5 text-3xs font-bold tracking-[0.04em] text-fg-muted` | "MD1", "MD3", "MD5" |
| **Pílula de colocação** | `inline-flex h-6 w-[65px] items-center justify-center gap-1 rounded-sm text-2xs font-bold` + `bg-gold text-gold-ink` / `bg-silver text-silver-ink` / `bg-bronze text-bronze-ink` + `Trophy size-3` | Abaixo do 3º: só o texto `text-fg-subtle` ("5º–8º") |
| **Chip de Elo** | `inline-flex h-6 items-center gap-1 rounded-full bg-brand/14 px-2 font-score text-[13px] text-brand-soft` | "Elo 1.120" |
| **Chip GC** | `tone.neutral` + `font-score` | "GC 14" |
| **Kbd** | `rounded-md bg-surface-4 px-1.5 py-0.5 font-mono text-2xs text-fg-muted ring-1 ring-inset ring-line` | "Ctrl K" |

### 5.4 StatusPill

Base: `inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-3xs font-bold uppercase tracking-[0.06em]` + tom.
Ponto: `size-1.5 rounded-full bg-current`. O ponto ao vivo tem dois `span`s: o fixo e um `absolute inset-0
rounded-full bg-current animate-live-ping`. A prop `short` usa o rótulo curto quando o container é estreito.

**Partida** (`MatchStatus`, com estados derivados):

| Estado | Rótulo | Curto | Estilo | Ícone / ponto |
|---|---|---|---|---|
| `pending` | A definir | A definir | `tone.neutral` | `CircleDashed` |
| `scheduled` | Agendada | Agendada | `tone.neutral` | `CalendarClock` |
| `checkin` | Check-in aberto | Check-in | `tone.pending` | ponto com `animate-urgent` |
| `ready`, antes de `scheduledAt` | Pronta | Pronta | `tone.info` | ponto |
| `ready`, depois de `scheduledAt` *(derivado)* | Ao vivo | Ao vivo | `solid.live` | ponto com ping; tooltip "Em andamento na GamersClub" |
| `awaiting_confirmation`, a confirmação é do outro time | Aguardando confirmação | Aguardando | `outline.pending` | `Hourglass` |
| `awaiting_confirmation`, a confirmação é **sua** *(derivado)* | Confirme o placar | Confirmar | `tone.pending` | `CircleAlert` |
| `disputed` | Em disputa | Disputa | `tone.dispute` | `Gavel` |
| `finished` | Finalizada | Fim | `tone.neutral` (estado de repouso: não chama atenção; o resultado é que fala) | `Check` |
| `walkover` | W.O. | W.O. | `tone.neutral` | `UserX`; tooltip "Vitória de {TAG} por W.O." ou "Duplo W.O." |
| `cancelled` | Cancelada | Cancelada | `tone.neutral` + `line-through` | `Ban` |

**Campeonato** (`TournamentStatus` + `deletedAt`):

| Estado | Rótulo | Estilo | Ícone |
|---|---|---|---|
| `draft` | Rascunho | `bg-transparent text-fg-subtle border border-dashed border-white/20` | `PencilLine` |
| `registration` | Inscrições abertas | `tone.success` | ponto |
| `registration_closed` | Inscrições encerradas | `tone.neutral` | `Lock` |
| `ongoing` | Em andamento | `tone.info` | ponto (sem ping; o ping é reservado para "Ao vivo") |
| `finished` | Finalizado | `tone.neutral` | `Trophy` |
| `cancelled` | Cancelado | `tone.neutral` + `line-through` | `Ban` |
| `deletedAt` definido | Arquivado | `tone.neutral` com `text-fg-subtle` | `Archive` |

**Outros:**

- **Inscrição:** Em análise (`outline.pending`), Aprovada (`success`), Recusada (`loss`), Lista de espera
  (`neutral`), Desistiu (`neutral`).
- **Disputa:** Aberta (`dispute`), Em análise (`pending`), Resolvida (`success`).
- **Ticket:** Aberto (`info`), Respondido (`success`), Fechado (`neutral`).
- **Linha do Swiss ou grupo:** Classificado (`win`), Eliminado (`loss`), Na disputa (`neutral`).

### 5.5 Avatar, TeamLogo e EloRing

| Tamanho | 16 | 20 | 24 | 32 | 40 | 56 | 72 | 96 |
|---|---|---|---|---|---|---|---|---|
| Uso | chave compacta, Swiss | linha da chave | linhas de lista | header, drawer | ranking, cards | carrossel (dentro do anel de 64), pódio | cabeçalho do time ou perfil (mobile) | cabeçalho do time (desktop) |

**`TeamLogo`** é um squircle com `rounded-[22%]`.

1. **Com `logoUrl`.** Usa `<img loading="lazy" decoding="async" class="size-full object-cover">` sobre `bg-surface-3`,
   com `ring-1 ring-inset ring-white/10` por cima (um `<span>` absoluto): logos escuros com fundo transparente
   continuam com contorno legível sobre o fundo escuro. No `onError`, cai para o logo gerado.
2. **Sem imagem (logo gerado em SVG, determinístico).**
   - Fundo: `linear-gradient(135deg, team.color, color-mix(in oklab, team.color 55%, #000))`.
   - Realce e borda: `inset 0 1px 0 rgb(255 255 255/.25)` mais `ring-1 ring-inset ring-white/10`.
   - Texto: a `team.tag`, em Saira 800 com `font-stretch: 75%`, caixa alta e `letter-spacing: -0.02em`.
   - Tamanho da fonte: `size × {2: .46, 3: .38, 4: .30, 5: .25}[tag.length]`.
   - Com menos de 24px, mostre só os 2 primeiros caracteres.
   - Cor do texto: `#FFFFFF` ou `#0A0B0F`, **a que tiver maior contraste** com `team.color` (calcule a luminância
     relativa).
3. **Texto alternativo.** Se o nome do time aparece ao lado, use `alt=""` ou `aria-hidden`. Sozinho, use
   `alt="Logo do {nome}"` (ou `role="img" aria-label` no SVG).

**`Avatar`** (jogador) é um círculo.

- **Cores.** Fundo `hsl(avatarHue 45% 26%)` e texto `hsl(avatarHue 85% 82%)`. O contraste fica ≥ 5,9:1 em qualquer
  matiz (verificado de 0° a 345°). Leva `ring-1 ring-inset ring-white/10`.
- **Texto.** Os 2 primeiros caracteres alfanuméricos do nick, em caixa alta, Geist 600, com fonte de `size × .4`.

**Sobreposições:**

| Sobreposição | Classes |
|---|---|
| Capitão | `absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-gold text-gold-ink ring-2 ring-surface-2` com `Crown size-2.5` e `title="Capitão"` |
| Seed (na chave) | `absolute -bottom-1 -right-1 h-4 min-w-4 rounded-sm bg-surface-4 px-0.5 text-3xs font-bold text-fg-muted tabular-nums` |
| Função | chip `tone.neutral` "AWP", "IGL", "Entry", "Suporte", "Lurker", "Rifler", "Coach" |

**`EloRing`** (o anel de nível da FACEIT adaptado):

- SVG com `size + 8`, traço 2.5, trilho `white/8` e arco na cor da faixa (§2.5).
- `stroke-dasharray` proporcional ao progresso dentro da faixa e `stroke-linecap="round"`.
- Fica em volta do logo no ranking (40 → 48) e no cabeçalho do time.
- O número do Elo vem **ao lado**, nunca dentro do anel em tamanhos abaixo de 56px.

**`AvatarStack`:** `flex -space-x-2`, cada item com `ring-2 ring-surface-2`, e o excedente num círculo `+N` (`bg-surface-4 text-2xs font-semibold`).

### 5.6 MatchCard

**Variante `row`** (lista e resultados). Tem **dois layouts**, escolhidos por container query no wrapper
(`@container`), porque a faixa única da HLTV não cabe nos 328px de um celular de 360px (a coluna de hora não comporta
a pílula "AO VIVO", e cada nome ficaria com ~40px).

**Empilhada (container < 448px, padrão no celular)** — o padrão de Sofascore, FotMob e do app da HLTV, 64px:

```
 ┌───────┬──────────────────────────────────────┬─────┐
 │ 20:00 │ (logo 20) Fenix Gaming            13 │ MD1 │
 │  Sáb  │ (logo 20) Kraven Esports           9 │     │
 └───────┴──────────────────────────────────────┴─────┘
   3.5rem   nomes completos até ~200px              auto
```

**Faixa (container ≥ 448px, padrão HLTV)** — 56px:

```
 20:00 │      Fenix Gaming (FNX) [13–9] (KRV) Kraven Esports      │ MD1
 AO VIVO│            Nome A  logo  [ 1–0 ]  logo  Nome B            │ MD3
```

```tsx
<div className="@container">
  {/* empilhada */}
  <a className="grid min-h-16 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl bg-surface-2 px-3 py-2 shadow-card hover:bg-surface-3 active:bg-surface-3 @md:hidden">
    <span className="flex flex-col items-start gap-0.5 border-e border-line pe-2 text-xs tabular-nums text-fg-subtle">
      <time className="font-semibold text-fg-muted">20:00</time>Sáb          {/* ou <LiveDot /> + "Ao vivo" em text-2xs */}
    </span>
    <span className="grid gap-1">
      <span className="flex items-center gap-2"><TeamLogo size={20} /><span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-fg">Fenix Gaming</span><span className="w-[2ch] text-end font-score text-score-sm text-fg">13</span></span>
      <span className="flex items-center gap-2"><TeamLogo size={20} /><span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg-subtle">Kraven Esports</span><span className="w-[2ch] text-end font-score text-score-sm text-fg-subtle">9</span></span>
    </span>
    <MdChip>MD1</MdChip>
  </a>
  {/* faixa */}
  <a className="hidden h-14 grid-cols-[4.5rem_minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-surface-2 px-3 shadow-card hover:bg-surface-3 @md:grid">
    <time className="text-xs text-fg-subtle tabular-nums">20:00</time>          {/* ou StatusPill curto (cabe em 4.5rem) */}
    <span className="flex min-w-0 items-center justify-end gap-2 text-right">
      <span className="truncate text-[13px] font-semibold text-fg">Fenix Gaming</span>
      <TeamLogo size={24} />
    </span>
    <span className="flex items-center gap-1 font-score text-score-sm">
      <span className="min-w-[2ch] text-center text-fg">13</span><span className="text-fg-faint">–</span><span className="min-w-[2ch] text-center text-fg-subtle">9</span>
    </span>
    <span className="flex min-w-0 items-center gap-2">… time B …</span>
    <MdChip>MD1</MdChip>
  </a>
</div>
```

Os dois `<a>` são o mesmo link; o oculto sai da árvore de acessibilidade pelo `display: none`. Em listas longas
(mais de 50 linhas), renderize só um dos dois com `useContainerWidth()` para não dobrar o DOM.

- **Lista neutra.** O nome do vencedor fica em `font-semibold text-fg` e o do perdedor em `font-medium text-fg-subtle`.
  Os placares seguem as mesmas cores.
- **Com `perspective={teamId}`** (histórico do time e "Minhas partidas"), o layout passa a ser
  `[V|D|E|WO] [logo do adversário] vs Nome / meta [placar]`.
  - Chip de resultado: `size-7 rounded-md font-score text-sm` com `solid.win` ("V"), `bg-loss/20 text-loss-fg` ("D"),
    `tone.draw` ("E") ou `tone.neutral` ("WO").
  - Placar com o seu número primeiro, em `text-win-fg` ou `text-loss-fg`.
- **Lista agrupada.** Os cabeçalhos de data (`sticky top-(--sticky-top) z-(--z-sticky) bg-bg/90 backdrop-blur py-2
  text-overline uppercase text-fg-subtle`) dizem "Hoje", "Amanhã" ou "Sáb, 14/12".
- **Partida ao vivo.** Borda esquerda `shadow-[inset_2px_0_0_var(--color-live)]` e, na coluna de hora, o ponto com
  ping mais "Ao vivo" (empilhada) ou a `StatusPill` curta (faixa).

**Variante `card`** (Início, Minhas partidas, aba Partidas do campeonato):

```
 ┌───────────────────────────────────────────────────┐
 │ SUÍÇO · RODADA 3 (1-1) · MD1         [CHECK-IN]   │ overline + StatusPill
 │ (logo 32) Fenix Gaming      #4 · Elo 1.120  [13]  │ linha de time · h-11
 │ (logo 32) Kraven Esports    #9 · Elo 1.060  [ 9]  │
 │ ───────────────────────────────────────────────── │
 │ Sáb, 14/12 · 20:00      Check-in fecha em 12m 30s │ rodapé
 │ [============= FAZER CHECK-IN =============]      │ CTA (só se a ação for sua)
 └───────────────────────────────────────────────────┘
```

- **Overline.** `text-overline uppercase text-fg-subtle truncate`, no formato "{Estágio} · {rótulo da rodada} · MD{n}".
- **Linha de time.** `flex h-11 items-center gap-3`, com logo de 32, nome `text-[15px] font-semibold truncate` e meta
  `text-xs text-fg-subtle @max-md:hidden` (num card de 328px, posição e Elo tirariam ~90px do nome; no celular eles
  aparecem na sala da partida).
- **Caixa de placar.** `grid h-9 min-w-9 place-items-center rounded-lg px-1.5 font-score text-score-md`. Vencedor:
  `bg-surface-4 text-fg`. Perdedor: `text-fg-subtle ring-1 ring-inset ring-line`. Sem placar: "–" em `text-fg-faint`.
- **Seu time.** O card ganha a barra `<span aria-hidden className="absolute inset-y-4 left-0 w-[3px] rounded-r-full
  bg-brand" />` (elemento real: o `::before` é do spotlight), e o nome vem com o chip "Você" (`tone.brand`, `sm`).
- **Rodapé.** `mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-fg-muted`. À
  esquerda, data e hora. À direita, o `Countdown inline` (quando houver prazo) ou o link "Partida na GamersClub"
  (`ExternalLink size-3.5`, `target="_blank" rel="noopener noreferrer"`).
- **Estados.**
  - Ao vivo: `frame-live shadow-live`.
  - Em disputa: rodapé com `stripes-dispute`.
  - Pendência sua: variante Destaque do Card.
- **Interação.** O card inteiro leva à sala (`/partidas/:id`) pelo padrão *stretched link*: o título é o `<a>` e
  recebe `after:absolute after:inset-0`. Os botões internos ficam com `relative z-10`.

**Variante `bracket`**: §5.9. **Herói da sala**: Apêndice B.

### 5.7 Tabs e SegmentedControl

**Abas de página** (campeonato, time, perfil e admin no mobile):

```tsx
<div className="sticky top-(--header-total) z-(--z-sticky) bleed-x border-b border-line bg-bg/85 backdrop-blur-md">
  <div role="tablist" aria-label="Seções do campeonato"
       className="relative flex gap-1 overflow-x-auto scrollbar-none px-gutter [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-24px),transparent)]">
    <button role="tab" aria-selected="true" aria-controls="tab-visao"
      className="h-11 shrink-0 px-3 font-heading text-sm font-semibold tracking-[0.04em] text-fg-subtle aria-selected:text-fg hover:text-fg active:text-fg focus-visible:outline-offset-[-2px]">
      Visão geral
    </button>
    …
    {/* só transform: base de 100px, escalada para a largura da aba ativa */}
    <span aria-hidden className="absolute bottom-0 left-0 h-0.5 w-[100px] origin-left rounded-full bg-brand transition-transform duration-[280ms] ease-out-expo motion-reduce:transition-none"
          style={{ transform: `translateX(${left}px) scaleX(${width / 100})` }} />
  </div>
</div>
```

- **Indicador.** Barra de 2px âmbar, posicionada pela medida do botão ativo (`offsetLeft`/`offsetWidth`) e animada só
  com `transform` (regra 2 do §6.1).
- **Visibilidade.** A aba ativa recebe `scrollIntoView({ inline: 'center', block: 'nearest' })`.
- **Contagem.** Fica no próprio rótulo: "Partidas" + `<span class="ms-1 text-fg-subtle tabular-nums">12</span>`.
- **Abas que são rotas** (sub-rotas ou `?aba=`). Use `<nav aria-label>` com `NavLink` e `aria-current="page"`, não o
  `role="tab"`. Abas em memória usam `tablist`/`tab`/`tabpanel` com tabindex roving, setas ←/→ e Home/End.
- **Altura sticky.** Páginas com abas definem `style={{'--sticky-top': 'calc(var(--header-total) + 2.75rem)'}}`, para
  que os cabeçalhos internos grudem abaixo das abas.

**SegmentedControl** (Visual | Tabela, Rodadas | Chave, Superior | Inferior | Final, Geral | Temporada):

- Container: `inline-flex h-11 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-line pointer-fine:h-10`.
- Segmento: `relative h-9 min-w-16 rounded-lg px-3 text-[13px] font-semibold text-fg-subtle hover:text-fg active:text-fg
  pointer-fine:h-8 aria-checked:bg-surface-4 aria-checked:text-brand-soft
  aria-checked:shadow-[0_1px_0_rgb(255_255_255/0.06)_inset]`. No touch, o segmento de 36px vira alvo de 44px porque
  o container inteiro (44px) é clicável: o `p-1` do container é coberto por `after:absolute after:-inset-1` no
  segmento.
- Semântica: `role="radiogroup"` com `role="radio"`, setas ←/→. Em largura total no mobile: `flex w-full` e
  segmentos `flex-1`.

### 5.8 DataTable (tabela que vira cards)

**md+, `<table>` de verdade**, dentro de `@container rounded-2xl bg-surface-2 shadow-card` **sem `overflow`**.

> **Sticky e overflow não se misturam.** Qualquer `overflow` diferente de `visible` num ancestral transforma esse
> ancestral no contêiner de rolagem do `position: sticky`; como ele não rola na vertical, o `thead` nunca grudaria.
> Por isso a tabela padrão **não rola na horizontal**: as colunas `p2`/`p3` somem por container query antes de faltar
> espaço. Os cantos arredondados vêm de `[&_thead_th:first-child]:rounded-tl-2xl [&_thead_th:last-child]:rounded-tr-2xl`,
> já que não há `overflow-hidden` para recortá-los.
>
> Só tabelas que **precisam** rolar na horizontal (Swiss com R1…R5, comparativos do admin) usam
> `overflow-x-auto overscroll-x-contain`; nelas o `thead` **não** é sticky e a primeira coluna é.

- **`thead`.** `sticky top-(--sticky-top) z-(--z-sticky) bg-surface-3/95 backdrop-blur`. O `th` é `h-10 px-3
  text-left text-overline uppercase text-fg-subtle`. Colunas numéricas usam `text-right`.
- **Linhas.** `h-14 border-b border-line last:border-0 hover:bg-white/[0.03]`. O `td` é `px-3 text-sm`, e números
  levam `text-right tabular-nums` (ou `font-score` para Pts e Elo). Linhas clicáveis usam o *stretched link* no nome.
- **Primeira coluna (só em tabelas roláveis).** `sticky left-0 bg-surface-2` (sólido) mais a sombra
  `shadow-[1px_0_0_var(--color-line)]`, para continuar visível quando a tabela rola na horizontal.
- **Prioridade de colunas por container query.** `p1` aparece sempre. `p2` usa `hidden @2xl:table-cell` e `p3` usa
  `hidden @4xl:table-cell`.
- **Ordenação.** O `th` contém um `<button>` com `ArrowUpDown size-3.5` e `aria-sort` no `th`.
- **Abreviações.** Sempre com `<abbr title="Vitórias">V</abbr>`.

**< md, lista de cards.** A mesma config de colunas, com `mobile: 'primary' | 'trailing' | 'secondary' | 'hidden'`:

```
 ┌─────────────────────────────────────────────┐
 │ #3  (logo 40) Fenix Gaming          1.120   │ ← primary (esq.) · trailing (dir., font-score)
 │               FNX · 14V 6D · ▲2      Elo    │ ← secondary (text-xs text-fg-subtle)
 └─────────────────────────────────────────────┘
```

- **Linha.** `flex min-h-16 items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2.5 shadow-card`, com `space-y-2`
  entre linhas.
- **Renderização.** Escolha a forma com `useMediaQuery('(width >= 48rem)')`, para não duplicar DOM em listas grandes.
- **Paginação.** "Carregar mais" (`secondary md`, largura total) no mobile e paginação numérica no desktop. Comece
  com 20 linhas.

### 5.9 Bracket (eliminação simples e dupla)

O renderizador é próprio, **sem dependências**. Ele recebe `Match[]` do estágio, já com `round`, `position`, `side`,
`nextMatchId` e `loserNextMatchId`.

**Identificação e textos:**

- **Código da partida.** Cada partida do estágio recebe uma letra (A, B, … Z, AA…), na ordem `side → round →
  position`. É usada nos placeholders "Vencedor de C" e "Perdedor de F".
- **Nomes de rodada** (pela quantidade de partidas na rodada da chave superior). Use o rótulo longo e, abaixo de 360px
  de coluna, o curto.

  | Partidas na rodada | Longo | Curto |
  |---|---|---|
  | 1 | Final | Final |
  | 2 | Semifinal | Semi |
  | 4 | Quartas de final | Quartas |
  | 8 | Oitavas de final | Oitavas |
  | 16 | 16-avos de final | 16-avos |
  | outros | Rodada N | R{N} |

  Rodadas especiais: chave inferior "Inferior · Rodada N" / "Inf. R{N}"; "Grande final" / "GF"; "Grande final
  (reset)" / "Reset"; "Disputa de 3º lugar" / "3º lugar".
- **Vagas especiais.**
  - TBD: "Vencedor de C" em `italic text-fg-subtle`. Quando os dois candidatos são conhecidos, os logos deles aparecem
    a 40% de opacidade (decorativos, `aria-hidden`), como na HLTV.
  - Bye: "Sem adversário" em `italic text-fg-subtle` (é informação: `fg-faint` reprovaria com 2,7:1), com um círculo
    tracejado `size-5 rounded-full border border-dashed border-white/25` no lugar do logo.
  - W.O.: o chip `tone.neutral` "W.O." aparece no lugar do placar do perdedor.

#### Desktop e tablet (≥ 768px)

**Geometria:**

| Constante | Valor (3xl) | Descrição |
|---|---|---|
| `W` | 220 (240) | largura do card |
| `ROW` | 36 | altura de cada linha de time |
| `META` | 20 | faixa de meta acima do card |
| `CARD` | 72 | `2 × ROW` |
| `GAP_Y` | 20 | espaço vertical entre blocos |
| `SLOT` | 112 | `META + CARD + GAP_Y` |
| `GAP_X` | 56 | espaço entre colunas, onde passam os conectores |

```ts
// coluna c (0 = 1ª rodada), posição r na rodada
const x = (c: number) => c * (W + GAP_X)
const y = (c: number, r: number) => 2 ** c * SLOT * r + ((2 ** c - 1) * SLOT) / 2
// chave inferior: o fator dobra a cada 2 colunas (rodadas "minor" têm o mesmo nº de partidas da anterior)
const yLower = (c: number, r: number) => { const k = 2 ** Math.floor(c / 2); return k * SLOT * r + ((k - 1) * SLOT) / 2 }
const midY = (top: number) => top + META + CARD / 2
// conector em cotovelo (feeder → próxima): M x1+W y1 H xm V y2 H x2, com xm = x1 + W + GAP_X/2
```

- **Estrutura.** Viewport da chave `relative overflow-auto overscroll-contain
  max-h-[calc(100svh-var(--header-total)-7rem)] rounded-2xl bg-surface-1 ring-1 ring-inset ring-line`, e dentro dele
  um palco com `width`/`height` calculados e `p-6`. Os cards ficam em `position: absolute`. A altura máxima é o que faz
  o viewport rolar nos dois eixos, e é isso que permite aos cabeçalhos de rodada (`sticky top-0`) grudarem: sem ela,
  quem rolaria seria a página e os cabeçalhos sumiriam.
- **Conectores.** **Um único `<svg aria-hidden>`** por baixo dos cards, com `stroke rgb(255 255 255/.12)`,
  `stroke-width 2`, `fill none` e `stroke-linejoin round`. Rodadas sem convergência (minor da chave inferior) usam
  linha reta.
- **Destaque do caminho.**
  - Caminho já percorrido por um vencedor: `rgb(255 255 255/.24)`.
  - Caminho do **seu time** ou do time destacado: `var(--color-brand)` a 60%, com
    `filter: drop-shadow(0 0 6px rgb(255 178 26/.5))`.
- **Cabeçalho de rodada.** `sticky top-0 z-(--z-sticky) h-10 bg-bg/90 backdrop-blur`, uma por coluna e alinhada a
  `x(c)`: nome da rodada em `text-overline uppercase text-fg-muted`, mais o `MdChip` e a data
  (`text-2xs text-fg-subtle`).

**Bloco de partida** (faixa de meta + card):

```tsx
<div style={{ left: x, top: y, width: W }} className="absolute">
  <div className="flex h-5 items-center gap-1.5 px-1 text-2xs text-fg-subtle">
    <span className="rounded-sm bg-white/6 px-1 font-bold text-fg-muted">C</span>
    <StatusPill status={m.status} short className="h-4 px-1.5" />
    <span className="ms-auto tabular-nums">Sáb 20:00</span>
  </div>
  <a href={`#/partidas/${m.id}`} aria-label="Quartas de final, partida C: Fenix 2, Kraven 1, finalizada"
     className="block overflow-hidden rounded-xl bg-surface-2 shadow-card hover:shadow-card-hover">
    <TeamLine winner … />   {/* h-9: seed w-5 · logo 20 · nome truncate text-[13px] · placar w-8 */}
    <TeamLine className="border-t border-line" … />   {/* a divisória é borda (border-box), então CARD = 2 × 36 = 72 exatos */}
  </a>
</div>
```

> Não use um `<div className="h-px">` separado entre as linhas: ele somaria 1px ao card (73px) e desalinharia o
> `midY` dos conectores em meio pixel por rodada.

**`TeamLine`** é `flex h-9 items-center gap-2 px-2.5`, com `data-team-id`. Composição:

- seed: `w-5 text-3xs font-bold text-fg-subtle tabular-nums` ("#1");
- logo de 20px;
- nome: `flex-1 truncate text-[13px]`;
- placar: `grid h-6 w-8 place-items-center rounded-md font-score text-score-sm`.

Estados da linha:

| Linha | Fundo | Nome | Placar |
|---|---|---|---|
| Vencedora | `bg-surface-3` | `font-semibold text-fg` | `bg-brand/14 text-brand-soft` |
| Perdedora | `bg-surface-2` | `font-medium text-fg-subtle` | `text-fg-subtle` |
| Pendente | — | `text-fg` | "–" em `text-fg-faint` |

Status do card, na borda esquerda (`shadow-[inset_2px_0_0_…]`):

| Status | Borda |
|---|---|
| Ao vivo | `live`, mais a pílula com ping |
| Check-in ou aguardando confirmação | `brand` |
| Em disputa | `dispute`, mais `stripes-dispute` |
| Finalizada | sem borda |

**Destaque de time** (como o brackets-viewer): passar o mouse (desktop) ou tocar no logo (touch) define
`highlightTeamId`. As linhas desse time ganham `bg-brand/8 ring-1 ring-inset ring-brand/40`, o caminho dele acende no
SVG e os cards fora do caminho ficam a `opacity-60`. O filtro **"Meu time"** fixa o destaque e rola até a partida
atual. Com `Esc` ou um toque fora, o destaque sai.

**Dupla eliminação.** Chave superior em cima e chave inferior embaixo, cada uma com cabeçalho próprio de 44px
(`font-heading text-sm` mais o botão colapsar `ChevronDown`), separadas por 48px. A **Grande final** fica numa coluna
à direita das duas, centralizada verticalmente entre os dois alimentadores, com conectores vindos da final superior e
da final inferior. A partida de reset aparece com contorno tracejado (`outline-dashed outline-1 outline-white/20`) e o
rótulo "Só acontece se o time da chave inferior vencer". A disputa de 3º lugar fica abaixo da final, sem conectores.

**Navegação.**

- Drag-to-pan com o mouse (pointer events, cursor `grab`/`grabbing`). No touch, a rolagem é a nativa.
- Fade de 24px nas bordas do container.
- Botões flutuantes `size-9` "‹ ›" para pular de rodada.
- **"Tela cheia"** (`Maximize2`) abre um `<dialog>` `h-dvh w-screen` com zoom de 50%, 75% e 100%
  (`transform: scale()` com `transform-origin: 0 0`, ajustando o tamanho do container).

#### Mobile (< 768px)

**Modo "Rodadas" (padrão): seletor de rodada mais swipe com snap.**

```
 [ Superior | Inferior | Final ]          ← só na dupla eliminação (SegmentedControl, largura total)
 (Oitavas) (Quartas•) (Semi) (Final)      ← chips de rodada · ponto = rodada com o seu time
 ┌──────────────────────────────────┐┌──
 │ C · CHECK-IN · Sáb 20:00         ││ … ← a próxima coluna aparece 28px (indica swipe)
 │ #1 (logo) Fenix Gaming       –   ││
 │ #8 (logo) Kraven Esports     –   ││
 │ → Semifinal · partida F          ││
 └──────────────────────────────────┘└──
```

- **Chips de rodada.** `flex gap-2 overflow-x-auto scrollbar-none bleed-x px-gutter py-1`. Cada chip é `relative h-9
  rounded-full px-3 text-[13px] font-semibold bg-white/6 text-fg-muted active:bg-white/10 after:absolute
  after:-inset-y-1 after:inset-x-0` (alvo de 44px); o ativo é `bg-brand text-brand-ink`. Rodadas em que o seu time
  joga mostram o ponto `size-1.5 rounded-full bg-brand` (no chip ativo, `bg-brand-ink`).
- **Trilho.** `flex snap-x snap-mandatory gap-3 overflow-x-auto scrollbar-none overscroll-x-contain bleed-x
  px-gutter scroll-px-gutter`. Cada coluna é `w-[calc(100%-2.5rem)] shrink-0 snap-start space-y-3`, sem
  conectores.
- **Card de partida.** Largura total, com linhas `h-11`, para ficarem tocáveis. Embaixo, o destino: "→ Semifinal ·
  partida F" (`text-2xs text-fg-subtle`).
- **Sincronização.** Um `IntersectionObserver` (threshold .6) troca o chip ativo conforme a coluna visível. O toque no
  chip faz `column.scrollIntoView({ inline: 'start', behavior })`, com `behavior: 'auto'` quando o movimento está
  reduzido.
- **Coluna inicial.** A rodada do seu time ou, sem ela, a primeira rodada com partida não finalizada.

**Modo "Chave" (visão geral compacta)**, escolhido no SegmentedControl "Rodadas | Chave":

- usa o mesmo renderizador do desktop com `W = 88`, `ROW = 26` (logo de 16 + tag de 3–5 letras + placar), `META = 16`
  ("Sáb · MD3") e `GAP_X = 20`, e conectores de 1,5px;
- fica dentro de um container `max-h-[70svh] overflow-auto`;
- é o modelo de chave mobile da HLTV e da Liquipedia (88px).

**"Tela cheia"** está disponível também no mobile: é o renderizador de desktop com zoom. Nunca forçamos rotação.

**Acessibilidade.**

- **Ordem no DOM.** Rodada por rodada. Cada rodada é uma `<section aria-labelledby>` com `<ol>` de partidas.
- **Card da partida.** Tem `aria-label` completo, no formato "Quartas de final, partida C: Fenix Gaming 2, Kraven
  Esports 1, finalizada".
- **Elementos decorativos.** O SVG de conectores e os logos candidatos levam `aria-hidden`.

### 5.10 GroupTable, SwissBoard e GslGroup

**GroupTable (round robin):**

- **Colunas.** `# · Time · J · V · D · (E) · Pró · Contra · Saldo · Pts`.
  - `E` só aparece se houver empate no estágio.
  - Pró e Contra são **mapas** em MD3/MD5 e **rounds** em MD1 (`StandingRow.scoreFor/scoreAgainst`). O tooltip diz
    qual dos dois.
- **Mobile.** Só `# · Time · V · D · Saldo · Pts`. Pró e Contra aparecem a partir de `sm`, e J/E a partir de `md`.
  Cabeçalho `h-9 bg-surface-3` e linhas `h-10`.
- **Zona de classificação.** As linhas com `position ≤ advancePerGroup` ganham
  `shadow-[inset_3px_0_0_var(--color-win)] bg-win/[0.06]`. Depois da última vaga entra um divisor tracejado
  (`border-t border-dashed border-win/30`) com o rótulo "Classificação" em `text-2xs font-semibold text-win-fg`. É mais leve que a
  linha inteira pintada da GamersClub.
- **Seleção de grupo.** No mobile, chips de grupo (A, B, C, D). No lg+, grid de 2 colunas.
- **Jogos.** Abaixo de cada tabela vêm os jogos do grupo (`MatchCard row`), agrupados por rodada.

**SwissBoard**, com o toggle `SegmentedControl` "Visual | Tabela":

- **Visual** (adaptado da HLTV; cabe em 320px).
  - Grid: `grid grid-cols-5 gap-1.5` dentro de um `Card p-3`, uma coluna por rodada (R1…R5). Cada coluna tem pools
    por campanha, com rótulo `text-3xs font-bold text-fg-subtle tabular-nums` ("1-0", "0-1").
  - Tile: `flex h-[30px] items-center justify-center gap-1 rounded-sm bg-surface-3`, com dois círculos `size-[22px]`
    (`size-5` abaixo de 360px) e logo de 16px dentro.
  - Círculo vencedor: `bg-win/20 ring-2 ring-win` (o anel verde mede 7,2:1 sobre surface-3). Perdedor: sem anel e
    logo em `grayscale opacity-45`. Pendente: os dois com `ring-1 ring-white/15`. Ao vivo: tile com `ring-1 ring-live`
    e o ponto com ping no canto. Assim o resultado se lê por **forma e saturação**, não só pelo tom de verde (a tinta
    de 25% da versão anterior media 1,6:1 e falhava no WCAG 1.4.11).
  - Tocar no tile abre a partida. O tile é um `<a>` com `aria-label` completo ("Rodada 3, Fenix 13 a 9 Kraven").
  - No md+, as colunas ficam com 140px e os tiles com `h-10`, logo de 20 e a tag do time.
  - Abaixo do grid (mobile) ou como 6ª coluna (md+) ficam **Classificados** (`bg-win/10 ring-1 ring-win/30`) e
    **Eliminados** (`bg-loss/10 ring-1 ring-loss/30`). Cada linha mostra logo, tag e recorde "3-1" em `font-score`.
- **Tabela** (padrão Liquipedia).
  - Colunas: `# · Time · V-D · Saldo · BH* · R1…R5`.
  - Cada célula de rodada tem o chip V/D (`size-5 rounded-sm text-3xs font-bold`, `solid.win` ou `bg-loss/20
    text-loss-fg`), o logo do adversário (16) e o placar (`text-2xs`).
  - Status da linha: classificado (barra `win` + `bg-win/[0.06]`), eliminado (barra `loss` + texto `fg-subtle`),
    vivo (neutro).
  - No mobile, a coluna Time fica sticky e R1…R5 rolam na horizontal.
  - \*BH (Buchholz) só aparece se `computeStandings` o calcular.

**GslGroup (grupo de 4):**

- **Card por grupo.** Grid `grid-cols-1 lg:grid-cols-2 3xl:grid-cols-4 gap-4`. Cada card tem título "Grupo A"
  (`text-h3`), mini-classificação de 1º a 4º (1º e 2º com a tag "Classificado") e as 5 partidas.
- **Desktop.** Mini-chave em 3 colunas com o renderizador do §5.9 (`W = 180`): Abertura A (1×4) e Abertura B (2×3) →
  Vencedores e Eliminação → Decisiva. Um GSL de 4 é uma dupla eliminação de 4 **sem grande final**.
- **Mobile.** Lista vertical por fase, com rótulos `text-overline uppercase` ("Abertura", "Vencedores",
  "Eliminação", "Decisiva").

### 5.11 StageStepper

Mostra o ciclo do campeonato: **Inscrições → {estágios em ordem} → Campeão**. É a ideia do VALORANT Esports.

```
 (v)━━━━━━(v)━━━━━━(●)───────( )───────( )
 Inscrições  Check-in  AGORA        Playoffs   Final
 até 12/12   14/12     Fase suíça   21/12      22/12
```

- **Estrutura.** `<ol class="flex overflow-x-auto scrollbar-none snap-x">`, com itens `min-w-[8.5rem] snap-start` e
  conectores `h-0.5 flex-1` entre os pontos.
- **Etapa concluída.** Ponto `size-4 rounded-full bg-brand` com `Check size-2.5 text-brand-ink`, linha anterior
  `bg-brand` e rótulo `text-fg-muted`.
- **Etapa atual.** `aria-current="step"`. Anel `size-5 rounded-full ring-2 ring-brand` com miolo `size-2 bg-brand`, o
  overline "AGORA" em `text-overline text-brand`, o nome em `text-sm font-semibold text-fg` e o bloco com
  `rounded-xl bg-brand/8 px-3 py-2`. A etapa atual rola até o centro ao montar.
- **Etapa futura.** Ponto vazado `size-3 rounded-full ring-1 ring-white/20`, rótulo `text-fg-subtle` e data em
  `text-2xs`.
- **Variante vertical** (aba Visão geral, coluna de detalhes): linha `border-s border-line`, com bloco de data à
  esquerda ("DEZ" em `text-2xs font-semibold uppercase text-brand` e "14" em `font-score text-2xl`) e as etapas "Inscrições
  encerram", "Check-in", "Início" e "Final". É o padrão da Challengermode.
- **Variante wizard** (construtor admin, 5 etapas). Círculos numerados `size-8` (concluída `bg-brand
  text-brand-ink`, atual `ring-2 ring-brand text-brand`, futura `ring-1 ring-white/20 text-fg-subtle`). No mobile, vira
  "Etapa 2 de 5 · Inscrições e regras" com uma barra `h-1 rounded-full bg-white/8` preenchida em `bg-brand`.

### 5.12 Countdown

Para check-in, início de partida, prazo de confirmação e encerramento de inscrições.

| Variante | Visual |
|---|---|
| `inline` | "Check-in fecha em **12m 30s**": o número em `font-score text-[15px]` |
| `block` | Grade `grid grid-cols-4 divide-x divide-line rounded-2xl bg-surface-2 shadow-card`. Cada célula tem `py-3 text-center`, o número em `font-score text-score-lg` e o rótulo em `text-2xs font-semibold uppercase tracking-[0.12em] text-fg-subtle` (DIAS · H · MIN · S). Sem dias restantes, viram 3 colunas. |
| `ring` | SVG circular de 44px (traço 3, trilho `white/8`, arco `pending`, que segue a escala de cor abaixo) com o tempo `font-score text-xs` no centro. Usado na auto-confirmação do placar, que tem prazo de 60 min por padrão. O arco é âmbar e não verde: é um prazo que depende de você, não uma vitória. |

- **Formato do tempo.**

  | Restante | Formato |
  |---|---|
  | ≥ 1 dia | "2d 04h" |
  | ≥ 1h | "3h 12m" |
  | < 1h | "12m 30s" |
  | < 1min | "45s" |
  | encerrado | "Encerrado" |
- **Escala de cor.**
  - Normal: `text-fg`.
  - ≤ 10 min: `text-brand`.
  - ≤ 2 min: `text-live-fg`, com `animate-urgent`. Esse pulso é desligado com movimento reduzido.
- **Relógio único.** `useNow(1000)` lê um store com **um único** `setInterval`, pausado quando a aba está oculta
  (`visibilitychange`). Nunca crie um intervalo por componente. O mesmo relógio dispara o `processDeadlines()` do SPEC a
  cada minuto.
- **A11y.** `role="timer"` com `aria-live="off"`, porque anunciar a cada segundo seria ruído. Uma região
  `sr-only aria-live="polite"` anuncia só os marcos: 10 min, 5 min, 1 min e "Check-in encerrado".

### 5.13 Drawer (menu hambúrguer)

```tsx
<dialog id="app-drawer" ref={ref} className="drawer" aria-labelledby="drawer-title" closedby="any" onClose={…}>
  <div className="flex h-full flex-col">
    <h2 id="drawer-title" className="sr-only">Menu</h2>
    <header className="relative border-b border-line px-4 pb-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <IconButton autoFocus aria-label="Fechar menu" className="absolute right-2 top-[calc(env(safe-area-inset-top)+0.25rem)]"><X /></IconButton>
      <UserCard />   {/* avatar 48 · nick · TAG · chip Elo · chip GC · "Ver perfil" */}
    </header>
    <nav aria-label="Menu" className="flex-1 overflow-y-auto overscroll-contain px-3 py-2">
      {/* grupos: rótulo px-3 pt-5 pb-2 text-overline uppercase text-fg-subtle */}
      {/* item: relative flex h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-fg-muted
               hover:bg-white/5 hover:text-fg aria-[current=page]:bg-brand/10 aria-[current=page]:text-fg
               aria-[current=page]:before:absolute aria-[current=page]:before:left-0 aria-[current=page]:before:h-6
               aria-[current=page]:before:w-1 aria-[current=page]:before:rounded-r-full aria-[current=page]:before:bg-brand */}
    </nav>
    <footer className="border-t border-line px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      {/* Instalar app · Trocar conta (demo) · Sair · versão */}
    </footer>
  </div>
</dialog>
```

- **Abertura.** `dialog.showModal()`. O botão do header recebe `aria-expanded`, que sincroniza com o evento `close`.
- **Formas de fechar.**
  - Esc (nativo).
  - Toque no scrim. Use `closedby="any"` onde houver suporte e, como fallback, um `onClick` que confere
    `e.target === dialog`.
  - Botão X.
  - Toque num item: navega e fecha.
  - **Arrastar para a esquerda**, com pointer events. Durante o arrasto, aplique `translate` diretamente. Fecha se o
    deslocamento passar de 30% da largura ou a velocidade passar de 0,5px/ms; caso contrário, volta em 200ms.
  - **Botão voltar do Android.** Ao abrir, faça `history.pushState({ drawer: true }, '')`; o `popstate` fecha o
    drawer. Se ele for fechado de outra forma com esse estado ativo, chame `history.back()`.
- **Foco.** O foco inicial vai para o X (`autoFocus`). Ao fechar, ele volta ao hambúrguer, comportamento nativo do
  `<dialog>`, que deve ser conferido no Safari. O `showModal()` deixa o resto da página inerte.
- **Scroll do fundo.** Fica travado por `html:has(dialog[open]) { overflow: hidden }`.
- **Medidas.** Largura `min(86vw, 20rem)`, ou seja, 310px num celular de 360px. Fundo `surface-1`, cantos direitos de
  16px e scrim `bg-scrim` com blur de 2px. A entrada leva 280ms com `ease-drawer`, e a saída 200ms com `ease-accel`
  (cada estado do `<dialog>` declara a própria transição, §2.15).
- **Itens no touch.** `active:bg-white/8` em todo item; o item ativo mantém a barra âmbar de 4px à esquerda e o fundo
  `bg-brand/10`. Badges alinhados à direita (`ms-auto`), com `--badge-ring: var(--color-surface-1)`.
- **Grupo Admin.** É um `<details open>` com `summary` estilizado: `[&::-webkit-details-marker]:hidden` e chevron com
  `group-open:rotate-180`. O estado aberto ou fechado fica salvo em `localStorage`.

### 5.14 Modal / BottomSheet (`ResponsiveSheet`)

É **um único componente**, montado sobre `<dialog class="sheet">`. Abaixo de 768px ele é **bottom sheet**; a partir
de 768px é **modal centralizado**. A CSS está na §2.15.

| Tamanho | `--sheet-max` (desktop) | Uso |
|---|---|---|
| `sm` | 24rem | Confirmações ("Fazer check-in?", "Sair do time?") |
| `md` | 30rem | Informar ou contestar placar, convidar jogador, filtros |
| `lg` | 40rem | Inscrição, decisão de disputa (admin) |
| `xl` | 50rem | Chave em tela cheia (no mobile vira `h-dvh`), comparativo de reportes |

```tsx
<dialog className="sheet" style={{ '--sheet-max': '30rem' }} aria-labelledby="sheet-title" aria-describedby="sheet-desc">
  <div className="flex max-h-[inherit] flex-col">
    <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-white/20 md:hidden" />   {/* alça */}
    <header className="flex items-start gap-3 px-5 pb-3 pt-4">
      <div className="min-w-0 flex-1">
        <h2 id="sheet-title" className="text-h3">Informar placar</h2>
        <p id="sheet-desc" className="mt-0.5 text-sm text-fg-muted">Copa Arena · Quartas · MD3</p>
      </div>
      <IconButton aria-label="Fechar" className="-mr-2 -mt-1"><X /></IconButton>
    </header>
    <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">…</div>
    <footer className="grid gap-2 border-t border-line bg-surface-3 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:flex md:justify-end md:pb-4">
      <Button variant="ghost">Cancelar</Button>
      <Button variant="primary" size="lg">Enviar placar</Button>
    </footer>
  </div>
</dialog>
```

- **Arrastar para fechar** (só no mobile): pela alça ou pelo header, e só quando o corpo está com `scrollTop === 0`.
  Fecha com deslocamento acima de 25% da altura ou velocidade acima de 0,5px/ms.
- **Fechamento leve** (Esc e scrim) está sempre ativo, **exceto** quando o formulário tem alterações. Nesse caso
  aparece "Descartar alterações?", um `sm` com as opções "Continuar editando" e "Descartar".
- **Confirmação destrutiva.** No topo, ícone num squircle `size-12 rounded-2xl` com `tone.loss`, depois título e
  descrição com a consequência ("A partida será dada como W.O. para FNX. Essa ação fica no log de auditoria."). O
  botão `danger` diz o verbo, nunca "OK". Em admin, quando há motivo (arquivar campeonato), o `textarea` é obrigatório.
- **Erros** ficam dentro do sheet: `role="alert"`, `text-[13px] text-loss-fg` e `CircleAlert`. Toast não é usado aqui
  (§2.12).
- **Foco.** O foco inicial vai para o primeiro campo, ou para o botão menos destrutivo nas confirmações.

### 5.15 Toast

Os tipos seguem o store do SPEC: `success | error | info | warning`.

```tsx
{/* a posição vertical vem da classe .toast-region (§2.15): acima da nav e, se houver, acima do CTA fixo */}
<div aria-live="polite" className="toast-region pointer-events-none fixed inset-x-3 z-(--z-toast) flex flex-col gap-2 md:inset-x-auto md:right-6 md:w-96">
  <div role={kind === 'error' ? 'alert' : 'status'}
       className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl bg-surface-3 p-3 pl-4 shadow-raised animate-fade-up before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-success">
    <CircleCheck className="mt-0.5 size-5 shrink-0 text-success-fg" aria-hidden />
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold">Check-in feito</p>
      <p className="text-[13px] text-fg-muted">Aguardando o check-in do Kraven Esports.</p>
    </div>
    <IconButton size="sm" aria-label="Dispensar"><X /></IconButton>
  </div>
</div>
```

| Tipo | Barra e ícone | Duração |
|---|---|---|
| `success` | `success` · `CircleCheck` | 4s |
| `info` | `info` · `Info` | 4s |
| `warning` | `pending` · `TriangleAlert` | 6s |
| `error` | `loss` · `CircleX` (`role="alert"`) | 8s |

- **Pilha.** No máximo 3 toasts, com o mais novo embaixo, perto do polegar.
- **Pausa.** O tempo para com hover, com foco e com a aba oculta.
- **Dispensar.** Arrastando na horizontal (deslocamento acima de 80px) no touch, ou pelo botão X.
- **Ação opcional.** Um botão `link` ("Ver partida", "Desfazer").
- **Animação.** Entra com `fade-up` (240–320ms) e sai com `opacity` mais `scale(.98)` em 160ms.
- **Mobile.** Fica acima da bottom nav e, numa página com CTA fixo, acima do CTA (`.toast-region`, §2.15): toast e
  CTA nunca se sobrepõem. Com o teclado aberto, a região sobe junto com a viewport. O `ReloadPrompt` (§8.8) usa a
  mesma região.

### 5.16 EmptyState

- **Estrutura.** `flex flex-col items-center text-center px-6 py-12`. Variante `inline`, dentro de card:
  `py-8 md:flex-row md:text-left md:gap-4`.
- **Ícone.** Squircle `grid size-14 place-items-center rounded-2xl bg-white/5 ring-1 ring-inset ring-line`, com ícone
  de 24px em `text-fg-subtle` (ou `text-brand` quando o estado convida a uma ação). Quando há CTA, o squircle fica
  sobre um halo `absolute size-32 rounded-full bg-[radial-gradient(closest-side,rgb(255_178_26/0.12),transparent)]`,
  centralizado atrás dele: é o "convite" visual, sem ilustração.
- **Texto.** Título `mt-4 text-base font-semibold`, descrição `mt-1 max-w-[36ch] text-sm text-fg-muted`.
- **Ações.** CTA `mt-5` (`primary md`, ou `secondary` se a tela já tiver um primário), mais um secundário opcional.
- **Ilustração.** Não usamos: o tom é sóbrio. Em estados de página inteira (404, sem time), a mira do logo (§2.16) a
  6% atrás do bloco é o único elemento decorativo.

| Contexto | Ícone | Título | Descrição | CTA |
|---|---|---|---|---|
| Minhas partidas, sem time | `Swords` | Você ainda não tem partidas | Entre em um time ou crie o seu para disputar campeonatos. | Criar time · Ver free agents |
| Minhas partidas, com time | `CalendarClock` | Nenhuma partida marcada | Inscreva seu time num campeonato com inscrições abertas. | Ver campeonatos |
| Campeonatos com filtro vazio | `Trophy` | Nenhum campeonato aqui | Tente outro filtro ou volte mais tarde. | Limpar filtros |
| Notificações | `BellOff` | Tudo em dia | Avisaremos sobre check-in, placares e convites. | — |
| Free agents | `UserSearch` | Ninguém no mural agora | Publique seu anúncio para ser encontrado. | Publicar anúncio |
| Títulos do time | `Trophy` | Ainda sem títulos | O primeiro troféu do time aparece aqui. | — |
| Histórico › Arquivadas | `Archive` | Nenhuma competição arquivada | Campeonatos apagados pelo admin aparecem aqui. | — |
| Busca | `SearchX` | Nada encontrado para "{termo}" | Confira a grafia ou busque pela tag do time. | Limpar busca |
| Admin › Disputas | `Gavel` | Nenhuma disputa aberta | Todas as partidas foram confirmadas. | — |
| 404 | `MapPinOff` | Página não encontrada | Esse link pode ter mudado ou expirado. | Ir para o início |

### 5.17 Skeleton

- **Quando usar.** Os dados vêm do Zustand e são **síncronos**, então o skeleton só aparece no `Suspense` das rotas
  `lazy` (download do chunk) e em imagens externas. Ele só é exibido **depois de 300ms**, com um `useDelayedFlag`:
  abaixo de cerca de 1s a NN/g não recomenda indicador.
- **Base.** `.skeleton` (§2.15), com shimmer de 1,2s que fica estático com movimento reduzido.
- **Presets** com a geometria do conteúdo final:

  | Preset | Medidas |
  |---|---|
  | `SkeletonMatchRow` | `h-16 rounded-xl @md:h-14` (empilhada no celular, faixa no largo, §5.6) |
  | `SkeletonMatchCard` | `h-[148px] rounded-2xl` |
  | `SkeletonRankingRow` | `h-16 rounded-2xl` |
  | `SkeletonCircle` | `size-16 rounded-full` |
  | `SkeletonText` | `h-3 rounded` com larguras de 60%, 40% e 80% |
  | `PageSkeleton` | título `h-8 w-48` + 3 cards |
- **A11y.** O container recebe `aria-busy="true"` e um `<span class="sr-only">Carregando…</span>`.
- **Nunca** faça skeleton só da moldura (header e rodapé) com o meio vazio.
- **Botões e módulos isolados** usam spinner `Loader2 size-4 animate-spin`, não skeleton.

### 5.18 Carrossel "Suas partidas" (círculos)

É o carrossel de próximas partidas com bordas coloridas pelo estado ou resultado, como no layout de referência do
usuário.

```
 ▌SUAS PARTIDAS                                         Ver todas ›
  ((KRV))    ((NOX))    ((VTR))   │  ((ABC))   ((ZED))   ((… ← fade na borda (indica rolagem)
  vs KRV     vs NOX     vs VTR    │  vs ABC    vs ZED
  Check-in   Sáb 18:00  Dom 21:00 │  13–9      0–2
  ↑ âmbar→chama ↑ âmbar  ↑ cinza  ↑ divisor   ↑ verde   ↑ vermelho
    (estático)   (a próxima) (as demais)
```

- **Trilho.** `<ul class="bleed-x flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain
  scrollbar-none px-gutter scroll-px-gutter pt-1 pb-2">`, com
  `[mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-28px),transparent)]`. A altura total fica
  **abaixo de 120px** no celular, para não "sequestrar" o scroll vertical (Baymard).
- **Item.** `<li class="w-[72px] shrink-0 snap-start md:w-[88px]">` com link `flex flex-col items-center gap-1.5
  rounded-2xl active:scale-[0.96] transition-transform duration-100`.
- **Anel.** `relative grid size-16 place-items-center rounded-full p-[3px] md:size-20` com o fundo do estado. Por
  dentro: `grid size-full place-items-center rounded-full bg-surface-2 ring-2 ring-bg`, com o logo do adversário
  recortado em círculo (`size-[50px] rounded-full overflow-hidden md:size-16`).
- **Legenda.** Linha 1: `w-full truncate text-center text-xs font-semibold` ("vs KRV"). Linha 2: `text-2xs
  text-fg-subtle tabular-nums` ("Hoje 20:00" ou o placar, em `win-fg`/`loss-fg`). Em `fg-subtle` a 11px, a legenda
  mede 5,8:1.

| Estado | Fundo do anel |
|---|---|
| **A próxima** partida agendada (só uma) | `bg-brand` (âmbar = "o seu próximo compromisso") |
| Demais agendadas | `bg-white/25` (neutro: a hierarquia mostra qual é a próxima sem pintar a fileira toda de âmbar) |
| Check-in aberto | `bg-[conic-gradient(var(--color-brand),var(--color-flame),var(--color-brand))]` **estático**. O giro é exclusivo do botão central (§4.2): com os dois girando, a tela teria duas animações de destaque |
| Pronta | `bg-info` |
| Ao vivo | `bg-[conic-gradient(var(--color-live),var(--color-flame),var(--color-live))]` com a pílula `absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-4 rounded-full bg-live-solid px-1.5 text-3xs font-bold uppercase text-white` "Ao vivo". O gradiente com laranja separa o "ao vivo" da **derrota** (`live` × `loss` = 1,02:1, §2.4) |
| Confirme o placar (sua ação) | `bg-pending`, com um ponto `size-3 rounded-full bg-danger ring-2 ring-bg` no canto superior direito |
| Aguardando o adversário confirmar | `bg-pending/40` |
| Em disputa | `bg-dispute` com o ícone `Gavel` (`size-3.5`) num círculo `size-5 bg-surface-4 ring-2 ring-bg` no canto |
| Vitória | `bg-win` |
| Derrota | `bg-loss` |
| W.O. ou cancelada | tracejado: `bg-[repeating-conic-gradient(var(--color-neutral)_0_10deg,transparent_10deg_20deg)]` |
| A definir (TBD) | o mesmo tracejado, com "?" em `font-score text-lg text-fg-subtle` no lugar do logo |

- **Ordem.** Primeiro as que pedem ação ou estão ao vivo, depois as próximas por data. Em seguida vem um divisor
  `w-px self-stretch bg-line mx-1` (com o texto `sr-only` "Resultados recentes") e os 3 últimos resultados, do mais
  recente para o mais antigo.
- **A11y.** `<section aria-labelledby="suas-partidas">`. Cada link tem `aria-label` completo, por exemplo "Kraven
  Esports, hoje às 20:00, check-in aberto" ou "Vitória contra ABC Gaming, 13 a 9".
- **Desktop (`pointer-fine`).** Setas `size-9 rounded-full bg-surface-4/90 shadow-raised` aparecem nas bordas no
  hover e fazem `scrollBy({ left: ±0.85 * width, behavior })`. O `::scroll-button()` não é usado: só existe no
  Chrome 135+.

### 5.19 Calendário (mensal com etiquetas e agenda)

Aparece na Início (bloco "Agenda") e em Minhas partidas (aba "Calendário"). Os eventos são derivados dos dados:

| Evento | Origem | Visível para |
|---|---|---|
| Suas partidas | `scheduledAt` | todos |
| Janela de check-in | abertura e fechamento | todos |
| Fim das inscrições | `registrationClosesAt` | todos |
| Início de campeonato | `startsAt` | todos |
| Finais | rodada final | todos |
| Prazos de admin | — | só admin |

**Cabeçalho.** Tudo numa linha só não cabe em 328px (mês ~110px + segmentado ~136px + setas 88px + "Hoje" ~56px
= ~414px). Por isso:

- **< md, duas linhas.** Linha 1: `flex items-center gap-1` com o mês ("Dezembro 2026", `font-heading text-base
  flex-1 truncate`) e os botões `ChevronLeft`/`ChevronRight` (`size-11`). Linha 2: `mt-2 flex items-center gap-2` com o
  SegmentedControl "Semana | Mês" em `flex-1` (segmentos `flex-1`) e o botão "Hoje" (`secondary sm`).
- **md+, uma linha.** `flex items-center gap-2`: mês, `ms-auto`, segmentado, setas e "Hoje".

**Faixa semanal** (padrão no mobile): a semana inteira **sempre visível**, sem rolagem lateral dentro da semana.

- Trilho: `grid grid-cols-7 gap-1 xs:gap-1.5`. Cada dia ocupa 1/7 da largura (~43px a 360px, ~37px a 320px). A troca
  de semana é pelas setas do cabeçalho ou por swipe horizontal (um trilho de páginas `snap-x snap-mandatory`, uma
  semana por página, com `scrollIntoView` ao tocar nas setas).
- Dia: `relative flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl bg-surface-2 active:bg-surface-3`,
  com o dia da semana em `text-2xs font-semibold uppercase text-fg-subtle` ("SÁB") e o número em `font-score text-lg`.
  A altura de 64px compensa a largura (o alvo fica ≥ 37 × 64px, acima dos 24px do AA).
- Hoje: `ring-1 ring-inset ring-brand/50`. Selecionado: `bg-brand text-brand-ink`, com o dia da semana em
  `text-brand-ink/70` (5,1:1).
- Dias com evento ganham o ponto `size-1 rounded-full`, na cor do tom mais importante do dia (ação > ao vivo > partida).

**Grade mensal:**

- Estrutura: `grid grid-cols-7 gap-1 sm:gap-1.5`, com o cabeçalho "dom seg ter qua qui sex sáb" (`h-8 text-center
  text-2xs font-semibold uppercase text-fg-subtle`). A semana começa no domingo.
- **Célula no mobile.** `aspect-square min-h-11 rounded-xl flex flex-col items-center justify-center gap-1
  text-[13px] tabular-nums active:bg-surface-3`, com até 3 pontos `size-1.5 rounded-full` nas cores dos tons. Dias
  fora do mês ficam em `text-fg-faint` (tratados como desabilitados, sem eventos). Hoje e selecionado seguem a faixa
  semanal.
- **Célula no md+.** `min-h-28 rounded-xl bg-surface-2 p-2 text-left hover:bg-surface-3 2xl:min-h-32`. O número vem
  no topo (`text-xs font-semibold`), seguido de até 3 `Tag sm` truncadas (tons da §2.6) e de "+2" (`text-2xs
  text-fg-subtle`).
- **A11y.** Cada dia é um `<button>` com `aria-label="sábado, 14 de dezembro, 2 eventos"` e `aria-pressed` no
  selecionado. As setas do teclado movem o foco entre os dias (roving tabindex).

**Agenda** (lista do dia ou da semana selecionada): cards de evento agrupados por dia, com cabeçalho sticky.

```
 ┌──────┬───────────────────────────────────────────┐
 │ DEZ  │ Copa Arena #4 · Quartas de final          │ título (link)
 │  14  │ 20:00 · MD3 · vs Kraven Esports            │ meta
 │ SÁB  │ [Partida] [Check-in 19:30]                 │ etiquetas
 └──────┴───────────────────────────────────────────┘
```

- **Card.** `relative flex gap-3 rounded-2xl bg-surface-2 p-4 shadow-card active:bg-surface-3`, com uma barra de
  3px na cor do tom do evento principal (`<span aria-hidden className="absolute inset-y-3 left-0 w-[3px]
  rounded-r-full bg-info" />`): é a "etiqueta colorida" que se lê de longe na lista, reforçada pelas Tags.
- **Bloco de data.** `w-14 shrink-0 rounded-xl bg-surface-3 py-2 text-center`, com o mês em `text-2xs font-semibold
  uppercase tracking-[0.12em] text-brand`, o dia em `font-score text-2xl` e o dia da semana em `text-2xs
  text-fg-subtle`.
- **Conteúdo.** Título `text-[15px] font-semibold`, meta `text-[13px] text-fg-muted` e etiquetas `mt-2 flex
  flex-wrap gap-1.5`.
- **Layout.** No mobile, grade (ou faixa) em cima e agenda embaixo. No lg+, `grid lg:grid-cols-[minmax(0,1fr)_22rem]
  gap-6`.

### 5.20 Timeline

**Variante `titles`** (títulos do time em ordem cronológica e Hall da Fama):

```tsx
<ol className="relative ms-3 border-s border-line">
  <li className="sticky top-(--sticky-top) z-(--z-sticky) -ms-3 bg-bg/90 py-2 ps-3 text-overline uppercase text-fg-subtle backdrop-blur">2026</li>
  <li className="relative pb-6 ps-6 last:pb-0">
    <span aria-hidden className="absolute -start-[9px] top-1 grid size-[18px] place-items-center rounded-full bg-gold text-gold-ink ring-4 ring-bg"><Trophy className="size-2.5" /></span>
    <div className="flex flex-wrap items-center gap-2"><PlacementPill place={1} /><a className="text-[15px] font-semibold hover:underline">Copa Arena #4</a></div>
    <p className="mt-1 text-[13px] text-fg-muted">Temporada 2026 · Suíço → Playoffs · 16 times</p>
    <p className="mt-0.5 text-xs text-fg-subtle"><time>14 dez 2026</time> · Final: 2–1 vs KRV · +1.000 pts</p>
  </li>
</ol>
```

- **Marcadores.** 1º: `bg-gold` + `Trophy`. 2º: `bg-silver text-silver-ink` + `Medal`. 3º/4º: `bg-bronze
  text-bronze-ink` + `Medal`. Demais colocações: `bg-surface-4` com um ponto.
- **Ordem.** Por padrão, **a mais recente primeiro**, com cabeçalhos de ano sticky (padrão Liquipedia). Um botão
  `ghost sm` ("Mais antigas primeiro", ícone `ArrowUpDown`) inverte a ordem.

**Variante `events`** (linha do tempo da sala da partida):

- Itens compactos: hora `w-12 text-2xs tabular-nums text-fg-subtle`, ponto `size-2 rounded-full` no tom do evento e
  texto `text-sm` ("**Capitão FNX** fez check-in").
- Tons por evento: `checked_in` brand · `reported` pending · `confirmed` / `finished` / `dispute_resolved` success ·
  `contested` / `dispute_opened` dispute · `walkover` neutral · `rescheduled` info · `admin_override` admin.

**Histórico de partidas do time.** É `MatchCard row` com `perspective` e cabeçalhos de mês ("Dezembro 2026"), que
também segue a ordem cronológica.

### 5.21 StatCard / KPI, FormTracker e Sparkline

```
 ┌──────────────────────────┐
 │ ELO                 [ ↗ ]│ overline + ícone num squircle size-8
 │ 1.120                    │ font-score text-stat
 │ [▲ 24]  vs. snapshot ant.│ delta + nota
 │ ╱╲__╱‾‾╲_╱‾              │ sparkline h-8 (opcional)
 └──────────────────────────┘
```

- **Card.** `@container/card relative rounded-2xl bg-surface-2 p-4 shadow-card`.
- **Valor.** `mt-2 font-score text-stat`, que sobe para 36px com `@[220px]/card:text-4xl`.
- **Delta.** `Tag sm`: `tone.win` + `TrendingUp`, `tone.loss` + `TrendingDown` ou `tone.neutral` ("–").
- **Grid.** `grid grid-cols-2 gap-3 @3xl/main:grid-cols-4`. Exemplos: Elo, Posição, V-D, Win rate, Títulos, Pontos.
- **Contagem animada.** O número sobe até o valor em 600ms (`ease-out`, via `requestAnimationFrame`). Com movimento
  reduzido, aparece direto. A formatação é `Intl.NumberFormat('pt-BR')`.
- **Sparkline.** SVG próprio (sem Recharts): `polyline` com `stroke var(--color-brand)` e `stroke-width 1.5`, área com
  `linearGradient` âmbar de 25% a 0%, e um ponto de 3px no último valor. Leva `aria-hidden`, e o valor vai no texto.
- **FormTracker (5 jogos).** `flex gap-1` com quadrados `grid size-6 place-items-center rounded-md text-3xs
  font-bold`: V em `solid.win`, D em `bg-loss/20 text-loss-fg`, WO em `tone.neutral`. O texto acessível fica num
  `sr-only` ("Últimas 5: vitória, vitória, derrota, vitória, derrota").
- **Barra de forma (até 20 jogos).** `flex h-2 w-full gap-px overflow-hidden rounded-full`, com segmentos `flex-1` em
  `bg-win`, `bg-loss` ou `bg-neutral`. Cada segmento tem tooltip "vs KRV · 13–9 · 12/12".

### 5.22 InstallPrompt (PWA)

O código de suporte (`install.ts`, `useInstallPrompt`, `ReloadPrompt`) está na §8.

| Ponto de entrada | Quando aparece | Visual |
|---|---|---|
| Item "Instalar app" no drawer e na sidebar | `canPrompt` ou (`isIOS && !standalone`) | Item `h-12` com `Download` em `text-brand-soft`. Some em `standalone:hidden`. |
| Card na Início | A partir da 2ª visita **ou** depois de entrar num time; dispensa guardada por 14 dias (`cs2a:install-dismissed-until`) | Card `frame-brand`: ícone do app 48px `rounded-xl`, título "Instale o CS2 Arena", texto "Abra direto da tela inicial, veja suas pendências no ícone e use mesmo sem internet.", botões "Instalar" (`primary lg`) e "Agora não" (`ghost`) |
| Perfil › Preferências | sempre que instalável | Linha com botão `secondary` |

- **Android, Chrome e Edge.** `promptInstall()`. Se aceito, toast `success` "App instalado". Se dispensado, o card some
  por 14 dias.
- **iOS** (não existe `beforeinstallprompt`). Abre um `ResponsiveSheet sm` "Instalar no iPhone" com 3 passos
  numerados. Os círculos têm `size-7 rounded-full bg-brand/14 font-score text-brand-soft`:
  1. Toque em **•••** ao lado da barra de endereço (ou no ícone **Compartilhar**).
  2. Escolha **Adicionar à Tela de Início**.
  3. Mantenha **Abrir como App Web** ligado e toque em **Adicionar**.
- **Navegadores dentro de apps** (`/Instagram|FBAN|FBAV|WhatsApp|Line\//i`) mostram "Abra no Safari para instalar",
  com o botão "Copiar link".
- **Atualização disponível.** Toast fixo, acima da bottom nav: "Nova versão do CS2 Arena disponível", com
  "Atualizar" (`primary md`) e "Depois" (`ghost`).
- **Offline.** Pílula `fixed left-1/2 top-[calc(var(--header-total)+0.5rem)] -translate-x-1/2
  z-(--z-toast) inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-3 px-3 text-xs text-fg-muted shadow-raised`
  com `WifiOff` e o texto "Você está offline · os dados deste aparelho continuam disponíveis".

### 5.23 Controles de formulário

- **Label.** `mb-1.5 block text-sm font-medium`. O obrigatório vem com `*` em `text-brand` e o texto `sr-only`
  "obrigatório".
- **Input, Select e Textarea.** `h-12 w-full rounded-xl border border-control bg-surface-4 px-3.5 text-base
  text-fg placeholder:text-fg-subtle hover:border-fg-subtle focus:border-brand focus:outline-none focus-visible:ring-2
  focus-visible:ring-brand/40 pointer-fine:md:h-11 pointer-fine:md:text-sm`.
  - **Placeholder em `fg-subtle`** (4,7:1 sobre surface-4). O `fg-faint` dava 2,2:1 e o WCAG não isenta placeholder.
    Como o valor digitado é `fg` (13,2:1), os dois continuam bem distintos.
  - **Só encolhe com mouse.** `md:text-sm` sozinho faria o iPad (md+, touch) dar zoom no foco, porque o utilitário
    venceria a regra de 16px da camada base. Por isso a redução é `pointer-fine:md:`.
  - Inválido: `aria-invalid:border-loss user-invalid:border-loss` mais a mensagem `mt-1.5 flex gap-1.5 text-[13px]
    text-loss-fg`, ligada ao campo por `aria-describedby`.
  - Dica: `mt-1.5 text-xs text-fg-subtle`.
  - Select: `<select>` nativo `appearance-none pe-10` com `ChevronDown` sobreposto.
  - Textarea: `min-h-28 py-3`.
- **Checkbox e radio.** `size-5 rounded-md border border-control bg-surface-4 checked:bg-brand checked:border-brand`,
  com check em `brand-ink`. O alvo de toque é a linha inteira, com `<label class="flex min-h-11 items-center gap-3">`.
- **Switch.** `h-6 w-11 rounded-full bg-surface-4 ring-1 ring-inset ring-control aria-checked:bg-brand`. O knob é
  `size-5 rounded-full bg-fg`; ligado, fica `translate-x-5 bg-brand-ink`.
- **Campo do link da GamersClub.**
  - Ícone `Link2` à esquerda (`ps-10`) e `inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false}`.
  - Validação **bloqueante**: obrigatório, `http(s)://` (regra do SPEC).
  - Aviso **não bloqueante**: se o domínio não for `gamersclub.com.br`, aparece `tone.pending` com "O link não parece
    ser da GamersClub. Confira antes de enviar."
  - Prévia abaixo: chip com o domínio e "Abrir" (`ExternalLink`).
  - Texto de ajuda fixo: "O link da partida é a prova em caso de disputa."
- **ScoreStepper.** Cada controle é `−` (`size-12 rounded-xl bg-white/6 active:bg-white/10`), um input `w-16 h-14
  text-center font-score text-score-lg bg-transparent` (`inputMode="numeric" pattern="[0-9]*"`) e `+`: 160px por
  time. Dois lado a lado (+ logos + "×") pedem ~400px e **não cabem** nos 328px de um celular de 360px. Por isso o
  componente é `@container` e tem dois layouts:
  - **Container < 448px (celular): uma linha por time.** `grid gap-2`, cada linha `flex items-center gap-3
    rounded-xl bg-surface-3 p-2 ps-3` com logo de 40, tag (`font-heading text-base flex-1 truncate`) e o controle à
    direita. O vencedor provisório (maior placar) ganha `ring-1 ring-inset ring-brand/40`. Cabe em 288px.
  - **Container ≥ 448px: lado a lado.** `grid grid-cols-[1fr_auto_1fr] items-center gap-3`; cada time é uma coluna
    centralizada com logo de 48, tag e o controle embaixo; no meio, "×" em `text-fg-faint` (decorativo).
  - **Ritmo de toque.** Manter `−`/`+` pressionado repete a cada 120ms depois de 400ms; o input aceita digitação
    direta (o caminho mais rápido para "13").
  - MD1: placar em rounds, com validação do SPEC (vencedor com ≥ 13; prorrogação 16–14, 19–17…).
  - MD3/MD5: placar em mapas (2–0, 2–1…). Os mapas são opcionais e cada um tem chips de mapa (Mirage, Inferno, Nuke,
    Ancient, Anubis, Dust2, Train, Overpass, Vertigo) e mini-steppers de rounds.

### 5.24 Padrões compostos

**CheckInPanel** (sala da partida e card de pendência):

- Visual: Card Destaque com o overline "CHECK-IN", o `Countdown inline` "Fecha em 12m 30s" e dois indicadores lado a
  lado (`grid grid-cols-2 gap-2`). Cada indicador é uma caixa `rounded-xl bg-surface-3 p-3` com o logo de 32 e o
  status: "Pronto" (`tone.success`, `Check`) ou "Aguardando" (`tone.neutral`, `Hourglass`).
- CTA: `xl w-full` "Fazer check-in" (fixo acima da bottom nav no mobile). Depois do check-in, o CTA dá lugar ao texto
  "Check-in feito às 19:42 · aguardando {TAG}".
- Ao fechar a janela, o painel mostra o resultado: "W.O. para FNX" ou "Duplo W.O. · aguardando decisão do admin".

**LobbyPanel** (status `ready`):

- Código da sala e senha em `font-mono text-lg tracking-wider`, cada um com `IconButton Copy`, que dá o toast "Copiado".
- Time anfitrião com o chip "Anfitrião".
- Para o capitão anfitrião, o campo "Link da sala na GamersClub".
- O passo a passo numerado do SPEC (1. Abra a GamersClub · 2. Crie ou entre na sala · 3. Joguem · 4. Volte e informe o
  placar com o link).
- CTA "Informar placar".

**ScoreReportSheet → ConfirmScoreCard → ContestSheet** (fluxo de prova):

1. **Informar** (`ResponsiveSheet md`): ScoreStepper, mapas opcionais, link da GamersClub e observação. CTA "Enviar
   placar". O status vira "Aguardando confirmação".
2. **Adversário** (Card Destaque na sala e na Início):
   - texto "{TAG} informou **2–1**", o link da partida e `Countdown ring` (arco âmbar) com "Confirma automaticamente
     em 58 min";
   - botões em `grid grid-cols-2 gap-2`: **"Está correto"** (`success lg`) e **"Contestar"** (`danger-outline lg`). No
     mobile, "Está correto" é o CTA fixo acima da nav (`success xl`) e "Contestar" fica no card.
3. **Contestar** (`ResponsiveSheet md`): o placar que você considera correto, o seu link e o motivo (obrigatório). O
   status vira "Em disputa", e a sala mostra os dois reportes lado a lado (`md:grid-cols-2`), cada um com o link e o
   horário.
4. **Admin** (`/admin/disputas/:id`):
   - comparativo dos reportes em `lg:grid-cols-2`;
   - mensagens (as internas levam `tone.admin` "Interna");
   - formulário de decisão com placar e vencedor, e a confirmação "A decisão é final e fica no log de auditoria".

**RankingRow e pódio** (§5.8 para a tabela):

- **Pódio.** `grid grid-cols-3 items-end gap-2 md:mx-auto md:max-w-3xl md:gap-4`, com o 1º no meio. Sem o limite de
  largura, em 1920px cada cartão teria ~520px e o pódio viraria três blocos vazios.
  - Cartões `cardShape` com alturas 9rem (2º, `cardFill`), 11rem (1º, `frame-gold shadow-glow` e `Crown` com
    `color="url(#g-gold)"`) e 8rem (3º, `cardFill`); md+ somam 2rem a cada altura. O 2º e o 3º levam no topo a barra
    `<span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-silver" />` (ou `bg-bronze`).
  - Cada cartão tem logo de 56 (md: 72), tag, pontos em `font-score text-xl` e Elo em `text-xs`.
- **Linha no mobile.**
  - Posição `w-8 text-center font-score text-lg`: 1º `text-gold`, 2º `text-silver`, 3º `text-bronze`, demais
    `text-fg-subtle`.
  - Logo de 40 com `EloRing`; nome `text-sm font-semibold truncate`; "FNX · 14V 6D".
  - À direita, pontos em `font-score text-base` e variação: ▲2 `text-win-fg`, ▼1 `text-loss-fg`, – `text-fg-subtle`.
- **Detalhe.** Tocar numa linha expande (`<details>`) o elenco com `AvatarStack`, o `FormTracker` e os links "Página
  do time" e "Como os pontos são calculados", no padrão do top 1 expandido da HLTV.

**TournamentCard:**

- **Banner.** `h-24 rounded-t-2xl` (`banner-generated` a partir de `bannerColors`, §2.7, ou a imagem com o fade), com
  a `StatusPill` no canto superior esquerdo e o chip de tier à direita, ambos sobre `bg-bg/60 backdrop-blur-sm` para
  manter o contraste em qualquer banner.
- **Corpo** (`p-4`):
  - overline com data e hora ("SÁB, 14 DEZ · 20:00");
  - título `text-base font-bold line-clamp-2`;
  - chips de formato + MD e a premiação (`text-sm text-fg-muted`);
  - vagas: "12 / 16 times", com a barra `h-1.5 rounded-full bg-white/8` preenchida em `bg-brand`.
- **Rodapé.** CTA contextual: "Inscrever time" (`primary md`) quando as inscrições estão abertas e você é capitão; nos
  demais casos, "Ver chaves" (`secondary`).
- **Arquivado.** Banner em `grayscale opacity-60` e a pílula "Arquivado". Para o admin, aparece também "Reativar".

**NotificationItem:**

- Ícone num squircle `size-9 rounded-xl` no tom do tipo:

  | Tom | Tipos |
  |---|---|
  | pending | `checkin_open`, `opponent_reported` |
  | dispute | `dispute_opened` |
  | success | `result_confirmed`, `registration_approved`, `invite_accepted` |
  | info | `match_scheduled`, `match_ready`, `tournament_started`, `stage_advanced` |
  | brand | `invite_received`, `join_request` |
  | neutral | `walkover`, `system` |
  | loss | `registration_rejected` |
- Título `text-sm font-semibold`, corpo `text-[13px] text-fg-muted line-clamp-2` e tempo relativo ("há 5 min",
  `text-2xs text-fg-subtle`).
- Não lida: `bg-brand/[0.04]` com o ponto `size-2 bg-brand` à esquerda.
- Agrupamento: Hoje · Ontem · Esta semana · Antes. Ação no topo: "Marcar todas como lidas".

**FreeAgentCard:**

- Tag de tipo: LFT "Procura time" (`tone.info`) ou LFP "Procura jogadores" (`tone.success`).
- Avatar ou logo de 40 com nick ou nome, chips de função, chip GC (ou "GC 12+" no LFP) e disponibilidade
  (`CalendarClock`, `text-xs`).
- Mensagem em `line-clamp-3`.
- CTA: "Convidar" (para capitão, em post LFT) ou "Pedir para entrar" (em post LFP).

**Hall da Fama:**

- **Herói.** `hud-corners` + `bg-ambient` em tom dourado. Troféu como peça central: `Trophy` de 64px (md: 96px) com
  `color="url(#g-gold)"` (gradiente SVG do §2.16; `bg-clip-text` não funciona em ícone de traço), sobre um halo
  `bg-[radial-gradient(closest-side,rgb(255_223_157/0.16),transparent)]`; depois os "Mais títulos" em pódio e a
  `Timeline titles` com todos os campeões.
- **Card de campeão.** `frame-gold`, com logo de 64, nome do time, campeonato, temporada e "Final: 2–1 vs X".
- **Brilho cônico.** No hover (`pointer-fine`), por 3s; desligado com movimento reduzido.

### 5.25 PageHeader e SectionHeader

**`PageHeader`** é o cabeçalho de toda página **sem herói** no md+ (no mobile o título está no header, §4.3).

```
 ▌CAMPEONATOS                                   [Filtros] [+ Criar]   ← h1 + ações
 Temporada 2026 · 3 com inscrições abertas                          ← descrição
```

- **Container.** `relative hidden md:flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-6`, com o
  `bg-ambient` aplicado num `absolute -inset-x-(--gutter) -top-8 h-56 -z-10 pointer-events-none` (o brilho fica atrás e
  vaza pelas laterais, sem caixa).
- **Título.** `<h1 tabIndex={-1} className="accent-bar font-heading text-h1 outline-none">`. Em páginas admin, o chip
  `tone.admin` "Admin" vem logo depois do título.
- **Descrição.** `mt-1 text-sm text-fg-muted max-w-prose` (o mesmo texto do subtítulo do header mobile).
- **Ações.** `flex gap-2` à direita, com no máximo **um** primário (§5.1). Sem quebra estranha: abaixo de lg, as ações
  descem para a linha de baixo (`basis-full lg:basis-auto`).

**`SectionHeader`** é o título de cada bloco de página (Suas partidas, Agenda, Top 5…), em todos os breakpoints.

- `flex items-center justify-between gap-3 mb-3`, com `<h2 className="accent-bar font-heading text-lg font-bold
  tracking-[0.02em] md:text-xl">` e, à direita, "Ver tudo ›" (`text-sm text-brand-soft`, alvo estendido).
- Contagem opcional depois do título: `ms-2 font-score text-base text-fg-subtle` ("Pendências 2").
- É o único lugar onde a barra de acento (§2.16) aparece com frequência; por isso ela fica pequena (4 × 14px).

### 5.26 Menu, Popover e Tooltip

- **Menu de ações** (`UserMenu`, `MoreHorizontal` nas linhas do admin, "Compartilhar / Copiar link"):
  - **md+ com ponteiro fino:** popover ancorado (`popover="auto"` nativo, que já fecha com Esc e clique fora),
    `min-w-48 rounded-xl bg-surface-4 p-1 shadow-raised`. Item `flex h-9 items-center gap-2.5 rounded-lg px-2.5
    text-sm text-fg-muted hover:bg-white/6 hover:text-fg`, ícone `size-4`. Destrutivo em `text-loss-fg` e separado por
    `my-1 h-px bg-line`. Posicionamento com CSS anchor positioning (`position-anchor` + `position-try-fallbacks:
    flip-block, flip-inline`) e, sem suporte, cálculo por `getBoundingClientRect` no `toggle`.
  - **Touch ou < md:** o mesmo conteúdo vira um `ResponsiveSheet sm` (action sheet), com itens `h-12` e o título do
    objeto no topo ("FNX · Fenix Gaming"). Menus minúsculos ancorados num polegar são o erro mais comum em dashboards
    "responsivos".
  - Teclado: ↑/↓, Home/End, Esc devolve o foco ao gatilho (`aria-haspopup="menu"`, `aria-expanded`).
- **Tooltip.** Só com `pointer-fine` e só como complemento (§9.4): `rounded-lg bg-surface-4 px-2 py-1 text-xs
  text-fg shadow-raised`, atraso de 300ms na entrada e 0 na saída, `z-(--z-tooltip)`, `role="tooltip"` ligado por
  `aria-describedby`. No touch não existe tooltip: a informação precisa estar no texto, num `<abbr>` explicado na
  página ou num toque que abre um sheet. Abreviações de tabela (`J V D E`) ganham uma legenda abaixo da tabela no
  mobile ("J jogos · V vitórias…").

### 5.27 TeamHeader e página do time

A página do time precisa responder, nesta ordem: **quem é** (identidade e informações), **quão bom é** (posição,
Elo, forma, títulos) e **o que jogou** (histórico). O herói é o `<h1>` da página (§4.3).

```
 ┌───────────────────────────────────────────────────────┐  banner h-28 md:h-40 (cor do time, banner-generated)
 │                                                       │
 │  ╭────╮                                               │
 │  │LOGO│ ▌FENIX GAMING                [Gerenciar] [⋯]  │  logo 80 (md 112) com EloRing, sobreposto ao banner
 │  ╰────╯  FNX · SP · desde mar 2025                    │
 │  [#12 ranking] [Elo 1.120] [14V 6D] [troféu 3 títulos] │  chips de stats (rolagem horizontal no mobile)
 └───────────────────────────────────────────────────────┘
  Visão geral · Elenco · Partidas · Títulos · Campeonatos      abas sticky
```

- **Herói.** `cardShape` + `cardPad.none` + `cardFill` + `hud-corners overflow-hidden`; o bloco abaixo do banner
  leva `px-4 pb-4 lg:px-5 lg:pb-5`. O banner (`banner-generated` com `--c1: team.color`) ocupa o topo; o logo fica `-mt-10 md:-mt-14` sobre ele, com `ring-4 ring-surface-2`. Nome em
  `font-heading text-h1` (`<h1>`), meta em `text-sm text-fg-muted`. Se o usuário é do time, o chip "Seu time"
  (`tone.brand`).
- **Ações.** Capitão: "Gerenciar elenco" (`secondary`). Visitante logado sem time: "Pedir para entrar" (`primary`).
  Todos: "Compartilhar" no menu `⋯` (§5.26). No mobile as ações ficam numa linha `grid grid-cols-[1fr_auto] gap-2`
  abaixo dos chips.
- **Chips de stats.** `flex gap-2 overflow-x-auto scrollbar-none` no mobile, `flex-wrap` no md+: posição (com ▲▼),
  Elo (`chip de Elo`), recorde V-D, títulos (`Trophy` dourado). São links para a aba correspondente.
- **Aba Visão geral** (padrão): `FormTracker` (5 últimos) + `Barra de forma` (20) → **Informações** em lista de
  detalhes estilo FACEIT (ícone `size-4 text-fg-subtle` + overline + valor, em `grid sm:grid-cols-2 gap-x-6 gap-y-4`):
  Capitão, Estado, Fundado em, Nível GC médio, Campeonatos disputados, Bio (`max-w-prose`) → **Próxima partida**
  (`MatchCard card`) → **Últimas partidas** (5 `MatchCard row` com `perspective`) → "Ver histórico completo".
- **Aba Elenco:** titulares, reservas e coach em grupos (`SectionHeader` pequeno), cada jogador como linha
  `flex h-16 items-center gap-3` com avatar 40 (+ coroa do capitão), nick, nome real opcional, chips de função e nível
  GC; ex-jogadores num `<details>` "Ex-jogadores (4)".
- **Aba Partidas:** histórico **cronológico** (mais recente primeiro), agrupado por mês com cabeçalhos sticky
  (`top-(--sticky-top)`), `MatchCard row` com `perspective`, filtro por campeonato (`FilterChip`) e "Carregar mais".
- **Aba Títulos:** `Timeline titles` (§5.20), com EmptyState "Ainda sem títulos".
- **lg+:** `grid lg:grid-cols-[minmax(0,1fr)_20rem]`; a coluna de 20rem recebe Informações e o card "Próxima
  partida", e a Visão geral fica só com forma e últimas partidas.
- **Perfil de jogador** (`/jogadores/:id`) segue o mesmo herói com avatar de 80 (md: 112), nick em `text-h1`, chips
  de função e "GC 14", card do time atual (link) e abas Visão geral · Partidas · Times (a `Timeline` de `memberships`).

### 5.28 Gestão de elenco (`/times/:id/gerenciar`)

- **Faixa de estado no topo.** Se o elenco está travado: card com `tone.neutral`, ícone `Lock`, "Elenco travado até o fim
  da Copa Arena #4" e o motivo. Os controles de remover e mover ficam **ocultos** (não desabilitados sem explicação,
  §9.4), e só "Transferir capitania" continua disponível.
- **Vagas visíveis.** Três grupos com contador `font-score` ("Titulares 4/5", "Reservas 1/2", "Coach 0/1"). Vaga
  vazia: linha `h-16 rounded-xl border border-dashed border-white/20 text-fg-subtle` com `UserPlus` e "Convidar
  jogador" (abre o sheet de convite). A vaga vazia de titular quando faltam jogadores para inscrever ganha
  `border-pending/50 text-pending-fg` e o aviso "Falta 1 titular para inscrever o time" (com `plural()`, §10.3).
- **Linha do membro.** Avatar 40, nick, chips de função e o menu `⋯` (§5.26) com "Mover para reservas / titulares",
  "Tornar coach", "Transferir capitania" e "Remover do time" (destrutivo, confirmação `sm`). **Sem drag-and-drop**
  como único caminho: mover é sempre pelo menu.
- **Pedidos e convites.** Abas ou seções "Pedidos de entrada" (badge) e "Convites enviados": linha com avatar, nick,
  nível GC, mensagem (`line-clamp-2`) e as ações "Aceitar" (`primary sm`) e "Recusar" (`ghost sm`) lado a lado com
  8px de espaço; no mobile, as ações ocupam a linha de baixo em `grid grid-cols-2`.
- **Convidar.** `ResponsiveSheet md` com busca por nick (`enterKeyHint="search"`), lista de resultados com nível GC e
  o atalho "Ver free agents".

### 5.29 Admin: ciclo de vida do campeonato e seeds (`/admin/campeonatos/:id`)

- **Barra de ciclo de vida.** Logo abaixo do `PageHeader`, um `StageStepper` horizontal com os estados do SPEC
  (Rascunho → Inscrições → Inscrições encerradas → Estágio 1 … N → Finalizado) e, à direita (no mobile, embaixo e em
  largura total), **um** botão primário com a próxima ação válida: "Abrir inscrições", "Fechar inscrições", "Gerar
  estágio 1", "Avançar para Playoffs" ou "Finalizar campeonato". Ações irreversíveis abrem confirmação `sm` com a
  consequência por extenso. Pré-condições não atendidas aparecem como texto ao lado do botão ("Faltam 3 inscrições
  aprovadas"), nunca como botão cinza mudo.
- **Abas.** Inscrições · Seeds · Estágios e partidas · Configurações · Zona de risco.
- **Inscrições.** `DataTable` com time, elenco (AvatarStack), Elo, data e status; ações "Aprovar" e "Recusar" por linha
  e em lote (checkbox na primeira coluna, barra de ação `fixed inset-x-3 bottom-above-nav` quando há seleção, que
  no md+ vira `sticky bottom-4` dentro da tabela: "3 selecionadas · Aprovar · Recusar"; a tabela ganha `pb-cta-safe`
  enquanto a barra está visível, para a última linha não ficar escondida).
- **Seeds (manual).** Lista ordenada `ol` com número do seed (`font-score w-8`), logo, nome e Elo. Reordenar por:
  alça de arrastar (`GripVertical`, só `pointer-fine`), botões ↑/↓ (`IconButton size-9`, sempre presentes, inclusive no
  touch) e campo numérico do seed. Atalhos: "Ordenar por Elo" e "Embaralhar". O anúncio `aria-live` diz "Fenix Gaming
  movido para o seed 3".
- **Zona de risco.** Card com borda `ring-1 ring-inset ring-loss/30`: "Arquivar campeonato" (`danger-outline`, motivo
  obrigatório) e, para arquivados, "Reativar" (`secondary`).

---

## 6. Microinterações e animações

### 6.1 Regras

1. **O movimento só existe para dar feedback ou mostrar mudança de estado.** Não há animação decorativa em loop,
   exceto os sinais "ao vivo" e "check-in aberto", que comunicam urgência.
2. **Só `transform` e `opacity`.** Nunca anime `width`, `height`, `top` ou `left`. A única exceção é a largura da
   sidebar (256 → 72px), que acontece uma vez, por ação do usuário.
3. **Teto de 400ms** em qualquer transição de interface. Entradas usam `ease-out-expo`, saídas usam `ease-accel` e são
   cerca de 40% mais curtas.
4. **No máximo uma animação de destaque por viewport.** Animações de destaque são as grandes e contínuas: anel
   girando, borda girando (`frame-live`) e contagem do StatCard. Sinais pequenos de status (ponto ao vivo com ping,
   ponto `urgent` da pílula de check-in) não contam, mas ficam limitados a um por linha. Quando duas disputam o mesmo
   viewport, vence nesta ordem: **botão central/FAB > herói da sala > card ao vivo > StatCard**, e as outras aparecem
   no estado final, paradas. Por isso o anel do check-in só gira no botão central (§4.2) e fica estático no carrossel.
5. **`prefers-reduced-motion: reduce` é respeitado em dois níveis.**
   - **CSS:** o bloco global da §2.15 zera durações e iterações.
   - **JS:** o hook `useReducedMotion()` desliga contagens animadas, `scrollIntoView({ behavior: 'smooth' })`,
     gestos com inércia e View Transitions.

   O estado final aparece **sempre**: ao reduzir o movimento, nenhuma informação se perde.

```ts
// src/hooks/useReducedMotion.ts
import { useSyncExternalStore } from 'react'
const q = typeof window !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null
export const useReducedMotion = () =>
  useSyncExternalStore(
    (cb) => (q?.addEventListener('change', cb), () => q?.removeEventListener('change', cb)),
    () => q?.matches ?? false,
    () => false,
  )
export const scrollBehavior = () => (q?.matches ? 'auto' : 'smooth') as ScrollBehavior
```

### 6.2 Catálogo

| Elemento | Gatilho | Animação | Tempo / curva | Com movimento reduzido |
|---|---|---|---|---|
| Button | press | `active:scale-[0.97]` | 100ms `ease-out` | sem escala, só a cor muda |
| Button `loading` | ação assíncrona | o rótulo esmaece e o `Loader2` aparece no lugar do ícone, sem mudar a largura | 150ms | o spinner fica parado, com o texto "Enviando…" |
| Card interativo | hover (`pointer-fine`) | `-translate-y-0.5`, mais `shadow-card-hover` e o spotlight seguindo o cursor | 200ms `ease-out` | só a sombra muda |
| Bottom nav | troca de aba | o ícone vai de traço 1.75 para 2.25, a pílula `bg-brand/14` (elemento separado do ícone, §4.1) cresce de `scale-x-50` para `scale-x-100` com fade, e a cor do rótulo muda | 200ms `ease-standard` | troca seca |
| Botão central | press | `active:scale-[0.94]` | 100ms | — |
| Botão central | check-in aberto | anel cônico girando (`.checkin-ring`, 2,5s) | contínuo enquanto durar a janela | anel estático |
| Badge de contagem | o número aumenta | `animate-badge-pop` (escala 0,6 → 1,15 → 1) | 240ms `ease-out-expo` | aparece direto |
| Tabs | troca de aba | o indicador de 2px desliza (`translate-x` e `scale-x` medidos da aba ativa, §5.7) | 280ms `ease-out-expo` | troca seca |
| Drawer | abrir e fechar | `translate-x` de −100% para 0, com o scrim em fade | 280ms `ease-drawer` / 200ms `ease-accel` | aparece direto |
| Bottom sheet | abrir e fechar | `translate-y` de 100% para 0 (mobile) ou `scale` de 0,96 para 1 mais fade (md+) | 320ms `ease-drawer` (mobile) / 200ms `ease-standard` (md+) | aparece direto |
| Toast | entrada e saída | `animate-fade-up` / `opacity` mais `scale-[0.98]` | 320ms / 160ms | fade de 1ms |
| Lista | primeira renderização | `animate-fade-up` em cascata de 40ms por item, **no máximo 8 itens** (`style={{ animationDelay }}`) | 320ms | sem cascata |
| Rota | navegação | View Transition (§6.3) | 160ms saída / 240ms entrada | desligada |
| Pílula "Ao vivo" | contínuo | `animate-live-ping` no ponto | 1,6s | ponto estático |
| Countdown | ≤ 2 min | `animate-urgent` (pulso de opacidade) em `text-live-fg` | 1s | só a cor muda |
| Copiar código | clique | o ícone `Copy` vira `Check` (`text-success-fg`) por 1,5s, mais o toast "Copiado" | 150ms | igual |
| Check-in feito | sucesso | o botão vira um selo de sucesso e o círculo do `Check` é desenhado (`stroke-dashoffset`) | 320ms | aparece direto |
| Placar confirmado | `finished` | o placar faz `scale` 1,15 → 1, e o lado vencedor acende em `win-fg` | 400ms `ease-out-expo` | aparece direto |
| Chave | hover num time (`pointer-fine`) | o caminho do time acende: conectores e cards em `brand`, o resto cai para `opacity-50` | 150ms | igual (não é movimento) |
| Chave | resultado novo | o conector até a próxima partida é desenhado (`stroke-dashoffset` de 100% para 0) | 400ms `ease-out-expo` | aparece direto |
| StatCard | entrar no viewport | contagem até o valor (§5.21) | 600ms `ease-out` | valor final direto |
| Header | rolar | transparente → vidro com hairline (§4.3) | 200ms | igual |
| Skeleton | carregando | `animate-shimmer` | 1,2s | bloco estático |
| Título conquistado | final vencida pelo seu time | sheet "Campeões!" com troféu em `scale` 0,8 → 1 e brilho cônico dourado uma vez | 1,2s, **uma vez** | troféu estático |

- **Retorno tátil** (`navigator.vibrate`, só Android; o iOS ignora). Use 10ms no check-in, no envio de placar e na
  confirmação, e o padrão `[20, 40, 20]` num erro de validação de placar. Nunca em navegação comum. O helper
  `haptic(kind)` checa `'vibrate' in navigator` e não faz nada com movimento reduzido.
- **Confete:** não usamos. A celebração de título é o troféu dourado, uma vez só (direção sóbria).

### 6.3 Transições de rota (View Transitions)

Os links principais usam `viewTransition` (React Router 8: `<Link viewTransition>` e `<NavLink viewTransition>`).
Onde a API não existe, a navegação acontece sem animação, o que é aceitável. O suporte a mesmo documento está no
Chrome/Edge 111+, Safari 18+ e Firefox 144+.

```css
/* em src/styles/index.css, depois de @layer components */
@keyframes vt-out { to { opacity: 0; } }
@keyframes vt-in  { from { opacity: 0; transform: translateY(8px); } }
::view-transition-old(root) { animation: 160ms var(--ease-accel) both vt-out; }
::view-transition-new(root) { animation: 240ms var(--ease-out-expo) both vt-in; }

/* As barras ficam paradas: só o conteúdo troca */
.app-header  { view-transition-name: app-header; }
.bottom-nav  { view-transition-name: bottom-nav; }
.app-rail    { view-transition-name: app-rail; }
.app-sidebar { view-transition-name: app-sidebar; }
::view-transition-group(app-header), ::view-transition-group(bottom-nav),
::view-transition-group(app-rail), ::view-transition-group(app-sidebar) { animation: none; }
```

- **Classes-marcador.** `app-header`, `bottom-nav`, `app-rail` e `app-sidebar` não têm estilo próprio: adicione-as
  ao `className` do header (§4.3), da bottom nav (§4.1), do rail (§3.3) e da sidebar (§3.4).
- **Não use View Transition** na troca de abas dentro da mesma página (o indicador já anima), nem ao abrir um
  dialog.
- **Morph opcional (P2).** O placar do `MatchCard` pode virar o placar do herói da sala com
  `view-transition-name: match-score-{id}`, aplicado **só** no card clicado (via `style` no `onClick`), para não haver
  dois elementos com o mesmo nome.

### 6.4 O que não fazer

- Parallax, vídeo em autoplay e partículas no fundo.
- Animações em loop em listas: só **um** ponto "ao vivo" por linha e nenhum brilho girando em lista.
- Animar o layout ao filtrar uma lista: troque o conteúdo direto e preserve o scroll.
- Spinner em tela cheia por mais de 300ms. Use skeleton (§5.17) ou mantenha a tela anterior.
- Bloquear a interação durante uma animação. Toda transição pode ser interrompida.
- Piscar mais de 3 vezes por segundo (WCAG 2.3.1). O pulso mais rápido do sistema é `urgent`, a 1Hz.

---

## 7. Acessibilidade

A meta é **WCAG 2.2 AA**. Os itens abaixo são critérios de aceite, não sugestões.

### 7.1 Contraste

- **Texto.** Use só as combinações da §2.14. Texto normal precisa de pelo menos 4,5:1; texto grande (18px ou mais,
  ou 14px em negrito) e ícones informativos, de pelo menos 3:1.
- **`fg-faint`** (2,2–3,0:1) serve **só** para desabilitado e decoração (separador "–" do placar, "×" do
  ScoreStepper). Nunca para informação: "Sem adversário", "VS" do herói, versão do app e placeholder usam `fg-subtle`.
- **Bordas de controles** (WCAG 1.4.11, mínimo 3:1 contra o fundo ao redor). A borda `control` #646A7A mede:

  | Fundo | Contraste |
  |---|---|
  | `bg` | 3,64:1 |
  | `surface-1` | 3,49:1 |
  | `surface-2` | 3,31:1 |
  | `surface-3` | 3,05:1 |
  | `surface-4` | 2,69:1 |

  Por isso, **inputs nunca ficam sobre `surface-4`**. Use cards de `surface-2` e rodapés de sheet de `surface-3`.
  Linhas `line` (7%) são só decorativas: um card não depende delas para ser identificado.
- **Texto sobre cor.** Âmbar sempre com `brand-ink` (10,3:1). Sobre vermelho, use `danger` #DC2626 com branco: o
  #EF4444 reprova.
- **Status nunca só por cor.** Toda pílula tem rótulo; vitória e derrota trazem "V"/"D" ou ícone; o anel do
  carrossel tem legenda e `aria-label`.

### 7.2 Foco

- **Padrão global.** `:focus-visible` com contorno de 2px em `brand` e `outline-offset: 2px` (§2.15). O foco nunca é
  removido sem substituto.
- **Dentro de containers com `overflow` ou de listas encostadas umas nas outras** (abas, linhas de tabela, células do
  calendário, itens do drawer): use `focus-visible:outline-offset-[-2px]`, porque o contorno externo seria cortado.
- **Sobre fundo âmbar** (botão primário): o offset de 2px deixa uma faixa de `bg` entre o botão e o contorno, então
  ele continua visível.
- **Foco não pode ficar escondido** (WCAG 2.4.11). O `html`, que é o container de rolagem, tem
  `scroll-padding-top: calc(var(--header-total) + 1rem)` e `scroll-padding-bottom: calc(var(--nav-offset) + 1rem)`
  (já na camada base da §2.15; o `--nav-offset` vira só a safe area no md+). Em páginas com abas sticky ou CTA fixo,
  a página soma a altura deles nesses dois valores. Assim o elemento focado não fica sob as barras fixas.
- **Troca de rota.** O foco vai para o `<h1>` da página (`tabIndex={-1}`, `outline-none`), e uma região
  `aria-live="polite"` `sr-only` anuncia "{Título da página}". Na primeira carga isso não acontece. Com `<ScrollRestoration />`,
  voltar uma página restaura a posição e não mexe no foco.

### 7.3 Estrutura e landmarks

```tsx
<a href="#conteudo" onClick={focusMain} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-(--z-progress) focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">Pular para o conteúdo</a>
<header className="app-header">…</header>
<nav aria-label="Navegação principal" className="bottom-nav">…</nav> {/* mobile (§4.1) */}
<nav aria-label="Navegação lateral" className="app-rail">…</nav>     {/* tablet (§4.5) */}
<aside className="app-sidebar"><nav aria-label="Seções">…</nav></aside> {/* desktop (§4.4) */}
<main id="conteudo" tabIndex={-1} className="outline-none">…</main>
```

- **Link de pular.** Com hash routing, `href="#conteudo"` mudaria a rota. Por isso o `onClick` faz
  `preventDefault()` e `document.getElementById('conteudo')?.focus()`. Pela mesma razão, **nenhuma âncora `#id`** é
  usada para navegar dentro da página: use `scrollIntoView`.
- **Navegação.** O item ativo recebe `aria-current="page"` (o `NavLink` já faz isso). Cada `<nav>` tem um
  `aria-label` diferente: "Navegação principal", "Navegação lateral", "Seções" (sidebar), "Menu" (drawer), "Seções do
  admin" e "Seções do campeonato".
- **Um `<h1>` por página**, nunca pulando níveis. O título no header mobile é o `<h1>`; no desktop o `<h1>` fica no
  corpo, e o título da topbar vira `<p>` (§4.3).
- **Botão de menu.** `aria-label="Abrir menu"`, `aria-haspopup="dialog"`, `aria-controls="app-drawer"` e
  `aria-expanded`.

### 7.4 Toque e ponteiro

- **Alvo mínimo de 44 × 44px** (`min-h-11 min-w-11`) em todo controle no mobile. A bottom nav usa células de
  64 × 64px.
- **Ícones menores no desktop.** O `IconButton` pode ter 36px (`size-9`) só com `pointer-fine`. Mesmo assim, a área de
  clique é ampliada com `after:absolute after:-inset-1`.
- **Espaço entre alvos** de pelo menos 8px. Em listas, a linha inteira é o alvo (`<a class="block">`), sem botões
  pequenos lado a lado.
- **Gestos sempre têm alternativa** (WCAG 2.5.1 e 2.5.7):

  | Gesto | Alternativa |
  |---|---|
  | Arrastar o drawer ou o sheet | Botão X |
  | Swipe nas rodadas da chave | Chips de rodada |
  | Swipe no carrossel | Setas e o link "Ver todas" |
  | Zoom com pinça na chave | Botões − e + |

### 7.5 Teclado

| Componente | Teclas |
|---|---|
| Tabs, SegmentedControl e chips de rodada | ←/→ movem e ativam, Home/End vão às pontas (roving tabindex) |
| Calendário | ←/→ ±1 dia, ↑/↓ ±1 semana, PageUp/PageDown ±1 mês, Enter seleciona |
| Drawer, sheet e modal | Esc fecha; o Tab fica preso no dialog (o `showModal` torna o resto inerte) |
| Chave | Tab percorre as partidas na ordem rodada → posição; o link "Pular chave" vem antes dela; na tela cheia, + e − dão zoom e 0 restaura |
| Carrossel | Tab percorre os itens, e cada item focado faz `scrollIntoView({ inline: 'nearest' })` |
| ScoreStepper | ↑/↓ no input alteram o valor; os botões − e + são focáveis |
| Menus e popovers | ↑/↓ navegam, Esc fecha e devolve o foco ao gatilho |

### 7.6 Leitores de tela

- **Ícones** levam `aria-hidden`, e todo `IconButton` tem `aria-label` em pt-BR ("Notificações, 3 não lidas",
  "Copiar código da sala").
- **Placar.** O texto visual "13 – 9" vem com um `sr-only` "FNX 13, Kraven Esports 9. Vitória da FNX".
- **Contagens regressivas** não anunciam cada segundo. O contador é `role="timer"` com `aria-live="off"`, lido
  quando o usuário chega nele, e uma região `sr-only` separada anuncia só os marcos: 10 min, 5 min, 1 min e
  "Check-in encerrado" (§5.12).
- **Toasts.** O container é `aria-live="polite"`; o toast de erro usa `role="alert"`.
- **Badges.** O número fica no `aria-label` do link pai, e não num texto solto ("Início" seguido de "2" vira
  "Início, 2 pendências").
- **Chave.** Cada rodada é um `<section aria-label="Quartas de final, 4 partidas">` com `<ol>`, e cada partida é um
  `<li>` com link e `aria-label` completo. A camada SVG de conectores é `aria-hidden`.
- **Tabelas** usam `<th scope="col">` e `<th scope="row">` (no time), mais um `<caption class="sr-only">`. As versões
  em cards repetem os rótulos visualmente.
- **Gráficos** (sparkline, barra de forma) são `aria-hidden`, com o resumo em texto ao lado.
- **Abreviações.** `<abbr title="Melhor de 3">MD3</abbr>` e `<abbr title="Walkover: vitória por ausência do
  adversário">W.O.</abbr>`, na primeira ocorrência de cada tela.

### 7.7 Formulários

- **Rótulos.** Todo campo tem `<label>` visível, sem placeholder fazendo papel de rótulo.
- **Atributos de digitação.** `autocomplete`, `inputMode` e `enterKeyHint` corretos. Exemplos:
  - nick: `autoComplete="nickname"`;
  - placar: `inputMode="numeric"`;
  - link: `inputMode="url"`;
  - campo de busca: `enterKeyHint="search"`.
- **Validação no envio** (e no `blur` depois da primeira tentativa).
  - Ao enviar com erro, o foco vai para o primeiro campo inválido. Em formulários longos (wizard do admin), aparece
    antes um resumo `role="alert"` com links para os campos.
  - O botão de envio **não** fica desabilitado por campo inválido: um botão desabilitado não explica o que falta.
    Ele só fica desabilitado durante o envio (`aria-busy`).
- **Erros** ficam em texto ligado ao campo por `aria-describedby`, com `aria-invalid="true"`, e dizem como corrigir
  ("O link precisa começar com https://").
- **Fonte de 16px nos inputs** no mobile (`text-base`), para o iOS não dar zoom no foco.

### 7.8 Zoom, texto e modos do sistema

- **Zoom.** Nunca use `maximum-scale` ou `user-scalable=no`. O layout funciona a 320 CSS px, que equivale a 1280px
  com zoom de 400% (WCAG 1.4.10), e com texto a 200%.
- **Unidades.** Tamanhos de fonte em `rem`. Truncamentos (`truncate`, `line-clamp`) sempre têm o texto completo
  acessível: `title` no desktop e o texto inteiro na página de destino.
- **`forced-colors` (Alto Contraste do Windows).**
  - Cards que dependem de sombra ganham `forced-colors:border forced-colors:border-[CanvasText]`.
  - Pílulas e indicadores ativos ganham `forced-colors:outline`.
  - Ícones SVG usam `currentColor`.
- **`prefers-contrast: more`.** Com `@media (prefers-contrast: more)`, `line` sobe para 0,2 e `fg-subtle` passa a usar
  o valor de `fg-muted`.

### 7.9 Como testar (a cada PR de UI)

1. **axe DevTools**, sem violações sérias ou críticas.
2. **Só teclado**: completar o fluxo check-in → informar placar → confirmar.
3. **VoiceOver** (iOS Safari) e **TalkBack** (Android Chrome) na sala da partida e na chave.
4. **Zoom de 200%** e largura de **320px**, sem rolagem horizontal da página.
5. **Emulação de `prefers-reduced-motion`** e de **`forced-colors`** no DevTools (Rendering).

---

## 8. PWA, GitHub Pages e roteamento

### 8.1 Versões (conferidas no npm em 08/12/2026)

| Pacote | Versão | Observação |
|---|---|---|
| `vite` | 8.4.2 | Node `^20.19 \|\| >=22.12` |
| `@vitejs/plugin-react` | 6.3.1 | — |
| `react`, `react-dom` | 19.3.1 | — |
| `react-router` | 8.5.3 | **Não instale `react-router-dom`**: no v8 tudo vem de `react-router`, e só o `RouterProvider` vem de `react-router/dom`. Exige Node ≥ 22.22 e React ≥ 19.2.7 |
| `tailwindcss`, `@tailwindcss/vite` | 4.3.5 | Configuração em CSS (`@theme`), sem `tailwind.config.js` |
| `vite-plugin-pwa` | 2.0.0 | Node ≥ 20.19; peer `vite ^8`, `workbox-build ^7.4.1` e `workbox-window ^7.4.1` |
| `@vite-pwa/assets-generator` | 2.0.0 | Gera os ícones a partir de um SVG no build |
| `workbox-window` | 7.4.1 | — |
| `typescript` | ~7.0.2 | `tsc -b` nativo |
| `zustand` | 5.1.0 | — |
| `lucide-react` | 1.89.0 | — |
| `@fontsource-variable/saira`, `/geist`, `/geist-mono` | 5.3.1 | Fontes auto-hospedadas e precacheadas |
| `vitest` | 5.1.2 | Peer `vite ^6.4 \|\| ^7 \|\| ^8` |
| `@types/react` / `@types/react-dom` / `@types/node` | 19.3.3 / 19.3.0 / 26.6.11 | — |

Os workflows usam `actions/checkout@v7`, `actions/setup-node@v7`, `actions/configure-pages@v6`,
`actions/upload-pages-artifact@v5` e `actions/deploy-pages@v5`. A combinação acima passou em
`tsc -b && vite build` e `vite preview`, servindo `/cs2-arena/manifest.webmanifest` com HTTP 200.

### 8.2 `package.json`

```json
{
  "name": "cs2-arena",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=22.22.0" },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@fontsource-variable/geist": "^5.3.1",
    "@fontsource-variable/geist-mono": "^5.3.1",
    "@fontsource-variable/saira": "^5.3.1",
    "lucide-react": "^1.89.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router": "^8.5.3",
    "zustand": "^5.1.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.5",
    "@types/node": "^26.6.11",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "@vite-pwa/assets-generator": "^2.0.0",
    "@vitejs/plugin-react": "^6.3.1",
    "tailwindcss": "^4.3.5",
    "typescript": "~7.0.2",
    "vite": "^8.4.2",
    "vite-plugin-pwa": "^2.0.0",
    "vitest": "^5.1.2",
    "workbox-window": "^7.4.1"
  }
}
```

### 8.3 `vite.config.ts`

```ts
/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const BG = '#0A0B0F' // = --color-bg (theme_color, background_color, fundo do ícone maskable)

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.BASE_PATH || '/cs2-arena/' // o CI injeta a partir do configure-pages

  return {
    base,
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',   // há formulários (placar, link): o usuário decide quando atualizar
        injectRegister: false,    // o registro é feito pelo useRegisterSW (ReloadPrompt)
        includeAssets: ['robots.txt'],
        pwaAssets: { config: true, overrideManifestIcons: true }, // ícones gerados de public/logo.svg
        manifest: {
          id: base,               // identidade do app instalado: NUNCA mude depois do lançamento
          name: 'CS2 Arena — Campeonatos de CS2',
          short_name: 'CS2 Arena',
          description:
            'Campeonatos amadores de Counter-Strike 2: inscreva seu time, faça check-in, acompanhe chaves, ' +
            'partidas, ranking e o Hall da Fama.',
          lang: 'pt-BR',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any',     // a chave fica melhor em paisagem
          theme_color: BG,
          background_color: BG,
          categories: ['games', 'sports'],
          launch_handler: { client_mode: ['navigate-existing', 'auto'] },
          shortcuts: [
            { name: 'Minhas partidas', short_name: 'Partidas', url: `${base}#/minhas-partidas`,
              icons: [{ src: 'shortcuts/partidas-96.png', sizes: '96x96', type: 'image/png' }] },
            { name: 'Campeonatos', short_name: 'Campeonatos', url: `${base}#/campeonatos`,
              icons: [{ src: 'shortcuts/campeonatos-96.png', sizes: '96x96', type: 'image/png' }] },
            { name: 'Ranking', short_name: 'Ranking', url: `${base}#/ranking`,
              icons: [{ src: 'shortcuts/ranking-96.png', sizes: '96x96', type: 'image/png' }] },
          ],
          screenshots: [
            { src: 'screenshots/mobile-inicio.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Início com suas partidas e pendências' },
            { src: 'screenshots/mobile-sala.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Sala da partida com check-in e placar' },
            { src: 'screenshots/desktop-chave.png', sizes: '1920x1080', type: 'image/png', form_factor: 'wide', label: 'Chave de eliminação dupla' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,avif,woff2}'],
          // fontes: só latin e latin-ext entram no precache (pt-BR); as demais continuam sob demanda
          globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,vietnamese}-*.woff2'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              // logos e avatares externos (URL colada pelo usuário)
              urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'imagens-externas',
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false, type: 'module', navigateFallback: 'index.html' },
      }),
    ],
    test: { include: ['src/**/*.test.ts'], environment: 'node' },
  }
})
```

**Configuração de TypeScript:**

- **`tsconfig.app.json`** é o do template `create-vite` react-ts (target ES2023, `moduleResolution: "bundler"`,
  `verbatimModuleSyntax`, `erasableSyntaxOnly`, `jsx: "react-jsx"`, `noEmit`), mais:
  - `"strict": true`;
  - `"paths": { "@/*": ["./src/*"] }`;
  - `"types": ["vite/client", "vite-plugin-pwa/react", "vite-plugin-pwa/info"]`.
- **`tsconfig.node.json`** usa `module: "nodenext"` e `"include": ["vite.config.ts", "pwa-assets.config.ts"]`.

### 8.4 Ícones: `public/logo.svg` e `pwa-assets.config.ts`

O logo é **original**: um monograma "A" construído com a mira (crosshair) do CS em âmbar `#FFB21A`.

| Item | Regra |
|---|---|
| Arquivo | `viewBox 0 0 512 512`, fundo transparente, glifo ocupando cerca de 80% |
| Proibido | Não usa o logo do CS2, da Valve, da GamersClub nem da FACEIT |
| Também é | O `favicon.svg` |

```ts
// pwa-assets.config.ts
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const BG = '#0A0B0F'
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // os padrões são padding 0.3 e fundo BRANCO: ficariam péssimos no tema escuro
    maskable: { ...minimal2023Preset.maskable, sizes: [192, 512], padding: 0.2, resizeOptions: { background: BG, fit: 'contain' } },
    apple: { ...minimal2023Preset.apple, padding: 0.15, resizeOptions: { background: BG, fit: 'contain' } },
  },
  images: ['public/logo.svg'],
})
```

**O que o build gera:** `favicon.ico` (48), `pwa-64/192/512x512.png`, `maskable-icon-192/512x512.png` e
`apple-touch-icon-180x180.png`.

- Esses PNGs são gerados no dev e no build e **não são commitados**.
- O plugin injeta no `index.html`, já com o prefixo `/cs2-arena/`, o manifest, `theme-color`, os favicons e o
  apple-touch-icon. **Não repita** essas tags à mão.

**O que você commita:**

- os ícones de atalho (96×96, glifo âmbar sobre `#0A0B0F`) em `public/shortcuts/`;
- as screenshots em `public/screenshots/`.

**Regras das screenshots:**

| Formato | Tamanho e quantidade |
|---|---|
| `narrow` | 1080×1920, de 2 a 4 |
| `wide` | 1920×1080, 1 ou 2 |

- Só PNG ou JPEG.
- Mesma proporção dentro de cada `form_factor`.
- Como capturar: modo dispositivo de 360×640 com DPR 3 e "Capture screenshot".

**Splash do iOS:** fica para depois do MVP. `createAppleSplashScreens` gera dezenas de `<link>`.

### 8.5 `index.html`

```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>CS2 Arena</title>
    <meta name="description" content="Campeonatos amadores de Counter-Strike 2: inscrições, chaves, partidas e ranking." />
    <meta name="color-scheme" content="dark" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="CS2 Arena" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="format-detection" content="telephone=no" />
    <meta property="og:title" content="CS2 Arena" />
    <meta property="og:description" content="Campeonatos amadores de Counter-Strike 2." />
    <meta property="og:image" content="og-image.png" /> <!-- 1200×630 em public/; Discord e WhatsApp pedem URL absoluta: o vite.config.ts troca pelo SITE_URL do deploy -->
    <!-- manifest, theme-color, favicons e apple-touch-icon são injetados pelo vite-plugin-pwa (pwaAssets) -->
    <style>html,body{background:#0A0B0F}</style> <!-- evita o flash branco antes do CSS -->
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- **`black-translucent`.** O conteúdo passa por baixo da status bar do iOS. O header compensa com `pt-safe` (§3.6).
- **Prévia de links.** Com hash routing, toda URL compartilhada mostra a **mesma** prévia, o que é aceitável. O
  `og:image` é a arte genérica do app (logo e o texto "Campeonatos de CS2"), sem nenhum time real.

### 8.6 `src/main.tsx` e `src/router.tsx`

```tsx
// src/main.tsx
import './pwa/install' // PRIMEIRA linha: captura o beforeinstallprompt antes do React montar
import '@fontsource-variable/saira/wdth.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './router'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
```

```tsx
// src/router.tsx
import type { ComponentType } from 'react'
import { createHashRouter, type RouteObject } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { AppSplash } from '@/components/layout/AppSplash'
import { RouteError } from '@/components/layout/RouteError'

const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })

const routes: RouteObject[] = [
  { path: '/login', lazy: page(() => import('@/pages/Login')), ErrorBoundary: RouteError, HydrateFallback: AppSplash },
  {
    path: '/',
    Component: AppShell,
    ErrorBoundary: RouteError,
    HydrateFallback: AppSplash, // tela de abertura enquanto o primeiro chunk lazy carrega
    children: [
      { index: true, lazy: page(() => import('@/pages/Home')) },
      { path: 'notificacoes', lazy: page(() => import('@/pages/Notifications')) },
      { path: 'perfil', lazy: page(() => import('@/pages/Profile')) },
      { path: 'campeonatos', lazy: page(() => import('@/pages/Tournaments')) },
      { path: 'campeonatos/:id', lazy: page(() => import('@/pages/Tournament')) },
      { path: 'campeonatos/:id/inscricao', lazy: page(() => import('@/pages/TournamentRegister')) },
      { path: 'partidas/:id', lazy: page(() => import('@/pages/MatchRoom')) },
      { path: 'minhas-partidas', lazy: page(() => import('@/pages/MyMatches')) },
      { path: 'times', lazy: page(() => import('@/pages/Teams')) },
      { path: 'times/novo', lazy: page(() => import('@/pages/TeamCreate')) },
      { path: 'times/:id', lazy: page(() => import('@/pages/Team')) },
      { path: 'times/:id/gerenciar', lazy: page(() => import('@/pages/TeamManage')) },
      { path: 'jogadores/:id', lazy: page(() => import('@/pages/Player')) },
      { path: 'free-agents', lazy: page(() => import('@/pages/FreeAgents')) },
      { path: 'ranking', lazy: page(() => import('@/pages/Ranking')) },
      { path: 'hall-da-fama', lazy: page(() => import('@/pages/HallOfFame')) },
      { path: 'historico', lazy: page(() => import('@/pages/History')) },
      { path: 'suporte', lazy: page(() => import('@/pages/Support')) },
      {
        path: 'admin',
        lazy: page(() => import('@/pages/admin/AdminShell')), // contém o guard RequireAdmin e a subnavegação (§4.6)
        children: [
          { index: true, lazy: page(() => import('@/pages/admin/Dashboard')) },
          { path: 'campeonatos', lazy: page(() => import('@/pages/admin/Tournaments')) },
          { path: 'campeonatos/novo', lazy: page(() => import('@/pages/admin/TournamentWizard')) },
          { path: 'campeonatos/:id', lazy: page(() => import('@/pages/admin/TournamentManage')) },
          { path: 'campeonatos/:id/editar', lazy: page(() => import('@/pages/admin/TournamentWizard')) },
          { path: 'disputas', lazy: page(() => import('@/pages/admin/Disputes')) },
          { path: 'disputas/:id', lazy: page(() => import('@/pages/admin/Dispute')) },
          { path: 'partidas', lazy: page(() => import('@/pages/admin/Matches')) },
          { path: 'times', lazy: page(() => import('@/pages/admin/Teams')) },
          { path: 'usuarios', lazy: page(() => import('@/pages/admin/Users')) },
          { path: 'suporte', lazy: page(() => import('@/pages/admin/Support')) },
          { path: 'auditoria', lazy: page(() => import('@/pages/admin/Audit')) },
          { path: 'sistema', lazy: page(() => import('@/pages/admin/System')) },
        ],
      },
      { path: '*', lazy: page(() => import('@/pages/NotFound')) },
    ],
  },
]

export const router = createHashRouter(routes) // criado UMA vez, fora da árvore React
```

- **`/login` fica fora do `AppShell`.** É uma tela cheia, sem navegação (Apêndice B). Todas as outras rotas do SPEC
  vivem dentro do shell.
- **`AppSplash`.** É o logo de 64px centralizado sobre `bg` com `bg-ambient`, mais o texto "CS2 Arena" em
  `font-heading`. Fica igual ao fundo do manifest, então a troca entre o splash do sistema e o app não pisca.
- **`RouteError`.** É um EmptyState com `TriangleAlert` e o texto "Algo deu errado nesta tela", com os botões
  "Tentar de novo" (recarrega a rota) e "Ir para o início". Em dev, mostra a stack num `<details>`.
- **No `AppShell`.** Ficam o `<ScrollRestoration />`, o `<NavProgress />`, o `<ReloadPrompt />`, o
  `<OfflinePill />`, a região de toasts e o relógio único `useNow` (§5.12), que dispara o `processDeadlines` do SPEC
  ao abrir o app e a cada minuto.
  - `NavProgress`: `fixed top-[env(safe-area-inset-top)] inset-x-0 z-(--z-progress) h-0.5 bg-brand
    origin-left`. Anima `scale-x` enquanto `useNavigation().state !== 'idle'` e só aparece depois de 150ms.
- **Hash routing tem custos conhecidos.**
  - Âncoras `#secao` não funcionam (use `scrollIntoView`).
  - Um OAuth futuro (Steam OpenID ou Supabase) deve devolver dados por query (`?code=`), não pelo fragmento.

### 8.7 Instalação: `src/pwa/install.ts` e `useInstallPrompt`

```ts
// src/pwa/install.ts — importado na primeira linha do main.tsx
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt(): Promise<void>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as BeforeInstallPromptEvent
  emit()
})
window.addEventListener('appinstalled', () => {
  deferred = null
  localStorage.setItem('cs2a:installed', '1')
  emit()
})

export const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
export const getDeferred = () => deferred
export async function promptInstall() {
  if (!deferred) return 'unavailable' as const
  const ev = deferred
  deferred = null // o prompt() só pode ser chamado uma vez por evento
  emit()
  await ev.prompt()
  return (await ev.userChoice).outcome
}
export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isInAppBrowser = () => /Instagram|FBAN|FBAV|WhatsApp|Line\//i.test(navigator.userAgent)
```

```ts
// src/pwa/useInstallPrompt.ts
import { useSyncExternalStore } from 'react'
import { getDeferred, isIOS, isInAppBrowser, isStandalone, promptInstall, subscribe } from './install'

const KEY = 'cs2a:install-dismissed-until'
export function useInstallPrompt() {
  const deferred = useSyncExternalStore(subscribe, getDeferred, () => null)
  const standalone = isStandalone()
  const dismissedUntil = Number(localStorage.getItem(KEY) ?? 0)
  return {
    canPrompt: !!deferred && !standalone,
    showIOSHint: isIOS() && !standalone,
    inAppBrowser: isInAppBrowser(),
    standalone,
    cardDismissed: Date.now() < dismissedUntil,
    dismissCard: () => localStorage.setItem(KEY, String(Date.now() + 14 * 864e5)),
    promptInstall,
  }
}
```

- **iOS e Safari não têm `beforeinstallprompt`.** Só existe a instrução manual (sheet da §5.22). No iOS 26, todo
  site adicionado à Tela de Início abre como web app, e os atalhos (`shortcuts`) não funcionam.
- **`<install>` (origin trial no Chrome/Edge 148–153).** É uma melhoria futura: detecte com
  `'HTMLInstallElement' in window` e mantenha o `beforeinstallprompt` como caminho principal. O manifest já tem o `id`
  que ele exige.

### 8.8 Atualização: `src/pwa/ReloadPrompt.tsx`

```tsx
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/components/ui/Button'

export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      if (!r) return
      setInterval(async () => {
        if (r.installing || !navigator.onLine) return
        const resp = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } })
        if (resp.status === 200) await r.update()
      }, 60 * 60 * 1000) // checa a cada hora
    },
  })
  if (!needRefresh) return null
  return (
    <div role="status" className="toast-region fixed inset-x-3 z-(--z-toast) rounded-2xl bg-surface-3 p-4 shadow-raised animate-fade-up md:inset-x-auto md:right-6 md:w-96">
      <p className="text-sm font-semibold">Nova versão do CS2 Arena disponível</p>
      <p className="mt-0.5 text-[13px] text-fg-muted">Atualize quando terminar o que está fazendo.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" size="md" className="flex-1" onClick={() => updateServiceWorker(true)}>Atualizar</Button>
        <Button variant="ghost" size="md" onClick={() => setNeedRefresh(false)}>Depois</Button>
      </div>
    </div>
  )
}
```

- **Por que `prompt` e não `autoUpdate`.** Um reload automático pode apagar um placar ou link que está sendo
  digitado. Não troque de estratégia depois do lançamento: a documentação do plugin avisa que a migração é dolorosa.
- **"Pronto para uso offline".** Não exibimos esse aviso: é ruído. O toast de atualização é o único aviso do SW.
- **Cache do GitHub Pages.** O Pages manda `Cache-Control: max-age=600` e não aceita headers customizados. Os assets
  do Vite têm hash, e o navegador ignora o cache HTTP ao checar o `sw.js`.

### 8.9 Recursos do app instalado

- **Badge no ícone.** Espelha o contador de notificações não lidas. O `navigator.setAppBadge` só existe em alguns
  navegadores e no iOS 16.4+ instalado, por isso o efeito confere antes de usar:

  ```ts
  useEffect(() => {
    if (!('setAppBadge' in navigator)) return
    if (unread > 0) void navigator.setAppBadge(unread)
    else void navigator.clearAppBadge()
  }, [unread])
  ```
- **Offline.** O `useOnline()` usa `useSyncExternalStore` com `navigator.onLine` e os eventos `online`/`offline`, e
  mostra a pílula da §5.22. Como tudo é precacheado e os dados estão no `localStorage`, o app funciona inteiro offline.
  Só imagens externas novas e os links da GamersClub precisam de rede.
- **Compartilhar.** Times, partidas e campeonatos usam
  `navigator.share({ title, url: \`${location.origin}${import.meta.env.BASE_URL}#/times/${id}\` })`. Sem a API, o
  fallback é `navigator.clipboard.writeText` mais o toast "Link copiado".
- **Persistência dos dados.** Sem servidor, todo o estado está no `localStorage`, e o Safari pode apagar o
  armazenamento de **sites não instalados** depois de 7 dias sem uso. Por isso:
  1. Depois da instalação ou da criação do primeiro time, chame `navigator.storage?.persist?.()`.
  2. O card de instalação da Início cita o benefício ("seus dados ficam guardados neste aparelho").
  3. Perfil › Dados tem "Exportar meus dados (JSON)" e "Importar"; o admin tem o mesmo em `/admin/sistema`.
- **Tela de abertura** (Android): a cor de fundo vem do manifest (#0A0B0F) e o ícone é o `pwa-512`.

### 8.10 Deploy: `.github/workflows/deploy.yml`

```yaml
name: Deploy CS2 Arena (GitHub Pages)
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm
      - id: pages
        uses: actions/configure-pages@v6
      - run: npm ci
      - run: npm test
      - run: npm run build
        env:
          BASE_PATH: ${{ steps.pages.outputs.base_path }}/   # '/cs2-arena/' (ou '/' com domínio próprio)
          SITE_URL: ${{ steps.pages.outputs.base_url }}      # URL absoluta do og:image (vite.config.ts)
      - uses: actions/upload-pages-artifact@v5
        with:
          path: ./dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

- **Configuração do Pages.** Em Settings → Pages → Build and deployment, escolha a fonte **GitHub Actions**. Com
  deploy por Actions não há Jekyll, então `.nojekyll` é desnecessário.
- **Domínio próprio.** Se um dia houver, o `base` passa a ser `/` e o `id` do manifest muda: o app instalado vira
  "outro app". Decida isso **antes** de divulgar a instalação.
- **Lock gerado no Windows.** Se o `npm ci` no Ubuntu reclamar de binding nativo (rolldown, sharp, lightningcss ou
  `@tailwindcss/oxide`), apague `node_modules` e `package-lock.json`, rode `npm install` de novo e commite o novo lock.
- **Para fixar por SHA** (mais seguro):

  | Action | Versão | SHA |
  |---|---|---|
  | `checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
  | `setup-node` | v7.1.0 | `949feb2413d6458794dcd2491c4babbbce0c15c1` |
  | `configure-pages` | v6.0.0 | `45bfe0192ca1faeb007ade9deae92b16b8254a0d` |
  | `upload-pages-artifact` | v5.0.0 | `fc324d3547104276b827a68afc52ff2a11cc49c9` |
  | `deploy-pages` | v5.0.1 | `368f82528645a54fb793d4d04e342629a3f51346` |

### 8.11 Como validar o PWA

1. Rode `npm run build && npm run preview` e abra `http://localhost:4173/cs2-arena/`. Como localhost é contexto
   seguro, o SW funciona.
2. No Chrome DevTools:
   - Application → Manifest: instalabilidade, ícones (incluindo o maskable) e screenshots.
   - Application → Service Workers: confira o modo offline.

   O Lighthouse 12 não tem mais a categoria PWA, então não dependa dela.
3. **Android físico.** Use `chrome://inspect` com port forwarding da porta 4173, ou teste direto no Pages. Instale,
   abra pelo ícone e confira a bottom nav sobre a barra de gestos.
4. **iPhone** (no Pages, por HTTPS): Adicionar à Tela de Início, depois abrir pelo ícone. Confira:
   - o header sob a status bar `black-translucent`;
   - a bottom nav sobre o home indicator;
   - a cor das barras do Safari 26, que vem do `body` e dos elementos fixos.
5. **Atualização.** Faça um novo deploy e abra o app instalado: o toast "Nova versão…" aparece, e "Atualizar"
   recarrega sem perder a sessão.

---

## 9. Anti-padrões

### 9.1 Marca, propriedade e dados

| Não faça | Faça |
|---|---|
| Copiar logo, nome, mascote ou a combinação exata de cores de FACEIT (laranja e preto) ou GamersClub (verde e a fonte Teko) | Use a identidade própria: âmbar `#FFB21A`, Saira + Geist e o monograma-mira do CS2 Arena. Das referências, aproveitamos **padrões** (hierarquia, densidade, fluxos), não a aparência |
| Reproduzir uma tela de referência pixel a pixel | Recombine os padrões da §1.2 e documente a origem de cada um na tabela de referências |
| Usar o logo do CS2, da Valve, da Steam, da GamersClub ou da FACEIT (inclusive no botão "Entrar com Steam") | Use ícone genérico (`LogIn` ou `Gamepad2`). "GamersClub" e "Steam" aparecem **só em texto** |
| Usar logos ou nomes de times profissionais reais, ou nomes que os imitem (o nome de um time real com "Jr." ou "Academy") | Use times fictícios do seed, com o `TeamLogo` gerado a partir da tag e da cor (§5.5) |
| Usar nicks de jogadores profissionais reais no seed | Use nicks inventados e verossímeis ("kvn", "brz", "tigrão") |
| Usar arte oficial de mapas, agentes ou skins do CS2 | Mapas são chips de texto (Mirage, Inferno…). Fundos de mapa, se houver, são gradientes gerados |
| Inventar números de engajamento ("1.2k assistindo", "ao vivo com 300 espectadores") | Mostre só dados que o sistema tem |
| Fazer promessas sobre dinheiro real ("saque já") | Premiação é texto livre do organizador, exibido como informado |

### 9.2 Visual

- **Cor.**
  - Nunca use hex solto ou a paleta padrão do Tailwind: ela foi removida (§2.15).
  - Nunca monte classes de cor por concatenação.
- **Brilho em tudo.** O glow âmbar é reservado a: CTA principal, pendência sua, campeão e o botão de navegação
  "Partida". Fora o glow fixo da navegação, **no máximo dois** elementos com glow por viewport (§2.10).
- **Cor de usuário crua.** Cores escolhidas pelos usuários (`team.color`, `bannerColors`) nunca pintam grandes áreas
  sem mistura: entram em logos pequenos, em brilhos a 14% ou misturadas com o fundo (`banner-generated`, §2.7).
- **Estética "gamer RGB".** Nada de gradientes arco-íris, neon em textos longos, bordas animadas em cards comuns,
  fontes "techno" ou glitch.
- **Tipografia.**
  - Saira (`font-heading`) só em títulos, abas, CTAs, placares e números; nunca em parágrafos.
  - Nada de terceira família de fonte.
  - Caixa alta **digitada** na string é proibida: use `uppercase`.
- **Números.** Placares, contagens, Elo e tabelas sempre com `tabular-nums` (já incluso em `font-score`).
- **Ícones.** Só `lucide-react`, com traço 1.75 (2.25 quando ativo). Nada de emoji como ícone nem mistura de
  bibliotecas.
- **Bordas pesadas.** Separe por **camadas de superfície** (§2.1), não por borda de 1px clara em todo card.
- **Cards com sombra preta** sobre fundo preto não aparecem. Use as sombras da §2.10, que têm hairline interna.
- **Foto e banner** sem o gradiente de legibilidade (§2.7) sob o texto.

### 9.3 Layout e navegação

- **Bottom nav.**
  - Mais de 5 posições, rótulos escondidos ou ícone sem texto.
  - Escondê-la ao rolar: ela fica fixa e só sai com o teclado aberto.
- **Hambúrguer no desktop.** A partir de xl a navegação é a sidebar visível.
- **Ação principal só no drawer.** O que é frequente fica na barra, no header ou no corpo da página.
- **Rolagem horizontal da página.** Só carrosséis, abas e a chave rolam na horizontal, dentro do próprio container.
- **Tabela larga com scroll horizontal no mobile** sem alternativa. Use a versão em cards (§5.8).
- **Carrossel automático** (autoplay). O usuário controla tudo.
- **Rolagem infinita** em ranking, histórico e listas do admin. Use "Carregar mais" com contagem ("Mostrando 20 de
  64"), preservando o rodapé e a posição.
- **`100vh`** no mobile. Use `dvh`, `svh` e as safe areas (§3.6).
- **`z-index` arbitrário.** Use os tokens da §2.12.
- **Modal sobre modal.** No máximo um sheet por vez. Uma confirmação dentro de um sheet substitui o conteúdo dele.
- **Toast dentro de dialog** e toast para erro de formulário. O erro fica no campo.

### 9.4 Interação e conteúdo

- **Informação só no hover.** Tooltips complementam e nunca são a única fonte de um dado.
- **Botão desabilitado sem explicação.** Mostre o motivo ao lado ("Inscrições abrem em 2d 04h"). Se o botão não tem
  sentido para o usuário, não o mostre.
- **Placeholder como rótulo**, e confirmação com "OK", "Sim" ou "Não".
- **Pedido de instalação na primeira visita.** O card de instalação só aparece depois de engajamento (§5.22).
- **Pedido de permissão de notificação ao carregar.** O MVP não tem Web Push. Se um dia tiver, o pedido só acontece
  depois de um gesto explícito ("Avisar quando o check-in abrir").
- **Dependências pesadas.** Nada de UI kits, bibliotecas de chave, de gráficos ou de animação (Framer Motion, Lottie):
  CSS e SVG próprios bastam.
- **`!important`** fora do bloco de movimento reduzido.

---

## 10. Conteúdo e formatação (pt-BR)

### 10.1 Voz e tom

- **Voz.** Direta, em segunda pessoa ("você", "seu time") e no presente. Frases curtas, com o verbo primeiro nos
  botões.
- **Tom.** Competitivo e confiável, como um organizador experiente. Nada de gírias forçadas ou memes na interface;
  o "GG" aparece no máximo na celebração de título.
- **Jargão.** Termos consagrados no CS brasileiro ficam como a comunidade fala: check-in, lobby, W.O., MD3, seed,
  free agent, Elo, mapa, round, capitão, coach, LFT e LFP. Na primeira ocorrência de cada tela, explique com
  `<abbr>` (§7.6).
- **Erros.**
  - Diga o que aconteceu e como resolver, sem culpar o usuário e sem códigos técnicos.
  - Evite: "Erro 422: payload inválido".
  - Prefira: "O placar não fecha: em MD1, o vencedor precisa ter pelo menos 13 rounds."

### 10.2 Glossário da interface

| Use | Não use | Observação |
|---|---|---|
| Campeonato | Torneio, Copa (como termo genérico) | Exceção: o rótulo "Torneios" na bottom nav, por espaço (§4.1). "Copa" pode estar no **nome** do campeonato |
| Partida | Jogo, Match | "Sala da partida" é a página `/partidas/:id` |
| Chave | Bracket, Tabela | Para eliminação. Para grupos, use "Grupo"; para suíço, "Suíço" |
| Estágio | Fase, Etapa | "Estágio 1 · Suíço", "Estágio 2 · Playoffs" |
| Rodada | Round (para rodadas da chave) | "Round" é só a rodada de dentro do mapa |
| Informar placar | Reportar resultado | O SPEC fala em "reporte"; na interface o verbo é "informar" |
| Confirmar placar / Contestar | Aceitar / Rejeitar | — |
| Disputa | Contestação, Recurso | Estado em que o admin decide |
| Time | Equipe, Clã | — |
| Elenco | Roster, Lineup | Titulares, reservas e coach |
| Inscrever time | Registrar, Participar | — |
| Free agents | Agentes livres | O mural é "Free agents"; os anúncios são "Procura time" (LFT) e "Procura jogadores" (LFP) |
| Arquivado | Apagado, Deletado | Campeonatos "apagados" pelo admin aparecem como **Arquivado** |
| Sair | Logout, Deslogar | — |

### 10.3 Formatação (`src/lib/format.ts`)

Toda formatação usa `Intl` com `'pt-BR'`. Nenhuma string de data ou número é montada à mão.

| Dado | Formato | Exemplo |
|---|---|---|
| Data e hora de partida | dia da semana curto, `dd/MM · HH:mm` | Ter, 05/05 · 20:00 |
| Data por extenso (títulos, timeline) | `d MMM yyyy`, mês curto e minúsculo, sem ponto | 14 dez 2026 |
| Overline de card | maiúsculas via CSS | SÁB, 14 DEZ · 20:00 |
| Hora | 24h, sempre `HH:mm` | 20:00 (nunca "8 PM" ou "20h00") |
| Relativo (até 7 dias) | `Intl.RelativeTimeFormat` com `numeric: 'auto'` | agora · há 5 min · há 2 h · ontem · há 3 dias |
| Relativo (mais de 7 dias) | data curta | 14/12 |
| Contagem regressiva | §5.12 | 12m 30s · 3h 12m · 2d 04h |
| Fuso horário | o do aparelho; nas regras do campeonato, "Horário de Brasília (UTC−3)" quando o fuso do aparelho for outro | — |
| Inteiros | separador de milhar com ponto | 1.120 · 12.500 |
| Percentual | vírgula decimal, uma casa | 62,5% |
| Dinheiro | `style: 'currency', currency: 'BRL'` | R$ 500,00 |
| Ordinal | `º` | 1º · 2º · 3º |
| Placar | meia-risca, sem espaços | 13–9 · 2–1 |
| Variação | seta mais número | ▲ 2 · ▼ 1 · – |
| Recorde | V-D (ou V-E-D quando há empate) | 14V 6D · 3-1 (no suíço) |
| Tag de time | 2 a 5 caracteres, maiúsculas guardadas no dado | FNX |

**Plurais.** `Intl.PluralRules('pt-BR')` com o helper `plural(n, 'time', 'times')`, que gera "1 time", "2 times" e
"0 partidas". Nunca escreva "time(s)".

**Limites de texto:**

| Campo | Limite na exibição | Comportamento |
|---|---|---|
| Nick | 16 caracteres | `truncate` |
| Nome do time | 24 caracteres | `truncate` (a tag cobre os espaços estreitos) |
| Nome do campeonato | 48 caracteres | `line-clamp-2` |
| Mensagens | — | `line-clamp-3` com "Ver mais" |

### 10.4 Botões e microcopy por fluxo

| Momento | Título / texto | Botões |
|---|---|---|
| Inscrição | "Inscrever {time} na {campeonato}" · "Escolha 5 titulares e até 2 reservas. O elenco fica travado durante o campeonato." | Inscrever time · Cancelar |
| Check-in aberto | "Check-in aberto" · "Fecha em 12m 30s. Sem check-in, o time perde por W.O." | Fazer check-in |
| Sala pronta | "Tudo pronto. Joguem na GamersClub" · passo a passo de 4 itens | Copiar código · Abrir GamersClub · Informar placar |
| Informar | "Informar placar" · "O link da partida na GamersClub é a prova em caso de disputa." | Enviar placar · Cancelar |
| Confirmar | "{TAG} informou 2–1" · "Confirma automaticamente em 58 min." | Está correto · Contestar |
| Contestar | "Contestar placar" · "Informe o placar correto e o link. Um admin vai analisar." | Abrir disputa · Voltar |
| W.O. | "Vitória por W.O." · "{TAG} não fez check-in a tempo." | Ver chave |
| Arquivar (admin) | "Arquivar {campeonato}?" · "Ele sai das listas e vai para Histórico › Arquivadas. Você pode reativar depois." | Arquivar campeonato · Cancelar |
| Sair do time | "Sair do {time}?" · "Você perde acesso às partidas do time. O capitão pode convidar você de novo." | Sair do time · Ficar |

### 10.5 Notificações (texto padrão)

| Tipo | Título | Corpo |
|---|---|---|
| `match_scheduled` | Partida marcada | {Campeonato} · vs {TAG} · Sáb, 14/12 · 20:00 |
| `checkin_open` | Check-in aberto | Faça o check-in até 19:55 contra {TAG}. |
| `match_ready` | Sala pronta | Os dois times fizeram check-in. Código: {código}. |
| `opponent_reported` | Confirme o placar | {TAG} informou {placar}. Confirma sozinho em 60 min. |
| `result_confirmed` | Placar confirmado | {Seu time} {placar} {TAG} · {rodada}. |
| `dispute_opened` | Disputa aberta | A partida contra {TAG} está em análise. |
| `dispute_resolved` | Disputa resolvida | Resultado final: {placar}. |
| `walkover` | W.O. registrado | {Descrição do W.O.}. |
| `invite_received` | Convite para {time} | {Capitão} convidou você para o elenco. |
| `invite_accepted` | Convite aceito | {nick} entrou no {time}. |
| `join_request` | Pedido de entrada | {nick} quer entrar no {time}. |
| `registration_approved` | Inscrição aprovada | {time} está na {campeonato}. |
| `registration_rejected` | Inscrição recusada | {motivo, se houver}. |
| `tournament_started` | Começou: {campeonato} | Veja a chave e sua primeira partida. |
| `stage_advanced` | Novo estágio | {time} avançou para {estágio}. |
| `tournament_finished` | {campeonato} terminou | Campeão: {time}. |
| `support_reply` | Resposta do suporte | {assunto}. |
| `system` | (livre) | (livre) |

---

## Apêndice A — Estados da partida → UI

Esta é a tabela de referência para a sala da partida, o `MatchCard`, o carrossel, o botão central e as
notificações. "Sua ação" vale para um jogador do elenco: capitão ou qualquer jogador no check-in (SPEC).

| Status | Pílula (§5.4) | Herói da sala | Bloco principal | CTA (seu time) | Visitante / outro time | Botão central (§4.2) | Anel no carrossel (§5.18) |
|---|---|---|---|---|---|---|---|
| `pending` | A definir | "A definir" no lugar do time, com logo tracejado | "Aguardando o vencedor de {partida X}" | — | igual | não aponta para ela | tracejado com "?" |
| `scheduled` | Agendada | Data e hora em destaque, "VS" no lugar do placar | `Countdown block` até a abertura do check-in, mais os elencos | — (ou "Adicionar à agenda", P2) | igual | aponta, sem badge | `bg-brand` se for a próxima; `bg-white/25` nas demais |
| `checkin` | Check-in aberto | Overline "CHECK-IN" com `Countdown inline` | `CheckInPanel` (§5.24) | **Fazer check-in** (`xl`, fixo acima da nav) | indicadores dos dois times | aponta, anel girando e badge | gradiente âmbar → chama, **estático** |
| `ready`, antes do horário | Pronta | "vs" com o horário | `LobbyPanel`: código, senha, anfitrião e passos | Copiar código · **Informar placar** | sem código e senha (só para os elencos) | aponta e mostra a hora | `bg-info` |
| `ready`, depois do horário (Ao vivo) | Ao vivo | `frame-live` e pulso ao vivo | `LobbyPanel` | **Informar placar** | "Em andamento na GamersClub" | aponta, com o ponto "ao vivo" | gradiente `live → flame` e a pílula |
| `awaiting_confirmation`, você informou | Aguardando confirmação | Placar provisório em `text-fg-muted` com "(provisório)" | Resumo do seu reporte e `Countdown ring` da auto-confirmação | Editar placar (até a confirmação) | placar provisório | aponta | `bg-pending/40` |
| `awaiting_confirmation`, adversário informou | Confirme o placar | Placar provisório | `ConfirmScoreCard` (§5.24) | **Está correto** · Contestar | — | aponta e mostra o badge | `bg-pending` com ponto vermelho |
| `disputed` | Em disputa | Placar riscado e `stripes-dispute` | Os dois reportes lado a lado, mais mensagens com o admin | Enviar mensagem | "Em análise pela organização" | aponta | `bg-dispute` com o selo `Gavel` |
| `finished` | Finalizada | Placar final, vencedor em `win-fg` e o perdedor esmaecido | Mapas e rounds, a linha do tempo de eventos e o link da GamersClub | Ver chave · Próxima partida | igual | passa para a próxima | `bg-win` ou `bg-loss` (pela sua perspectiva) |
| `walkover` | W.O. | "W.O." no lugar do placar, com o vencedor destacado | Explicação: quem não fez check-in | Ver chave | igual | passa para a próxima | tracejado |
| `cancelled` | Cancelada | Herói em `grayscale opacity-60` | Motivo (do admin) | — | igual | passa para a próxima | tracejado |

- **Regras do herói.**
  - O placar provisório nunca usa as cores de vitória e derrota.
  - O link da GamersClub só aparece depois do reporte.
  - Código e senha da sala nunca aparecem para quem não está nos elencos.
- **Prioridade do botão central** (do mais urgente para o menos): Confirme o placar → Check-in aberto → Ao vivo →
  Pronta → próxima agendada → `#/campeonatos`.

---

## Apêndice B — Padrões de página

As medidas usam os tokens das seções anteriores. A ordem dos blocos é a do **mobile**; os ajustes por breakpoint vêm
depois da seta (→).

### B.1 Herói da sala da partida (`/partidas/:id`)

```
 ┌─────────────────────────────────────────────────────────┐
 │ COPA ARENA #4 · QUARTAS · MD3               [AO VIVO]   │ overline (link) + StatusPill
 │                                                         │
 │    (logo 64)          2 : 1            (logo 64)        │ logos 64 (md: 96) · placar text-score-lg
 │   FENIX GAMING      MAPA 3 de 3      KRAVEN ESPORTS     │ font-heading text-h3 / meta text-xs
 │   #4 · Elo 1.120                     #9 · Elo 1.060     │
 │                                                         │
 │  Sáb, 14/12 · 20:00  ·  Anfitrião: FNX  ·  [GamersClub ↗]│ rodapé text-xs text-fg-muted
 └─────────────────────────────────────────────────────────┘
```

- **Container.** `@container relative isolate overflow-hidden rounded-3xl bg-surface-1 px-4 py-5 shadow-card
  hud-corners md:px-8 md:py-8 xl:py-10`.
  - Fundo: dois brilhos radiais com as cores dos times, a 14%, um de cada lado:
    `bg-[radial-gradient(60%_80%_at_0%_50%,color-mix(in_oklab,var(--team-a)_14%,transparent),transparent),radial-gradient(60%_80%_at_100%_50%,color-mix(in_oklab,var(--team-b)_14%,transparent),transparent)]`,
    com `--team-a` e `--team-b` recebendo o hex de `team.color` via `style`. Em largura total no desktop (§3.7), os
    brilhos ficam longe um do outro e o centro escuro destaca o placar.
  - Opcional: `app-grain`.
- **Grade.** `grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 @3xl:gap-8`. Os times ficam
  centralizados em coluna. O nome usa `font-heading text-base md:text-h3 line-clamp-2`, e abaixo de 320px de
  container (`@max-xs`, aparelhos com menos de 352px) vira a tag. O `@container` no próprio herói é obrigatório para
  essa troca funcionar.
- **Placar.** `font-score text-score-lg`, com o "–" ou ":" em `text-fg-faint` (decorativo).
  - Lado vencedor: `text-fg`. Lado perdedor: `text-fg-subtle`.
  - Antes do jogo, o placar dá lugar a "VS" (`font-heading text-h2 text-fg-subtle`; em `fg-faint` mediria 2,9:1 e
    reprovaria até como texto grande) e à hora embaixo, em `font-score text-xl text-fg`.
- **Seu time.** O lado do seu time ganha o chip "Você" sob o nome.
- **Rodapé.** `mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-fg-muted`: a 360px ele
  quebra em duas linhas sem cortar o link.
- **Header.** Botão voltar; título "FNX vs KRV" e subtítulo "Copa Arena · Quartas · MD3" (tabela da §4.3). Como a
  sala tem herói, o título do header só aparece depois que o placar passa sob ele (§4.3), e o `<h1>` é um texto
  `sr-only` "Fenix Gaming vs Kraven Esports" dentro do herói.

**Corpo da sala:**

| Breakpoint | Organização |
|---|---|
| Mobile | Herói → bloco do estado (Apêndice A) → **Elencos** (dois cards, logo e 5 jogadores com avatar, nick e chip de função) → **Linha do tempo** (§5.20 `events`) → **Regras rápidas** (`<details>`) |
| lg | Herói em largura total → 2 colunas: bloco do estado e linha do tempo à esquerda, elencos na coluna de 22,5rem |
| xl | Herói em largura total → 3 colunas (`18rem · 1fr · 18rem`): elenco A · bloco do estado e linha do tempo · elenco B (§3.7). O bloco que pede ação é o mais largo |

### B.2 Início (`/`)

No celular, a Início segue o layout de referência do usuário: **header com avatar, saudação e contexto → carrossel
de círculos → cards → calendário em cards escuros com etiquetas → CTA âmbar largo**.

| Ordem | Bloco | Conteúdo |
|---|---|---|
| — | Saudação | **No mobile ela é o header** (avatar, "Olá, {nick}", subtítulo "FNX · #12 no ranking"), então não se repete no corpo. No md+, vira o `PageHeader`: "Boa noite, {nick}" (`text-h1`) com a linha de contexto ("2 pendências · próxima partida hoje às 20:00") |
| 1 | **Suas partidas** | Carrossel de círculos (§5.18), logo abaixo do header e sobre o `bg-ambient` do topo: é a assinatura da tela |
| 2 | **Pendências** | Se houver: Card Destaque empilhado (confirme o placar, faça check-in, convites). Some quando vazio |
| 3 | **Próxima partida** | `MatchCard card` com CTA. Sem time, vira o EmptyState "Crie seu time" |
| 4 | **Agenda** | Faixa semanal mais os cards de evento do dia (§5.19), com o link "Ver calendário" |
| 5 | **Campeonatos com inscrições abertas** | Carrossel de `TournamentCard` (`w-[85%] sm:w-80 snap-start`) no mobile; grade de 3 (xl) ou 4 (3xl) colunas no desktop, sem carrossel |
| 6 | **Top 5 do ranking** | Mini pódio mais as linhas 4 e 5, com o link "Ranking completo" |
| 7 | **Destaques** | Último campeão (frame-gold), maior subida no ranking e partida mais disputada |
| 8 | Card de instalação | §5.22, quando aplicável |

- **Um CTA âmbar largo, sempre.** A Início tem exatamente **um** botão `primary xl` em largura total visível na
  primeira dobra do celular: o da pendência mais urgente (no card de Pendências) ou, sem pendência, "Inscrever meu
  time" (capitão, com campeonato aberto) ou "Encontrar campeonato" (demais), no fim do bloco Próxima partida. Os
  outros CTAs da tela são `secondary`.
- **Visitante.** O topo vira um herói com `bg-ambient`, `hud-corners` e a mira gigante a 6%, o título "Campeonatos de
  CS2 para o seu time" (`text-display font-heading`), o texto "Inscreva-se, jogue na GamersClub e suba no ranking." e
  os CTAs "Entrar com Steam" (`primary xl`) e "Ver campeonatos" (`secondary xl`). Depois vêm os blocos 5, 6 e 7.
- **xl (bento de 12 colunas, §3.7).**
  - O carrossel "Suas partidas" fica no topo, em largura total (círculos de 80px, §5.18).
  - Linha 1: Próxima partida (8 colunas) e Pendências (4).
  - Linha 2: Agenda (8) e Top 5 (4).
  - Linha 3: Campeonatos abertos (12, grade de 3).
  - Linha 4: Destaques (12, grade de 3).
- **2xl+ (painel direito, §3.4).** Top 5 e "Notificações recentes" (5 itens) vão para o painel de 320px; no bento, a
  Agenda passa a ocupar 12 colunas e a grade de campeonatos vai a 4 colunas no 3xl.

### B.3 Demais páginas

| Página | Anatomia (mobile → desktop) |
|---|---|
| **Campeonatos** `/campeonatos` | Busca (`h-11`, `Search`) → FilterChips (Inscrições abertas · Em andamento · Em breve · Finalizados), com contagem → grade de `TournamentCard` (§3.7) → "Carregar mais". No desktop, a busca e os filtros ficam numa linha sticky |
| **Campeonato** `/campeonatos/:id` | Herói com banner (`h-40 md:h-56`, `banner-generated` ou imagem com fade, §2.7) e `hud-corners`, nome em `text-h1` (`<h1>`, §4.3), StatusPill, datas, formato, vagas e o CTA "Inscrever time" (fixo acima da nav no mobile) → abas Visão geral · Chaves · Partidas · Times · Regras. Na aba **Chaves**: `StageStepper` (§5.11) mais o seletor de estágio, e depois a chave, o grupo ou o suíço, em largura total (a coluna de Detalhes some nessa aba). Nas outras abas, no lg+, a coluna "Detalhes" (20rem) traz premiação, formato, MD, check-in, organizador e regras resumidas |
| **Inscrição** `/campeonatos/:id/inscricao` | Stepper de 3 passos: Elenco (seleção de titulares e reservas com checkboxes em linha) → Regras (aceite obrigatório) → Revisão. A barra de ação fica fixa embaixo |
| **Minhas partidas** | Abas Próximas · Ação pendente (badge) · Histórico · Calendário. Listas de `MatchCard` agrupadas por dia |
| **Time** `/times/:id` | `TeamHeader` (§5.27): banner com a cor do time, logo de 80 (md: 112) com `EloRing`, nome `text-h1`, tag, chips de posição, Elo, V-D e títulos, e as ações → abas **Visão geral** (forma + Informações + próxima e últimas partidas) · Elenco · Partidas (histórico cronológico) · Títulos (Timeline, §5.20) · Campeonatos |
| **Jogador** `/jogadores/:id` | Mesmo herói do time (§5.27) com avatar de 80, nick, nível GC, funções, time atual (link) e bio → StatCards → abas Visão geral · Partidas · Times (Timeline de `memberships`) |
| **Ranking** `/ranking` | Seletor de temporada → pódio (§5.24, `md:max-w-3xl` centralizado) → lista de `RankingRow` → no desktop, a tabela completa (§5.8), com as colunas Pos · Time · Pts · Elo · V-D · Forma · Δ. **Seletor de temporada:** com até 3 temporadas, `SegmentedControl` ("2026 · 2025 · Geral"); com mais, `<select>` nativo estilizado (§5.23) com a temporada ativa marcada "(atual)". A temporada fica na URL (`?temporada=2025`), para o link ser compartilhável |
| **Hall da Fama** | Herói dourado (§5.24) → "Mais títulos" (pódio) → Timeline `titles` com todos os campeões |
| **Histórico** | Abas Finalizadas · Arquivadas. Listas de `TournamentCard` compactos. Os arquivados levam a pílula "Arquivado" e, para o admin, o botão "Reativar" |
| **Free agents** | SegmentedControl "Procuram time · Procuram jogadores" → filtros (função, nível GC) → grade de `FreeAgentCard` → CTA "Publicar anúncio" |
| **Notificações** | Ação "Marcar todas como lidas" → grupos Hoje, Ontem, Esta semana e Antes, com `NotificationItem` |
| **Perfil** `/perfil` | Card do usuário → seções em lista (estilo ajustes do iOS, `rounded-2xl bg-surface-2 divide-y divide-line`): Dados do jogador · Time · Preferências (instalar app, movimento) · Dados (exportar e importar) · Trocar conta (demo) · Sair |
| **Login** `/login` | Tela cheia **sem navegação**, com `bg-ambient`, `app-grain` e a mira gigante a 6% cortada pela borda. No lg+, duas colunas: à esquerda o herói da marca, à direita o painel de entrada (`max-w-md`). Logo de 64, lockup "CS2 ARENA" (§2.16, `text-display font-heading`) e o texto "Campeonatos amadores de Counter-Strike 2". O CTA "Entrar com Steam" é `xl` com ícone genérico. Abaixo, "Contas de demonstração": 4 cards de perfil (Capitão, Jogador sem time, Jogador de time, Administrador), cada um com ícone, descrição e "Entrar como…". Rodapé: "A autenticação Steam (OpenID) será ligada em breve." |
| **Suporte** `/suporte` | Lista de tickets com StatusPill e o CTA "Abrir ticket" (sheet `md`) → conversa em bolhas (as minhas em `bg-brand/10`, as do admin em `surface-3` com o chip `admin`) |
| **Admin · Painel** | StatCards (disputas abertas, aguardando confirmação, check-ins vencendo, inscrições pendentes) → filas em cards com o CTA de cada item → atalhos. O chip "Admin" aparece no PageHeader |
| **Admin · Construtor** | Wizard com o `StageStepper` de 5 passos (Informações · Inscrições e regras · Estágios · Pontuação · Revisão), conteúdo em `max-w-3xl`. Barra de ação fixa com Voltar, "Salvar rascunho" e Avançar/Publicar. Avisos do `validateStagePlan` aparecem inline no estágio afetado (`tone.pending` para aviso, `tone.loss` para erro que bloqueia "Publicar"). Na Revisão, uma prévia da chave com times fictícios ("Time 1…16") |
| **Admin · Gerenciar campeonato** `/admin/campeonatos/:id` | Barra de ciclo de vida com a próxima ação → abas Inscrições · Seeds · Estágios e partidas · Configurações · Zona de risco (§5.29) |
| **Admin · listas** | `DataTable` (§5.8) com busca, filtros e ações por linha num menu `MoreHorizontal`. No mobile, vira cards |
| **404** | EmptyState (§5.16) centralizado verticalmente |

---

## Apêndice C — Checklist visual de PR

Marque todos antes de pedir revisão de qualquer PR com UI.

**Tokens e estilo**

- [ ] Só tokens: nenhum hex solto, nenhuma classe da paleta padrão do Tailwind e nenhum `z-index` ou duração fora
      dos tokens.
- [ ] Cores semânticas vindas de `tones.ts`, sem classes de cor montadas por string.
- [ ] Placares, contagens e números de tabela com `font-score` ou `tabular-nums`.
- [ ] Saira só em títulos, abas, CTAs e números. Caixa alta só via `uppercase`.
- [ ] Fora o glow da navegação, no máximo dois elementos com glow por viewport (§2.10), e no máximo uma animação de
      destaque (§6.1).
- [ ] Texto informativo com no mínimo 11px; `text-3xs` só em peças em negrito e caixa alta (§2.8).
- [ ] Cards com moldura (`frame-*`) sem `cardFill`; nenhuma variante disputando o mesmo `::before` (§5).

**Responsivo**

- [ ] Testado na matriz da §3.8: 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920 e 2560px, e em paisagem com 740×360 e
      844×390 (`short:`).
- [ ] Sem rolagem horizontal da página. Carrosséis e chave rolam dentro do próprio container.
- [ ] Conteúdo não fica sob o header, a bottom nav, o CTA fixo ou o home indicator (`pb-nav-safe` / `pb-cta-safe`).
- [ ] Todo `sticky` usa `--header-total` / `--sticky-top`, nunca `--header-h`.
- [ ] Componentes reutilizados usam container queries (`@md` = 448px para a troca celular → largo), não breakpoints
      de viewport.
- [ ] Com o teclado aberto (mobile), a bottom nav e o CTA fixo saem da frente.
- [ ] Em 1920px ou mais, formulários, pódio e grids respeitam as larguras máximas (§2.11).

**Estados**

- [ ] Vazio (§5.16), carregando (§5.17, só quando aplicável), erro, desabilitado com motivo e sucesso.
- [ ] Textos longos (nome de time com 24 caracteres, campeonato com 48) e números grandes (Elo 1.350, 12.500 pts).
- [ ] Visitante, jogador sem time, capitão e admin (troque de conta pelo seletor demo).

**Acessibilidade**

- [ ] Fluxo completo só com teclado, com foco visível e sem foco escondido sob as barras.
- [ ] Alvos de toque ≥ 44px. `aria-label` em todo `IconButton`, `aria-current` na navegação.
- [ ] Status com texto ou ícone, não só cor. Contraste conferido na §2.14.
- [ ] Sem violações sérias no axe. `prefers-reduced-motion` e `forced-colors` testados.

**Conteúdo**

- [ ] Textos em pt-BR seguindo o glossário (§10.2). Datas e números via `format.ts`.
- [ ] Botões com verbo e objeto. Destrutivos nomeiam a ação.
- [ ] Nenhuma marca ou logo de terceiros e nenhum time ou jogador profissional real (§9.1).

**PWA**

- [ ] A página funciona offline depois da primeira visita.
- [ ] Nada quebra em `display-mode: standalone`: o header respeita a status bar e não há link que dependa da barra
      de endereço.
- [ ] Links internos usam `<Link>`/`<NavLink>` (hash routing), nunca `href="/rota"` nem `#ancora`.
