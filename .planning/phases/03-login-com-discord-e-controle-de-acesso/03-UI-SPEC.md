---
phase: "3"
slug: "login-com-discord-e-controle-de-acesso"
status: approved
reviewed_at: "2026-12-04"
shadcn_initialized: true
preset: "radix-nova (código b2fA), reescrito com os tokens do clã na Fase 2"
created: "2026-12-04"
design_direction: "Síntese (sketch 001), herdada do 02-UI-SPEC.md sem mudanças"
extends: ".planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md"
---

# Phase 3 — UI Design Contract

> Contrato visual e de interação da fase "Login com Discord e controle de acesso". Gerado pelo gsd-ui-researcher, verificado pelo gsd-ui-checker.
> **Estende** o `02-UI-SPEC.md` (aprovado em 2026-11-27): tokens, escala de espaçamento, 4 tamanhos de fonte, 2 pesos, raio, faixas de tinta, botões, card e regras de contraste valem como estão. Este arquivo só acrescenta o que a fase precisa. Onde não diz nada, vale o da Fase 2.
> Base: `03-CONTEXT.md` (D-01 a D-28), `02-UI-SPEC.md`, o skill `sketch-findings-blog-no-law` e o código em `apps/web`. O que ficou em aberto foi decidido aqui e está em **Premissas**; as quatro escolhas que eram do autor foram respondidas em 2026-12-04 e estão em **Respostas do autor**.

---

## Superfícies desta fase

| # | Superfície | Rota / lugar | Decisões |
|---|-----------|--------------|----------|
| S1 | Botão "Entrar com Discord" e estado da sessão no header | faixa do topo (≥ 768px) e painel ☰ (< 768px) | D-22, D-23 |
| S2 | Menu da conta (avatar): Meu perfil, Papéis (só admin), Sair | faixa do topo e painel ☰ | D-13, D-22, D-26 |
| S3 | Avisos de sessão (primeiro login, não-membro, Discord fora, saiu) | faixa logo abaixo do header | D-04, D-23, D-24 |
| S4 | Página "Entrar" e erros de login | `/entrar` (`noindex`) | D-23, AUTH-04 |
| S5 | Tela de espera da conferência | `/entrar/conferindo` (`noindex`; ver Premissa P8) | D-02, D-04 |
| S6 | Perfil público mínimo | `/membros/@usuario` | D-16 a D-21 |
| S7 | Painel de papéis: Pessoas | `/admin/papeis` (`noindex`, 404 para quem não é admin) | D-05 a D-14 |
| S8 | Painel de papéis: Insígnias | `/admin/papeis/insignias` | D-15, D-16 |
| S9 | Painel de papéis: Histórico | `/admin/papeis/historico` | D-11 |
| S10 | Diálogos de gerenciar e de confirmação | dentro de S7 | D-08, D-10 |
| S11 | Privacidade revisada | `/privacidade` (texto proposto; o autor aprova num checkpoint) | D-28 |

Os nomes de rota além de `/membros/@usuario` e `/admin/papeis` são escolha deste contrato (Claude's Discretion do CONTEXT); o plano pode trocá-los sem mudar o visual.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (CLI 4.23.0), já inicializado em `apps/web` (`components.json`, estilo `radix-nova`) |
| Preset | `radix-nova`, código `b2fA` (`npx shadcn info`), com a paleta neutra descartada e os tokens do clã em hex no `app/globals.css` |
| Component library | nenhuma em runtime. `radix-ui` **continua fora** (não aprovado na Fase 2). Tudo que esta fase precisa sai de HTML nativo (`<dialog>`, `<details>` não, ver Interação, `<input>`, `<select>`) e de componentes locais escritos à mão no estilo do shadcn |
| Icon library | nenhuma (sem `lucide-react`, apesar de o `components.json` dizer `lucide`). Ícones novos em SVG inline no `components/icons.tsx`: `DiscordIcon`, `ChevronDownIcon`. `aria-hidden`, `currentColor` |
| Font | Igual à Fase 2: **Yuji Boku** (títulos de página) e **Atkinson Hyperlegible Next** (todo o resto). Nesta fase a Yuji Boku fica **só no `h1` de páginas com título fixo** (ver Typography) |
| Pacotes novos | **nenhum**. `sonner`, `date-fns`, `radix-ui` e `lucide-react` não entram: avisos são componentes locais, datas usam `Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' })` |

---

## Component Inventory

Enumerated by `npx shadcn info` (seção "Installed Components", rodado em `apps/web`) — 2 components — shadcn@4.23.0 — 2026-12-04.

Conferência independente: `ls apps/web/components/ui/*.tsx | grep -v test | wc -l` devolve 2 (`button.tsx`, `card.tsx`). Sem divergência entre a CLI e o disco.

A tabela é **não exaustiva**: lista o que existe e o que esta fase cria. Checar um componente fora dela é o caminho esperado.

### Já existem (reusar, não reescrever)

| Component | Import path | Notes |
|-----------|-------------|-------|
| `Button`, `buttonVariants` | `@/components/ui/button` | Variantes `primary` (gradiente) e `secondary` (contorno 2px). Tamanhos `default` 52px e `sm` 44px. Esta fase **acrescenta a variante `destructive`** (ver Color) |
| `Card`, `CardContent` | `@/components/ui/card` | Superfície de `/entrar`, perfil, painel e diálogos. Padding 48px / 24px |
| `ReadingPage` | `@/components/reading-page` | Casca de `/entrar`, `/entrar/conferindo` e `/privacidade` |
| `SiteHeader`, `MobileMenu`, `NavLinks`, `navItemClassName` | `@/components/site-header`, `mobile-menu`, `nav-links`, `@/lib/nav` | Recebem o slot da conta. `navItemClassName({ variant: 'panel' })` vira o estilo dos itens do menu da conta; `variant: 'pill'` vira a navegação interna do painel |
| `ThemeToggle`, `DragonMark`, `BrushStroke` | `@/components/theme-toggle`, `dragon-mark`, `ornaments/brush-stroke` | Sem mudança. `DragonMark` 44px também na tela de espera (S5) |
| `Prose` | `@/components/prose` | Texto da Privacidade |
| `contrastRatio`, `relativeLuminance` | `@/lib/contrast` | Base do ajuste de cor das insígnias (D-16) |

### Novos desta fase (locais, escritos à mão)

| Component | Caminho sugerido | Notes |
|-----------|------------------|-------|
| `DiscordIcon`, `ChevronDownIcon` | `@/components/icons` | SVG 20px (Discord) e 16px (chevron), `aria-hidden`, `focusable="false"`, `fill/stroke="currentColor"`. O Discord usa o desenho oficial do kit de marca, monocromático, e é sempre usado com `text-white` (A2) |
| `BotaoEntrar` (client) | `@/components/conta/botao-entrar` | `<a>` nativo (sem prefetch) com `buttonVariants`. Leva o caminho atual como destino de volta (D-23) |
| `MenuConta` (client) | `@/components/conta/menu-conta` | Disclosure com avatar (ver Interação). Mesma lista de itens no dropdown e no painel ☰ (`ContaItens`) |
| `ContaItens` | `@/components/conta/conta-itens` | Bloco de identidade + Meu perfil + Papéis + Sair. Só mostra o que existe (D-08 da Fase 2) |
| `Avatar` (client) | `@/components/conta/avatar` | `<img>` da CDN do Discord com fallback de iniciais (D-21). Tamanhos 32, 80 e 96 |
| `Insignia`, `ListaInsignias` | `@/components/conta/insignia` | Cargo do Discord: pílula neutra com ponto colorido (ver Color) |
| `SeloPapel` | `@/components/conta/selo-papel` | "Admin" / "Moderador": selo vermelho de raio 4px, no espírito do hanko |
| `AvisoSessao` (client) | `@/components/conta/aviso-sessao` | Aviso sob o header, dispensável (S3) |
| `ConfirmDialog` / `DialogoGerenciar` (client) | `@/components/admin/*` | `<dialog>` nativo com `showModal()` |
| `CampoBusca`, `CampoSelect`, `Opcao` (radio/checkbox) | `@/components/ui/campos` | `<input>`, `<select>`, `<input type=radio|checkbox>` nativos com os tokens |
| `NavPainel` | `@/components/admin/nav-painel` | Pílulas "Pessoas", "Insígnias", "Histórico" com `aria-current` |

### Disponíveis no registro, **não usados** nesta fase

Lista **ilustrativa, não exaustiva e não enumerada por comando** (não é allowlist): `dropdown-menu`, `dialog`, `avatar`, `select`, `sonner`, `tabs`, `switch` dependem de `radix-ui` (ou `sonner`), que não está aprovado; `badge` e `table` não dependem, mas os equivalentes locais acima já cobrem o caso. Se o autor aprovar `radix-ui` no futuro, os componentes locais acima podem ser trocados sem mudar este contrato visual. Nada de `shadcn add` nesta fase.

---

## Spacing Scale

Mesma escala da Fase 2 (múltiplos de 4). Nenhum token novo.

| Token | Value | Usage nesta fase |
|-------|-------|------------------|
| xs | 4px | Folga ícone/texto no botão Entrar e no gatilho da conta; padding vertical da insígnia e do selo; gap entre ponto e nome da insígnia |
| sm | 8px | Padding do painel do menu da conta; gap entre insígnias; padding horizontal de insígnia e selo; padding vertical das células de tabela; gap entre avatar e nome |
| md | 16px | Padding do aviso (celular); padding horizontal de célula; gap entre campos dos filtros; gap entre botões do diálogo; padding lateral no celular |
| lg | 24px | Padding do aviso (desktop) e do diálogo (celular); gap entre blocos do perfil e entre seções do diálogo; padding dos cards do painel no celular |
| xl | 32px | Padding do diálogo (desktop); espaço entre o cabeçalho do painel e a lista |
| 2xl | 48px | Padding do card (desktop), herdado do `CardContent` |
| 3xl | 64px | Não usado nesta fase |

Aplicação por superfície:

| Superfície | Desktop (≥ 768px) | Celular (< 768px) |
|------------|-------------------|-------------------|
| Botão Entrar no header | altura 44px, padding lateral 16px, gap ícone/texto 8px | dentro do painel ☰: largura total, altura 52px |
| Gatilho da conta | altura 44px, padding 4px à esquerda e 8px à direita, gap 8px | dentro do painel ☰ |
| Dropdown da conta | 256px de largura, 8px abaixo da faixa, padding 8px, itens de 52px | — |
| Aviso de sessão | `max-w` 760px centralizado, 16px abaixo do traço do header, padding 24px, gap 16px | padding 16px, laterais 16px |
| Card de `/entrar` e do perfil | `ReadingPage`/`Card`: `max-w` 760px, padding 48px | padding 24px |
| Perfil: avatar e nome | avatar 96px, gap 24px até o nome, linha flex | avatar 80px empilhado sobre o nome, gap 16px |
| Painel (todas as abas) | um `Card` de `max-w` 1152px (container), padding 48px; 32px entre cabeçalho e lista | padding 24px |
| Tabela de pessoas (≥ 1024px) | célula: 8px vertical, 16px horizontal | vira lista de cards (< 1024px), cada um com padding 16px e 8px entre linhas |
| Diálogo | `max-w` 560px, padding 32px, 24px entre seções, 16px entre botões | largura `100% - 32px`, padding 24px, botões empilhados a 100% |

Exceções (desenho, não espaçamento, como na Fase 2):

- **Alvos de toque**: 44px (botão Entrar, gatilho da conta, botões `sm`, radio/checkbox com o rótulo inteiro clicável, botão ✕ do aviso) e 52px (itens do menu da conta e do painel ☰, botões `default`).
- **Avatares**: 32px (gatilho, menu, linhas do painel, histórico), 80px (perfil no celular), 96px (perfil no desktop). Anel de 2px.
- **Ponto da insígnia**: 12px. **Ícones**: Discord 20px, chevron 16px. **Caixa de radio/checkbox**: 20px.
- **Larguras máximas**: 160px para o nome no gatilho da conta (trunca), 256px do dropdown, 560px do diálogo, 760px dos cards de leitura, 1152px do container.
- Proibido valor arbitrário fora desta tabela e da tabela da Fase 2.

---

## Typography

**Sem tamanho nem peso novo**: os mesmos 4 tamanhos (14, 18, 22/26, 36/52) e 2 pesos (400, 700) da Fase 2. O que muda é **qual fonte** cada papel usa nas superfícies desta fase.

| Role | Size (≥ 768px / < 768px) | Weight | Line Height | Fonte nesta fase | Uso |
|------|--------------------------|--------|-------------|------------------|-----|
| Body | 18px / 18px | 400 (texto), 700 (nome de pessoa em lista) | 1.65 | Atkinson | Texto dos avisos, de `/entrar`, do perfil ("No blog desde…"), descrição das opções do diálogo, nome da pessoa nas linhas do painel (700) |
| Label | 14px / 14px | 700 (botões, rótulos, cabeçalhos de tabela, insígnias, selos) e 400 (metadados) | 1.4 | Atkinson | Botões, itens do menu, `@usuario` e datas (400, `--muted-foreground`), células de metadado (400), legendas de campo (700) |
| Heading | 26px / 22px | 400 em Yuji Boku **ou** 700 em Atkinson | 1.2 | ver regra abaixo | `h2` da Privacidade (Yuji, como na Fase 2); título dos diálogos e `h2` do painel (Atkinson 700); iniciais do avatar de 80/96px (Atkinson 700) |
| Display | 52px / 36px | 400 em Yuji Boku **ou** 700 em Atkinson | 1.1 | ver regra abaixo | `h1` de `/entrar`, `/entrar/conferindo`, `/admin/papeis*` e `/privacidade` (Yuji 400); `h1` do perfil = nome da pessoa (Atkinson 700) |

Regra de fonte (resolve o item "capitulares da Yuji Boku difíceis de ler" da crítica sem mexer na Fase 2):

1. **Yuji Boku só em título de página com texto fixo e curto**: "Entrar", "Entrando…", "Papéis", "Política de Privacidade" e os `h2` da Privacidade. Nunca em caixa alta.
2. **Tudo que é texto vindo do Discord ou de pessoas é Atkinson**: nome exibido (inclusive o `h1` do perfil), `@usuario`, nomes de cargos, iniciais do avatar. Motivo: apelidos misturam maiúsculas, números e símbolos (`l`, `I`, `1`, `0`, `O`) e caracteres fora do subconjunto latino da Yuji.
3. **Interfaces de trabalho (painel, diálogos, menus, avisos, tabelas) usam só Atkinson**, inclusive nos `h2`. O `h1` "Papéis" é a única Yuji do painel.
4. O `h1` do perfil sobrescreve a regra base (`h1 { font-display }`) com `font-sans font-bold`; continua no tamanho Display e com `text-wrap: balance` e `overflow-wrap: anywhere`.
5. Iniciais do avatar: Label (14/700) no de 32px; Heading em Atkinson 700 no de 80/96px. Sempre 2 letras em maiúsculas (ver Avatar).
6. Insígnias e selos: Label 14/700, **sem** caixa alta forçada (o nome do cargo aparece como está no Discord).

---

## Color

Sem token novo de tema. A divisão 60/30/10 e todos os hex são os da Fase 2.

| Role | Escuro "tinta" (padrão) | Claro "pergaminho" | Usage nesta fase |
|------|-------------------------|--------------------|------------------|
| Dominant (60%) | `#000000` | `#ecdcc4` | Fundo da página atrás dos cards e dos avisos |
| Secondary (30%) | `#420b0d` (`--card`) | `#f6eddc` (`--card`) | Card de `/entrar`, perfil, painel, diálogos e avisos. Faixa do header e dropdown da conta: `#000000` / `#0d0203` nos dois temas |
| Accent (10%) | `#ac020f` (preenchimento) e `#ff6b75` (texto/foco) | `#ac020f` (preenchimento) e `#8a0210` (texto/links) | Lista fechada abaixo |
| Destructive | `#ff6b75` (texto/borda) | `#8a0210` (texto/borda) | **Usado pela primeira vez**: só no botão de confirmar rebaixamento, retirada de papel e bloqueio de publicação |

Accent reservado para (lista da Fase 2, mais os itens 6 e 7; continua fechada):

1. Preenchimento do botão primário: "Entrar com Discord" em `/entrar` e nos avisos, "Mudar papel", "Sim, tornar …", "Sim, desbloquear", "Salvar insígnias".
2. Pílula ativa da navegação: no header **e** na navegação interna do painel (`NavPainel`, mesmo `navItemClassName`).
3. Texto de link (`--link`): convite do Discord no aviso, "Privacidade" em `/entrar`, "Limpar busca".
4. Anel de foco (`--ring`).
5. Ornamentos de marca: faixa de gradiente de 6px no topo dos cards, traço de pincel sob o `h1`.
6. **Selo de papel do blog** ("Admin", "Moderador"): fundo `#ac020f`, texto `#ffffff` (7,58:1), raio 4px, como o hanko.
7. **Anel do avatar no estado aberto do menu da conta**: anel de 2px `--link` (`#ff6b75` na faixa) em volta do avatar enquanto `aria-expanded="true"`.

Nunca: insígnia do Discord em vermelho do clã; vermelho como fundo de aviso; cor como único sinal de estado (todo estado tem texto: "Bloqueada", "Tem o cargo", "Admin").

### Variante `destructive` do `Button`

Contorno de 2px `--destructive`, texto `--destructive`, fundo transparente, hover `bg-accent`. Mesmos tamanhos e foco da `secondary`. Usada só nos botões de confirmação listados em Copywriting (nunca no "Gerenciar" nem no "Cancelar").

| Par | Razão | Resultado |
|-----|-------|-----------|
| Escuro: `#ff6b75` sobre `--card` `#420b0d` | 5,92 | AA |
| Claro: `#8a0210` sobre `--card` `#f6eddc` | 8,62 | AAA |

### Insígnias com a cor do cargo (D-16)

Formato **igual ao do Discord**: pílula neutra (fundo `--muted`, borda 1px `--border`, texto `--foreground`) com um **ponto de 12px** na cor do cargo antes do nome. O texto nunca usa a cor do cargo, então ele é AA em qualquer cargo; a cor fica no ponto, que precisa de **3:1** contra o fundo da insígnia (WCAG 1.4.11, objeto gráfico). O nome do cargo é sempre texto, então a cor nunca é o único sinal.

- **Cor de origem**: `colors.primary_color` do cargo (campo `colors` do Discord; `color` está obsoleto). `0` (cargo sem cor) vira ponto neutro em `--muted-foreground`.
- **Ajuste por tema**, função pura em `lib/contrast.ts` (ex.: `corDaInsignia(hex, tema)`), com teste unitário:
  - Escuro: fundo da insígnia `#1a0506`. Se a razão for < 3, misturar com `#ffffff` em passos de 5% até chegar a ≥ 3.
  - Claro: fundo da insígnia `#e2cfb2`. Se a razão for < 3, misturar com `#000000` em passos de 5% até chegar a ≥ 3.
  - Sempre termina (branco e preto passam de 13:1 nesses fundos). Resultado determinístico, pode ser calculado na renderização ou guardado com o cargo no cache.
- **Sem `style=` inline**: a cor entra como atributo de apresentação do SVG (`<circle fill="#…">`), que a CSP não trata como estilo. Dois círculos por insígnia: um com a cor do escuro (classe `light:hidden`) e outro com a do claro (classe `hidden light:inline`), para a troca de tema continuar só no CSS.
- Exemplos calculados em 2026-12-04 (mesma fórmula de `lib/contrast.ts`):

| Cor do cargo | Escuro (fundo `#1a0506`) | Claro (fundo `#e2cfb2`) |
|--------------|--------------------------|-------------------------|
| `#f1c40f` (amarelo) | mantém, 11,84 | `#856c08` (+45% preto), 3,33 |
| `#992d22` (vinho) | `#a34238` (+10% branco), 3,18 | mantém, 5,01 |
| `#5865f2` (blurple) | mantém, 4,27 | mantém, 3,03 |
| `#99aab5` (cinza Discord) | mantém, 8,21 | `#6b777f` (+30% preto), 3,02 |
| `#2ecc71` (verde) | mantém, 9,35 | `#1e8549` (+35% preto), 3,06 |
| `#ffffff` | mantém, 19,66 | `#737373` (+55% preto), 3,12 |
| `#000000` | `#666666` (+40% branco), 3,42 | mantém, 13,80 |

### Pares novos de contraste (entram no teste de contrato)

| Par | Razão | Resultado |
|-----|-------|-----------|
| Insígnia, escuro: `#d3aa82` sobre `--muted` `#1a0506` | 9,21 | AAA |
| Insígnia, claro: `#1a1210` sobre `--muted` `#e2cfb2` | 12,13 | AAA |
| Borda da insígnia, escuro: `#a8845f` sobre `#1a0506` / sobre o card `#420b0d` | 5,74 / 4,77 | AA UI |
| Borda da insígnia, claro: `#8a6a4a` sobre `#e2cfb2` / sobre o card `#f6eddc` | 3,25 / 4,26 | AA UI |
| Iniciais do avatar, escuro: `#d3aa82` sobre `--secondary` `#2a0708` | 8,69 | AAA |
| Iniciais do avatar, claro: `#420b0d` sobre `--secondary` `#d3aa82` | 7,66 | AAA |
| Dropdown da conta: `#d3aa82` / `#bfa07f` / borda `#a8845f` sobre `#0d0203` | 9,58 / 8,32 / 5,97 | AAA / AAA / AA UI |
| Selo de papel: `#ffffff` sobre `#ac020f` | 7,58 | AAA |
| Metadado, escuro: `#bfa07f` sobre o card `#420b0d` | 6,65 | AA |
| Metadado, claro: `#5c4631` sobre o card `#f6eddc` | 7,61 | AAA |
| Campos: borda `--input` sobre o card (escuro / claro) | 4,77 / 4,26 | AA UI |

---

## Layout e contratos por tela

**Ponto focal de cada superfície** (âncora visual, como a capa na Fase 2): no header, o botão "Entrar com Discord" ou o gatilho da conta; nos avisos, a frase principal e a ação; em `/entrar`, o botão primário "Entrar com Discord"; em `/entrar/conferindo`, a frase de espera; no perfil, o avatar de 96px com o nome; no painel Pessoas, a tabela de pessoas; em Insígnias, a lista de cargos com as caixas de seleção; no Histórico, a lista cronológica; nos diálogos de confirmação, o botão de confirmar contra "Voltar"; na Privacidade, o título e o primeiro parágrafo.

Landmarks, link de atalho, um `h1` por página, foco visível e alvos de 44px: como na Fase 2. Toda página nova roda o axe nos dois temas, em desktop e em 390px.

### S1 · Header: Entrar e estado da sessão

Ordem da linha do header a partir de 768px: **marca · navegação · conta · tema**. O botão de tema continua no fim (sem regressão da Fase 2). Abaixo de 768px a linha não muda (marca · tema · ☰): **toda a conta mora no painel ☰**, porque em 320px não cabe mais um alvo de 44px sem rolagem lateral.

| Estado da sessão | ≥ 1024px | 768 a 1023px | < 768px (painel ☰) |
|------------------|----------|--------------|--------------------|
| Desconhecido (antes de saber se há sessão) | Espaço reservado de 44x44px com um círculo de 32px `bg-accent`, `aria-hidden`, sem animação | idem | Bloco "Conta" do painel com altura reservada de 52px, vazio, `aria-hidden` |
| Deslogado | `BotaoEntrar`: ícone do Discord + "Entrar com Discord" | ícone + "Entrar" (o resto do nome acessível em `sr-only`: "Entrar com Discord") | Botão de largura total, 52px: ícone + "Entrar com Discord" |
| Logado | Gatilho da conta: avatar 32px + nome (até 160px, trunca com reticências) + chevron | avatar 32px + chevron (nome só em `sr-only`) | Bloco de identidade + itens (ver S2) |
| Falha ao ler a sessão | Mostra o estado **deslogado** (nunca finge sessão nem permissão) | idem | idem |

`BotaoEntrar` na faixa: `buttonVariants({ variant: 'secondary', size: 'sm' })` (contorno 2px na cor do texto da faixa `#d3aa82`, raio 6px, 44px). É retangular e tem texto, então não se confunde com o botão de tema (círculo com borda `#a8845f` e os dragões) nem com a marca (dragões + "No Law" sem contorno). O **logo do Discord é sempre branco** (`text-white` no `DiscordIcon`), na faixa e no botão vermelho, conforme as regras de marca do Discord (blurple, preto ou branco); o texto do botão segue a cor da faixa (resposta do autor A2).

Gatilho da conta: `rounded-full`, sem borda em repouso, hover `bg-accent` (`#2a0708`), avatar com anel de 2px `--border`; aberto: fundo `bg-accent` e o anel do avatar passa a `--link` (accent item 7). Formato de pílula + foto + chevron: distinto do botão de tema (círculo com borda e dragões) e da marca.

Clique em Entrar: o botão troca o texto para "Abrindo o Discord…" e ganha `aria-disabled="true"` (evita duplo clique) até a navegação sair da página. Destino de volta = caminho atual, só caminhos do próprio site (D-23).

### S2 · Menu da conta

Mesmo conteúdo (`ContaItens`) em dois recipientes:

- **Dropdown (≥ 768px)**: painel `absolute`, alinhado à direita do gatilho, 8px abaixo da faixa, 256px de largura, fundo `--panel` `#0d0203`, borda 2px `--border`, raio 6px, padding 8px, `z-30` (acima do conteúdo, como o painel ☰).
- **Painel ☰ (< 768px)**: depois da `<nav aria-label="Principal">`, uma linha `<hr>` de 1px `--border` e uma `<section aria-label="Sua conta">` com o mesmo conteúdo.

Conteúdo, de cima para baixo:

1. **Identidade** (não clicável, padding 8px): avatar 32px + coluna com o nome exibido (Label 14/700, quebra em até 2 linhas, `overflow-wrap: anywhere`) e a linha de papel (Label 14/400, `--muted-foreground`): "Admin", "Moderador", "Membro do clã" ou "Ainda não reconhecido como membro".
2. `<hr>` 1px `--border`, margem vertical 8px.
3. `<ul>` de itens com `navItemClassName({ variant: 'panel' })` (52px, pílula, Label 14/700, hover `bg-accent`, ativo com `aria-current="page"`):
   - **Meu perfil** → `/membros/@usuario` — só se a pessoa tem perfil público (membro, moderador ou admin; D-19).
   - **Papéis** → `/admin/papeis` — só para admin (D-13). Ativo em qualquer `/admin/papeis*`.
   - **Sair** — `<form method="post">` com `<button type="submit">` no mesmo estilo dos itens. Pendente: "Saindo…", desabilitado. Sai só deste aparelho (D-26).

Usuário comum vê só identidade + Sair.

### S3 · Avisos de sessão

`AvisoSessao`: bloco sob o traço do header, antes do `<main>` (16px de margem acima), `max-w` 760px centralizado, padding 24px (16px no celular). Superfície `Card` (escuro: `#420b0d` com borda 1px; claro: `#f6eddc` com sombra de folha), **sem** faixa de gradiente (não é página de leitura). Linha flex: texto Body à esquerda (com link quando houver), botão ✕ de 44x44px à direita (`aria-label="Fechar aviso"`, `rounded-full`, hover `bg-accent`, ícone `CloseIcon` já existente).

- `role="status"` para os avisos de sucesso/neutros; os de falha usam o mesmo visual com `role="alert"`.
- Aparece **uma vez** (sinal de uso único, mecanismo a cargo da pesquisa; o layout continua sem ler `cookies()`), some ao fechar, não volta ao recarregar.
- Nenhuma cor nova: o tipo do aviso é dito pelo texto, não pela cor.
- Quando aparece (copy exata em Copywriting):

| Situação | Quando | Tipo |
|----------|--------|------|
| Primeiro login, reconhecido como membro | só no primeiro login | status |
| Primeiro login como admin/moderador (bootstrap ou papel manual) | só no primeiro login | status |
| Entrou sem o cargo do clã (D-24) | **em todo login** enquanto continuar usuário comum | status, com o link do convite |
| Entrou, mas o Discord falhou e a pessoa nunca foi conferida (D-04) | no login em que a conferência falhou | alert |
| Saiu | depois do logout | status |
| Deixou de ser admin (rebaixou a si mesmo) | depois de confirmar, já na capa | status |

Quem já foi conferido antes e o Discord falha no login **não vê aviso**: mantém o último estado (D-04).

### S4 · `/entrar`

`ReadingPage` com `id="titulo-entrar"`, `h1` "Entrar" (Display, Yuji), `noindex`. Usada como destino de "entre para continuar" (AUTH-04; a Fase 4 aponta as ações de escrita para cá) e como página de erro do login.

Conteúdo: parágrafo de explicação (Body) → bloco de erro, se houver (Body, `role="alert"`, dentro de uma caixa com borda 2px `--destructive`, raio 6px, padding 16px) → botão primário **"Entrar com Discord"** (`buttonVariants({ variant: 'primary' })`, 52px, ícone do Discord branco + texto) → nota de privacidade em Label 14/400 `--muted-foreground` com o link "Privacidade". Logado ao abrir `/entrar`: redireciona para o destino (ou `/`).

### S5 · `/entrar/conferindo` (tela de espera)

Para o caso de a API estar acordando (Render dorme após 15 min) durante a conferência do login. `ReadingPage` com `h1` "Entrando…", `DragonMark` 44px girando 360° a cada 2s (`motion-reduce`: parado), parágrafo `role="status"` com a copy de espera. Ao terminar, segue para o destino; após 60s sem resposta, segue logado como estava (usuário novo = comum) e mostra o aviso de Discord fora (D-04). Ver Premissa P8: se a conferência couber no callback com tempo aceitável, esta tela some e nada mais muda.

### S6 · Perfil público `/membros/@usuario`

Card de leitura (`max-w` 760px, faixa de gradiente de 6px, padding 48/24px), `<article aria-labelledby="perfil-nome">`. Ornamento: só a faixa do card e o traço de pincel sob o nome (como as páginas de leitura).

Ordem:

1. **Cabeçalho**: linha flex (desktop) / coluna (celular). Avatar 96px (80px no celular), anel 2px `--border`, `alt=""` (o nome está ao lado). Ao lado: `h1#perfil-nome` com o nome exibido (Display em **Atkinson 700**, `overflow-wrap: anywhere`); abaixo, `@usuario` (Label 14/400, `--muted-foreground`); abaixo, o `SeloPapel` "Admin" ou "Moderador" quando houver (membro sem papel extra não tem selo: estar em `/membros` já diz isso).
2. Traço de pincel de 3px sob o cabeçalho (como sob o `h1` das páginas de leitura).
3. **"No blog desde março de 2027"** (Body, `--muted-foreground`), mês por extenso em minúsculas, fuso `America/Sao_Paulo`.
4. **Insígnias**: `h2` em Atkinson 700 tamanho Label, `--muted-foreground`: "Cargos no Discord"; `<ul>` flex com wrap, gap 8px, na ordem da hierarquia do Discord (o mais alto primeiro). **Sem nenhuma insígnia visível, a seção inteira não aparece** (sem título vazio).
5. **Só para a própria pessoa** (dona do perfil, logada): nota em Label 14/400 `--muted-foreground`: copy em Copywriting.

Nada de posts, conquistas, eras ou "em breve" (Fases 6 e 8). Perfil oculto (comum, ex-membro sem papel, `@` inexistente): a 404 do clã (D-19). `@` antigo: redireciona para o novo (D-20), sem tela.

`Avatar`: `<img>` nativo (`width`/`height` fixos, `decoding="async"`, `referrerPolicy="no-referrer"`, `loading="lazy"` em listas e `eager` no perfil), URL da CDN do Discord com `size` = 2x o tamanho exibido (64, 256). Ordem da imagem: avatar do servidor, senão o global, senão o padrão do Discord (Claude's Discretion do CONTEXT). Se a imagem falhar: **iniciais** em círculo `bg-secondary text-secondary-foreground`: primeira letra das duas primeiras palavras do nome exibido (uma palavra: as 2 primeiras letras; sem letras: as 2 primeiras do `@`), em maiúsculas. Sem salto de layout: o círculo tem o tamanho fixo desde o SSR.

`Insignia`: `<li>` `inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-label text-foreground max-w-full`, ponto SVG de 12px (`aria-hidden`) e o nome do cargo (`overflow-wrap: anywhere`, quebra dentro da insígnia; por isso raio 6px, não pílula). `<ul aria-label="Cargos no Discord">`.

`SeloPapel`: `inline-flex rounded-sm bg-primary px-2 py-1 text-label text-primary-foreground`, texto "Admin" ou "Moderador". Distinto da insígnia: preenchido de vermelho, raio 4px, sem ponto.

### S7 · Painel de papéis: Pessoas (`/admin/papeis`)

Rota dinâmica, `noindex` (meta + `X-Robots-Tag`), **404 igual à do site** para quem não é admin ou não está logado (D-13). Estrutura comum às três abas (S7 a S9):

- Um `Card` largo (container de 1152px), faixa de gradiente de 6px no topo, padding 48/24px.
- `h1` "Papéis" (Display, Yuji, a única Yuji do painel) + traço de pincel.
- Parágrafo de introdução (Body, `--muted-foreground`).
- **Linha de sincronização**: à esquerda "Última conferência geral com o Discord: {data e hora}" (Label 14/400 `--muted-foreground`); à direita o botão **"Ressincronizar"** (`secondary`, `sm`, `aria-label="Ressincronizar com o Discord"`). No celular empilha, botão a 100%. Mensagem do resultado logo abaixo, `role="status"` (ou `role="alert"` na falha).
- `NavPainel`: `<nav aria-label="Seções do painel">` com pílulas "Pessoas", "Insígnias", "Histórico" (`navItemClassName({ variant: 'pill' })`, ativa com `aria-current="page"`), flex com wrap e gap 8px.
- 32px abaixo, o conteúdo da aba, com `h2` em Atkinson 700 (Heading): "Pessoas", "Insígnias do Discord", "Histórico de papéis".

Aba Pessoas:

1. **Filtros** (`<form method="get" role="search">`, funciona sem JS, filtros na URL `?q=&papel=&pagina=`): campo de busca com rótulo visível "Buscar por nome ou @" (`type="search"`, 44px, borda 2px `--input`, raio 6px, fundo transparente, texto `--foreground`, placeholder `--muted-foreground`); `<select>` com rótulo "Papel" (Todos os papéis, Admin, Moderador, Membro, Usuário comum, Publicação bloqueada); botão `secondary sm` "Filtrar pessoas". Desktop: uma linha (busca flexível, select 224px, botão). Celular: empilhados a 100%, gap 16px.
2. **Contagem** (`aria-live="polite"`, Label 14/400): "1 pessoa" / "{n} pessoas" / com filtro: "{n} de {total} pessoas".
3. **Mensagem do resultado da última ação** (`role="status"`), acima da lista, some na próxima navegação.
4. **Lista** ordenada por papel (admins, moderadores, membros, comuns) e, dentro, por nome:
   - **≥ 1024px: `<table>`** com `<caption class="sr-only">Pessoas que já entraram no blog</caption>`. Colunas (`th scope="col"`, Label 14/700 `--muted-foreground`): **Pessoa** (`th scope="row"`: avatar 32px + nome Body 700 + "(você)" na própria linha + `@usuario` Label 400 muted embaixo), **Papel** (`SeloPapel` para Admin/Moderador; texto "Membro" / "Usuário comum"), **Cargo do clã** ("Tem" / "Não tem" / "Ainda não conferido"), **Publicação** ("Liberada" / "Bloqueada" / "Sem permissão"), **Última conferência** (data e hora ou "Nunca"; se a última tentativa falhou, segunda linha "A última tentativa falhou"), **Ações** (botão `secondary sm` "Gerenciar", com `aria-label="Gerenciar {nome}"`). Linhas separadas por borda 1px `--border`.
   - **< 1024px: `<ul>` de cards** (borda 1px `--border`, raio 6px, padding 16px, gap 8px entre cards): cabeçalho com avatar + nome + @ + selo, `<dl>` em duas colunas com os mesmos 4 campos (`dt` Label 700 muted, `dd` Label 400), botão "Gerenciar" a 100%.
5. **Paginação** com 50 por página: links "Anterior" e "Próxima" (`secondary sm`), "Página {n} de {total}" entre eles; some quando cabe em uma página.

### S8 · Painel de papéis: Insígnias (`/admin/papeis/insignias`)

- Introdução (Body): copy em Copywriting. Linha "Cargos lidos do Discord em {data e hora}" (Label 400 muted).
- `<form>` com uma `<ul>` de cargos do servidor **na ordem da hierarquia do Discord**, sem `@everyone` e sem cargos gerenciados por bots/integrações. Cada item (linha de 52px mínimo, borda inferior 1px `--border`): checkbox nativo de 20px com o rótulo inteiro clicável (44px) "Mostrar como insígnia" em `sr-only` + a **prévia da insígnia** (exatamente como sai no perfil, no tema atual) + marcas em Label 14/400 muted quando valem: "Dá o papel de membro" (cargo em `DISCORD_MEMBER_ROLE_IDS`) e "Cor ajustada para leitura" (quando o ajuste mudou a cor em algum tema). Nome acessível do checkbox: "Mostrar {cargo} como insígnia".
- Cargos novos chegam **desmarcados** (D-15).
- Botão primário "Salvar insígnias" no fim (e repetido no topo se houver mais de 12 cargos). Pendente: "Salvando…". Resultado `role="status"`.
- Checkbox usa `accent-color: var(--primary)` e o anel de foco global.

### S9 · Painel de papéis: Histórico (`/admin/papeis/historico`)

- Lista **só de leitura**, mais recente primeiro, 50 por página com "Ver mais antigas" (link `secondary sm`, `?pagina=`).
- Cada entrada é uma frase (`<ol>`, Body), com `<time datetime>` antes em Label 14/400 muted: "4 dez. 2026, 15:42". Avatar 32px de quem sofreu a mudança à esquerda. Frases em Copywriting ("{autor} tornou {pessoa} moderador.").
- Desktop e celular usam o mesmo layout (lista), quebra de linha natural.

### S10 · Diálogos (gerenciar e confirmar)

`<dialog>` nativo aberto com `showModal()` (foco preso, Esc, fundo inerte sem pacote). Superfície `Card` (escuro com borda 1px, claro com sombra de folha), raio 6px, `max-w` 560px, largura `calc(100% - 32px)`, padding 32px (24px no celular), `::backdrop` `rgba(0, 0, 0, 0.6)`. Sem animação de entrada. Título `h2` em **Atkinson 700, Heading** (contém nome de pessoa).

**Gerenciar {nome}** (aberto pelo botão da linha):

1. Identidade: avatar 32px + nome + `@` + linha de estado (Label 400 muted): "Tem o cargo do clã · conferido em {data}" ou "Não tem o cargo do clã · …".
2. `<fieldset>` **"Papel no blog"** (`legend` Label 700): 3 radios (cada um com o rótulo inteiro clicável, mínimo 44px, título Body 700 e descrição Label 400 muted): "Sem papel extra", "Moderador", "Admin". "Membro" nunca aparece como opção (D-07). Botão primário "Mudar papel" abaixo, desabilitado até a escolha diferir da atual.
3. `<fieldset>` **"Publicação"**: texto do estado atual ("Liberada pelo cargo do clã", "Bloqueada pelo admin", "Sem permissão: não tem o cargo do clã", "Liberada pelo papel") e um botão: "Bloquear publicação" (`destructive sm`) ou "Desbloquear publicação" (`secondary sm`). Para moderador/admin o botão fica desabilitado com a nota de D-08. Para quem não tem o cargo e não está bloqueado, a seção mostra só o texto (bloquear não muda nada).
4. **Último admin**: se a pessoa é o único admin, os radios "Sem papel extra" e "Moderador" ficam desabilitados e aparece a nota (`role="note"`, Label 400, borda esquerda 2px `--destructive`, padding 8px 16px) com a copy de último admin (D-10).
5. Rodapé: botão "Fechar" (`secondary sm`).

**Confirmação**: ao clicar "Mudar papel", "Bloquear…" ou "Desbloquear…", o **mesmo** diálogo troca o conteúdo para a tela de confirmação (título e texto da tabela de Copywriting) com dois botões: confirmar (primário ou `destructive`, conforme a tabela) e "Voltar" (`secondary`). O foco vai para **"Voltar"** (escolha segura). Botões em linha alinhados à direita no desktop; empilhados a 100% no celular com o de confirmar em cima (`flex-col-reverse sm:flex-row sm:justify-end`, gap 16px).

Pendente: botão de confirmar com "Salvando…", ambos desabilitados, `aria-busy="true"` no diálogo, Esc ignorado enquanto salva. Sucesso: o diálogo fecha, a linha atualiza, a mensagem de resultado aparece acima da lista e o foco volta ao "Gerenciar" daquela linha. Erro: a confirmação continua aberta com a mensagem `role="alert"` acima dos botões (copy em Copywriting). Rebaixar a si mesmo: ao confirmar, vai para `/` com o aviso de S3 (o painel deixa de existir para a pessoa).

### S11 · Privacidade

Mesma casca da Fase 2 (`ReadingPage`, `h1` Display Yuji, `h2` Heading Yuji, `ul`, `Prose`). Só o texto muda (proposta em Copywriting; o autor aprova num checkpoint do plano, D-28). Continua sem "LGPD" e sem a palavra "cookie" (o teste de `lib/conteudo.test.ts` segue valendo; os testes de contagem de itens e da frase de fecho mudam junto com o texto).

---

## Interação, movimento e acessibilidade

### Menu da conta (disclosure, não `role="menu"`)

- Gatilho: `<button type="button" aria-expanded aria-controls="menu-conta">`. Nome acessível: `<span class="sr-only">Menu da conta: </span>` + nome exibido (`sr-only lg:not-sr-only`), para o nome entrar no nome acessível em qualquer largura.
- Abre e fecha no clique. **Esc** fecha e devolve o foco ao gatilho (só com o foco dentro do menu, mesma regra `escapeClosesMenu` do ☰). Clique fora fecha. Tab sai do painel e o fecha (`focusout` para fora do contêiner). Clicar num link fecha. Ao estreitar a janela abaixo de 768px, fecha.
- Sem trava de foco, sem setas obrigatórias: é navegação, não menu de aplicativo (padrão "disclosure navigation menu" do APG).
- O painel ☰ já é disclosure: a seção Conta só entra nele, sem comportamento novo.

### Diálogos

- `<dialog>` com `aria-labelledby` (título) e `aria-describedby` (texto). Foco inicial: no diálogo Gerenciar, o primeiro radio; na confirmação, "Voltar". Ao fechar (Esc, "Fechar", "Voltar" na primeira tela, sucesso), o foco volta ao botão que abriu.
- Esc não fecha durante "Salvando…".

### Formulários e mensagens

- Todo campo com `<label>` visível; erro de campo ligado por `aria-describedby`; nada de placeholder como rótulo.
- Resultados de ação: `role="status"` (sucesso) ou `role="alert"` (falha), sempre com texto; nada de toast.
- Funciona sem JS onde é leitura (filtros, paginação, histórico); ações de papel usam formulários (Server Actions) com estado pendente.

### Datas

`Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' })`: data e hora curtas "4 dez. 2026, 15:42" no painel e no histórico; "março de 2027" (mês por extenso + ano) no perfil. Sempre num `<time datetime="ISO">`.

### Movimento e `prefers-reduced-motion`

| Efeito | Onde | Duração | Com `reduce` |
|--------|------|---------|--------------|
| Transição de cor (hover, aberto) | gatilho da conta, itens, botões | 250ms (global da Fase 2) | instantânea |
| Giro do `DragonMark` | `/entrar/conferindo` | 360° a cada 2s, linear, infinito | parado |
| Abrir dropdown, aviso, diálogo | — | sem animação | — |

### Acessibilidade e CSP

- WCAG 2.1 AA nos dois temas e em 390px; sem rolagem horizontal em 320, 375 e 412px (header logado e deslogado, perfil, painel, diálogo).
- Avatar decorativo (`alt=""`) sempre que o nome está ao lado; nunca há avatar sozinho sem nome acessível.
- Insígnias e selos: informação no texto; ponto colorido `aria-hidden`.
- Link do convite do Discord: `target="_blank"`, `rel="noopener noreferrer"` e `<span class="sr-only"> (abre em nova aba)</span>`.
- CSP: `img-src` ganha só `https://cdn.discordapp.com` (D-21). Sem `style=` inline nos componentes novos (cor das insígnias por atributo do SVG). `/entrar`, `/entrar/conferindo` e `/admin/papeis*` com `noindex` (meta e `X-Robots-Tag`).
- `data-testid` estáveis para o E2E BDD: `botao-entrar`, `menu-conta`, `menu-conta-painel`, `item-sair`, `aviso-sessao`, `perfil-nome`, `perfil-insignias`, `painel-pessoas`, `linha-pessoa`, `dialogo-gerenciar`, `confirmar-mudanca`, `ressincronizar`, `lista-insignias`, `historico-papeis`.

---

## Copywriting Contract

Tom de amigos ("a gente"), frases curtas, sem juridiquês (D-11 e D-14 da Fase 2). Gênero neutro onde dá ("Boas-vindas", "a pessoa"). Todo texto em pt-BR. `{nome}` = nome exibido (D-17); `{papel}` = "admin" ou "moderador" em minúsculas no meio da frase.

### Entrar, sair e conta

| Element | Copy |
|---------|------|
| Primary CTA (header ≥ 1024px, `/entrar`, painel ☰) | "Entrar com Discord" |
| CTA no header de 768 a 1023px | "Entrar" (visível) + "com Discord" (`sr-only`) |
| CTA pendente | "Abrindo o Discord…" |
| `h1` de `/entrar` | "Entrar" |
| Texto de `/entrar` | "Para ler o blog não precisa entrar. A conta serve para o clã publicar e, em breve, para todo mundo comentar e reagir." |
| Nota de privacidade em `/entrar` | "O blog usa do Discord só o seu ID, o @, o apelido, o avatar e os cargos no servidor do clã. Saiba mais na " + link "Privacidade" + "." |
| Nome acessível do gatilho da conta | "Menu da conta: {nome}" |
| Linha de papel no menu | "Admin" · "Moderador" · "Membro do clã" · "Ainda não reconhecido como membro" |
| Itens do menu | "Meu perfil" · "Papéis" · "Sair" |
| Sair pendente | "Saindo…" |
| Seção do painel ☰ (`aria-label`) | "Sua conta" |

### Avisos de sessão (S3)

| Situação | Copy |
|----------|------|
| Primeiro login, membro | "Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!" |
| Primeiro login, admin ou moderador | "Pronto, você entrou como {papel} do blog." + (admin) " O painel de Papéis fica no menu da sua conta." |
| Não-membro (D-24, texto do autor) | "Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo no Discord." + link "Abrir o servidor do clã no Discord" |
| Não-membro sem convite configurado | "Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo a um admin no Discord." |
| Discord fora no login (nunca conferido) | "Você entrou, mas o Discord não respondeu e não deu para conferir os seus cargos agora. Por enquanto você pode ler tudo; a gente confere de novo no próximo login e uma vez por dia." |
| Saiu | "Você saiu deste aparelho. Até a próxima!" |
| Rebaixou a si mesmo | "Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel." |
| Botão ✕ (`aria-label`) | "Fechar aviso" |

### Erros do login (`/entrar?erro=…`)

| Erro | Copy |
|------|------|
| Cancelou no Discord | "Você cancelou a entrada no Discord. Quando quiser, é só tentar de novo." |
| Falha (Discord, Supabase ou API) | "Não deu para entrar agora: o Discord ou o nosso servidor não respondeu. Tente de novo em alguns minutos." |
| Sessão expirada | "A sua sessão expirou. Entre de novo para continuar de onde parou." |
| Muitas tentativas (429) | "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo." |

### Espera da conferência (S5)

| Element | Copy |
|---------|------|
| `h1` | "Entrando…" |
| Status | "Conferindo os seus cargos no Discord. Se o servidor estiver acordando, pode levar até um minuto." |

### Perfil (S6)

| Element | Copy |
|---------|------|
| Selo de papel | "Admin" · "Moderador" |
| Desde quando | "No blog desde {mês} de {ano}" (ex.: "No blog desde março de 2027") |
| Título das insígnias | "Cargos no Discord" |
| Nota para a própria pessoa | "Este é o seu perfil. O nome, o avatar e os cargos vêm do Discord e se atualizam quando você entra e uma vez por dia." |
| Empty state (sem insígnias) | Nenhum texto: a seção não aparece (só mostra o que existe) |
| Perfil oculto / inexistente | A 404 do clã: "Página não encontrada" · "Esse endereço não existe ou mudou de lugar." · "Voltar para o início" |
| `title` da página | "{nome} (@{usuario})" |

### Painel de papéis (S7 a S9)

| Element | Copy |
|---------|------|
| `h1` | "Papéis" |
| Introdução | "Quem pode publicar e moderar o blog. Membro vem do cargo no Discord; moderador e admin são dados aqui." |
| Navegação interna | "Pessoas" · "Insígnias" · "Histórico" (`aria-label` "Seções do painel") |
| Última conferência geral | "Última conferência geral com o Discord: {data e hora}" · sem nenhuma: "Ainda não houve conferência geral." |
| Botão de sincronizar / pendente | "Ressincronizar" / "Ressincronizando…" |
| Sincronização ok | "Pronto: {n} perfis e {m} cargos conferidos com o Discord." |
| Sincronização parcial | "Conferidos {n} de {total} perfis. O Discord não respondeu para {k}; essas pessoas ficaram como estavam." |
| Sincronização falhou | "O Discord não respondeu. Ninguém ganhou nem perdeu permissão. Tente de novo em alguns minutos." |
| Sincronização recente demais | "Uma ressincronização acabou de rodar. Espere um minuto para pedir outra." |
| Busca (rótulo) / filtro / botão | "Buscar por nome ou @" / "Papel" / "Filtrar pessoas" |
| Opções do filtro | "Todos os papéis", "Admin", "Moderador", "Membro", "Usuário comum", "Publicação bloqueada" |
| Contagem | "1 pessoa" · "{n} pessoas" · "{n} de {total} pessoas" |
| Colunas | "Pessoa", "Papel", "Cargo do clã", "Publicação", "Última conferência", "Ações" |
| Valores | "(você)" · "Membro" · "Usuário comum" · "Tem" · "Não tem" · "Ainda não conferido" · "Liberada" · "Bloqueada" · "Sem permissão" · "Nunca" · "A última tentativa falhou" |
| Ação da linha | "Gerenciar" (`aria-label` "Gerenciar {nome}") |
| Paginação | "Anterior" · "Próxima" · "Página {n} de {total}" · histórico: "Ver mais antigas" |
| Empty state heading (busca sem resultado) | "Ninguém encontrado" |
| Empty state body (busca sem resultado) | "Ninguém com esse nome ou @ entrou no blog ainda. Confira a grafia ou " + link "limpe a busca" + "." |
| Insígnias: introdução | "Escolha quais cargos do Discord aparecem como insígnia nos perfis. A ordem é a do servidor, e cargos novos começam ocultos." |
| Insígnias: lidas em | "Cargos lidos do Discord em {data e hora}" |
| Insígnias: marcas | "Dá o papel de membro" · "Cor ajustada para leitura" |
| Insígnias: botão / pendente / ok | "Salvar insígnias" / "Salvando…" / "Insígnias salvas. Os perfis já mostram a escolha nova." |
| Insígnias: empty state | Heading "Nenhum cargo ainda" · "O bot ainda não leu os cargos do servidor. Use Ressincronizar para buscar agora." |
| Histórico: empty state | Heading "Nenhuma mudança ainda" · "Quando alguém for promovido, rebaixado ou bloqueado, aparece aqui." |
| Histórico: frases | "{autor} tornou {pessoa} moderador." · "{autor} tornou {pessoa} admin." · "{autor} trocou {pessoa} de admin para moderador." · "{autor} tirou o papel de {papel} de {pessoa}." · "{autor} bloqueou a publicação de {pessoa}." · "{autor} desbloqueou a publicação de {pessoa}." · "{autor} deixou de ser admin." · "{pessoa} passou a ser membro (Conferência com o Discord)." · "{pessoa} deixou de ser membro (Conferência com o Discord)." |
| Histórico: autores automáticos | "Configuração inicial" (admin de bootstrap, D-09) · "Conferência com o Discord" (mudanças automáticas de membro, registradas só quando o estado muda, nunca a cada conferência; resposta do autor A4) |
| Erro genérico de carregamento do painel | "Não deu para carregar o painel agora. A API pode estar acordando; recarregue em um minuto." + link "Recarregar" |

### Diálogo Gerenciar

| Element | Copy |
|---------|------|
| Título | "Gerenciar {nome}" |
| Estado do cargo | "Tem o cargo do clã · conferido em {data}" · "Não tem o cargo do clã · conferido em {data}" · "Cargo do clã ainda não conferido" |
| `legend` do papel | "Papel no blog" |
| Opção "Sem papel extra" | "Segue o cargo do Discord: membro se tiver o cargo do clã, usuário comum se não tiver." |
| Opção "Moderador" | "Publica mesmo sem o cargo do clã. As ferramentas de moderação chegam junto com os posts." |
| Opção "Admin" | "Tudo do moderador, mais este painel de papéis e a escolha das insígnias." |
| Botão | "Mudar papel" |
| `legend` da publicação | "Publicação" |
| Estados | "Liberada pelo cargo do clã" · "Liberada pelo papel de {papel}" · "Bloqueada pelo admin" · "Sem permissão: não tem o cargo do clã" |
| Botões | "Bloquear publicação" · "Desbloquear publicação" · "Fechar" |
| Bloqueio indisponível (D-08) | "Para bloquear a publicação, primeiro tire o papel de {papel}." |
| Último admin (outra pessoa) | "{nome} é o único admin. Torne outra pessoa admin antes de tirar este papel." |
| Último admin (você) | "Você é o único admin. Torne outra pessoa admin antes de deixar o papel." |

### Destructive confirmation (e as demais confirmações)

| Ação | Título | Texto | Botão de confirmar | Estilo |
|------|--------|-------|--------------------|--------|
| Tornar moderador | "Tornar {nome} moderador?" | "{nome} vai poder publicar mesmo sem o cargo do clã e recebe as ferramentas de moderação quando elas chegarem." | "Sim, tornar moderador" | primary |
| Tornar admin | "Tornar {nome} admin?" | "Admin muda o papel de qualquer pessoa, inclusive o seu, e escolhe as insígnias." | "Sim, tornar admin" | primary |
| Admin → moderador | "Trocar {nome} de admin para moderador?" | "{nome} perde o acesso a este painel e continua podendo publicar." | "Sim, trocar para moderador" | destructive |
| Tirar papel (com o cargo do clã) | "Tirar o papel de {papel} de {nome}?" | "{nome} volta a ser membro e continua publicando pelo cargo do clã." | "Sim, tirar o papel" | destructive |
| Tirar papel (sem o cargo do clã) | "Tirar o papel de {papel} de {nome}?" | "{nome} não tem o cargo do clã e volta a ser usuário comum: lê o blog, mas não publica." | "Sim, tirar o papel" | destructive |
| Rebaixar a si mesmo (D-10) | "Deixar de ser admin?" | "Você perde o acesso a este painel assim que confirmar. Só outro admin consegue devolver o papel." | "Sim, deixar de ser admin" | destructive |
| Bloquear publicação (D-08) | "Bloquear a publicação de {nome}?" | "{nome} continua entrando e lendo o blog, mas não publica até você desbloquear, mesmo com o cargo do clã. A mudança fica no histórico." | "Sim, bloquear" | destructive |
| Desbloquear publicação | "Desbloquear a publicação de {nome}?" | "{nome} volta a publicar se tiver o cargo do clã." | "Sim, desbloquear" | primary |
| Botão de voltar (todas) | — | — | "Voltar" | secondary |
| Pendente (todas) | — | — | "Salvando…" | — |

Resultados (mensagem `role="status"` acima da lista): "{nome} agora é moderador." · "{nome} agora é admin." · "{nome} agora é moderador, não mais admin." · "{nome} não tem mais o papel de {papel}." · "A publicação de {nome} foi bloqueada." · "A publicação de {nome} foi desbloqueada."

Erros da confirmação (`role="alert"`):

| Erro | Copy |
|------|------|
| Último admin (API 409, corrida) | "Não deu: {nome} é o único admin agora. Torne outra pessoa admin antes." |
| Sessão expirada (401) | Vai para `/entrar?erro=sessao` com volta ao painel |
| Falha genérica | "Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando (leva até um minuto)." |

### Privacidade (proposta para o autor aprovar, D-28)

`h1` "Política de Privacidade". **Abertura:** "Este site é o espaço do clã No Law para guardar e mostrar a nossa história. Para ler, não precisa entrar. Para entrar, o site usa a sua conta do Discord."

`h2` **"O que o site guarda"**, `ul`:
1. "A sua escolha de tema (claro ou escuro), salva no seu próprio navegador para a próxima visita."
2. "Se você entrar, a sua sessão, salva no seu navegador para você não precisar entrar de novo a cada visita. Ela vale até você sair."
3. "Se você entrar, estes dados do seu Discord: o ID da conta, o seu @, o nome que aparece no servidor do clã, o seu avatar e os cargos que você tem lá."
4. "Registros técnicos da hospedagem, como data, hora e endereço de acesso, usados para manter o site no ar e investigar problemas."
5. "Avisos automáticos de erro, sem dados pessoais, para a gente corrigir o que quebrar."

`h2` **"Para que serve o login"**, `ul`:
1. "Mostrar quem você é no blog: nome, avatar e as insígnias dos seus cargos."
2. "Saber se você é do clã. Um bot do clã confere os seus cargos no servidor quando você entra e uma vez por dia. Só quem tem o cargo do clã publica."
3. "Guardar quem mudou o papel de quem no blog, para os admins acompanharem."

`h2` **"O que fica público"**: "Membros, moderadores e admins têm um perfil no blog com nome, avatar, @, as insígnias escolhidas pelos admins e desde quando estão no blog. Quem entrou, mas não é do clã, não tem página pública."

`h2` **"O que o site não faz"**: "Não vende os seus dados e não usa nada disso para propaganda. Não lê as suas mensagens nem vê de quais outros servidores você participa. O e-mail da sua conta do Discord não aparece no blog e não é usado para nada. Os serviços que o site usa (hospedagem, login e aviso de erros) recebem só o necessário para funcionar."

`h2` **"Seus dados, sua escolha"**: "Você pode sair quando quiser pelo menu da sua conta. Para apagar os seus dados do blog, peça a um admin do clã."

**Fecho:** "Dúvidas sobre os seus dados? Fale com um admin do clã."

(Sai a frase "Por enquanto ele não pede cadastro." e "Quando o login com o Discord chegar, esta página explica o que muda.". O item 5 só continua verdadeiro se o Sentry seguir sem dados de usuário: `sendDefaultPii` desligado e sem `setUser`; ver Perguntas em aberto.)

---

## UI Considerations

> Cobertura de estados por forma, resolvida pelo pesquisador em 2026-12-04 a partir das 15 superfícies abaixo (a sonda do orquestrador pode substituir estas linhas). O copy de vazio e de erro está em **Copywriting Contract**; aqui só se referencia.

Elementos: E1 botão Entrar / estado da sessão no header · E2 menu da conta (dropdown e painel ☰) · E3 avisos de sessão · E4 `/entrar` · E5 `/entrar/conferindo` · E6 perfil público · E7 avatar · E8 lista de insígnias · E9 lista de pessoas + filtros · E10 diálogo Gerenciar / confirmação · E11 botão Ressincronizar · E12 escolha de insígnias · E13 histórico · E14 navegação interna do painel · E15 Privacidade.

Applicable state considerations resolved: 54 of 54 (47 covered, 5 backstop, 2 dismissed, 0 unresolved). Linhas 45 a 54 acrescentadas em 2026-12-04 pelo orquestrador depois da sonda (`ui-consideration-probe`, 62 categorias propostas para E1 a E15), cobrindo as lacunas de E6, E8, E10 a E14.

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| loading | E1 header antes de saber a sessão | ✅ covered | Espaço reservado de 44x44px (círculo `bg-accent` 32px, `aria-hidden`, sem animação) no desktop e 52px vazios no painel ☰; sem salto de layout ao resolver |
| error | E1 falha ao ler a sessão | ✅ covered | Mostra o estado deslogado ("Entrar com Discord"); nunca mostra papel ou link de admin sem sessão confirmada |
| overflow | E1 linha do header com a conta | ✅ covered | ≥ 1024px: rótulo completo e nome até 160px; 768 a 1023px: "Entrar" / só avatar; < 768px: a conta vai para o ☰. Somas de largura conferidas em 768 e 1024px (Premissa P2) |
| long-text | E1 nome no gatilho | ✅ covered | `truncate` em 160px; o nome completo fica no menu e no nome acessível |
| overflow | E1 header em 320, 375 e 412px, logado e deslogado | 🧪 backstop | Teste E2E `scrollWidth <= innerWidth` nos dois estados e nos dois temas |
| loading | E2 Sair pendente | ✅ covered | "Saindo…", botão desabilitado até o redirecionamento |
| error | E2 falha ao sair | ✅ covered | O handler limpa os cookies locais mesmo se o Supabase falhar e segue para o aviso "Você saiu deste aparelho" (sair nunca prende a pessoa logada) |
| long-text | E2 nome no bloco de identidade | ✅ covered | Até 2 linhas com `overflow-wrap: anywhere` dentro dos 256px |
| overflow | E2 dropdown perto da borda direita | ✅ covered | Alinhado à direita do gatilho, 256px; o gatilho está sempre a ≥ 32px da borda (padding do container) |
| long-text | E3 avisos | ✅ covered | Texto Body quebra em `max-w` 760px; o ✕ fica fixo à direita (`shrink-0`) |
| error | E3 convite do Discord ausente | ✅ covered | Variante sem link (Copywriting "Não-membro sem convite configurado") |
| loading | E4 botão Entrar pendente | ✅ covered | "Abrindo o Discord…" com `aria-disabled` |
| error | E4 cancelado, falha, sessão expirada, 429 | ✅ covered | Caixa `role="alert"` com a copy da tabela "Erros do login" e o botão de tentar de novo logo abaixo |
| long-text | E4 textos de `/entrar` | ✅ covered | `ReadingPage` com `overflow-wrap: anywhere` |
| loading | E5 conferência demorada | ✅ covered | Tela "Entrando…" com status e dragão girando (parado com `reduce`); teto de 60s |
| error | E5 conferência falhou ou passou de 60s | ✅ covered | Segue logado como estava (novo = comum) e mostra o aviso "Discord fora no login" (D-04) |
| populated | E6 perfil com avatar, selo, insígnias | ✅ covered | Layout de S6: cabeçalho, traço, "No blog desde", insígnias em ordem da hierarquia |
| partial | E6 perfil sem insígnias / sem selo | ✅ covered | Seção de insígnias some; selo só para admin/moderador |
| long-text | E6 nome e @ longos (até 32 caracteres, símbolos) | ✅ covered | `h1` em Atkinson com `overflow-wrap: anywhere` e `text-wrap: balance`; quebra em até 3 linhas a 36px |
| error | E6 perfil oculto ou inexistente | ✅ covered | 404 do clã (copy existente); `@` antigo redireciona |
| loading | E7 avatar carregando | ✅ covered | Círculo de tamanho fixo com fundo `bg-secondary` desde o SSR; a foto aparece por cima |
| error | E7 imagem do Discord falhou | ✅ covered | Iniciais (regra em S6) no mesmo círculo |
| empty | E7 conta sem avatar | ✅ covered | Usa o avatar padrão do Discord; se ele também falhar, iniciais |
| populated | E8 insígnias | ✅ covered | Pílulas com ponto 12px e nome, wrap com gap 8px, ordem da hierarquia |
| zero-one-many | E8 insígnias | ✅ covered | Zero: seção oculta; uma: uma pílula sem lista visual estranha; muitas: quebram em linhas |
| long-text | E8 nome de cargo longo (até 100 caracteres) | ✅ covered | Quebra dentro da insígnia (`overflow-wrap: anywhere`, raio 6px), `max-w-full` |
| overflow | E8 cor de cargo sem contraste | ✅ covered | Ajuste por tema até 3:1 (algoritmo e exemplos em Color), testado por unidade |
| empty | E9 busca sem resultado | ✅ covered | Copywriting "Ninguém encontrado" com o link "limpe a busca" |
| loading | E9 lista e filtros | ✅ covered | Renderização no servidor; `loading.tsx` da rota com o card e "Carregando o painel…" (`role="status"`) |
| error | E9 API fora ao carregar | ✅ covered | Copywriting "Erro genérico de carregamento do painel" com "Recarregar" |
| populated | E9 lista com dezenas de pessoas | ✅ covered | Tabela ≥ 1024px, cards abaixo; 50 por página |
| partial | E9 pessoa nunca conferida / última tentativa falhou | ✅ covered | "Ainda não conferido", "Nunca", "A última tentativa falhou" |
| zero-one-many | E9 contagem | ✅ covered | "1 pessoa" / "{n} pessoas" / "{n} de {total} pessoas" |
| overflow | E9 tabela entre 1024 e 1152px | 🧪 backstop | Teste visual em 1024px: as 6 colunas cabem sem rolagem lateral; se não couber, a troca para cards sobe para 1152px |
| long-text | E9 nomes longos nas linhas | ✅ covered | Nome quebra na coluna Pessoa (`overflow-wrap: anywhere`); demais colunas com `whitespace-nowrap` |
| loading | E10 salvando | ✅ covered | "Salvando…", botões desabilitados, `aria-busy`, Esc ignorado |
| error | E10 último admin, 401, falha | ✅ covered | Tabela "Erros da confirmação"; o diálogo continua aberto |
| partial | E10 opções indisponíveis | ✅ covered | Radios desabilitados com nota (último admin); bloqueio desabilitado com nota (D-08) |
| loading, error | E11 Ressincronizar | ✅ covered | "Ressincronizando…"; resultados ok / parcial / falha / recente demais em Copywriting |
| empty | E12 nenhum cargo sincronizado | ✅ covered | Copywriting "Nenhum cargo ainda" apontando para Ressincronizar |
| populated | E12 dezenas de cargos | 🧪 backstop | Lista com botão "Salvar insígnias" repetido no topo acima de 12 cargos; conferir com o servidor real do clã no UAT |
| empty | E13 histórico vazio | ✅ covered | Copywriting "Nenhuma mudança ainda" |
| overflow | E14 navegação do painel em 320px | 🧪 backstop | As 3 pílulas quebram em linha (`flex-wrap`, gap 8px); teste `scrollWidth` em 320px |
| long-text | E15 Privacidade nova | 🧪 backstop | Texto definitivo só depois do checkpoint do autor; teste de conteúdo (sem "LGPD", sem "cookie") e visual em 320px |
| loading | E6 perfil, E12 insígnias, E13 histórico | ✅ covered | Renderização no servidor; `loading.tsx` de cada rota no mesmo padrão do E9 (card + "Carregando…" com `role="status"`) |
| error | E12 e E13 ao carregar | ✅ covered | Mesma copy "Erro genérico de carregamento do painel" com "Recarregar" |
| error | E12 falha ao salvar insígnias | ✅ covered | Copy "Falha genérica" (`role="alert"`); as caixas marcadas continuam como a pessoa deixou |
| populated, zero-one-many, overflow | E13 histórico com uma ou muitas entradas | ✅ covered | Lista `<ol>` sem contagem; 50 por página; "Ver mais antigas" só aparece quando há mais de 50 |
| long-text | E13 frases com nomes longos | ✅ covered | Frase em Body com `overflow-wrap: anywhere`; o `<time>` fica numa linha própria acima |
| long-text | E10 nome da pessoa no título do diálogo | ✅ covered | Título quebra com `overflow-wrap: anywhere` dentro dos 560px; nunca trunca o nome em confirmação |
| long-text | E11 mensagens de resultado | ✅ covered | Texto Body quebra abaixo da linha de sincronização; no celular ocupa 100% |
| loading, error | E8 insígnias | ➖ dismissed | Vêm do cache do banco junto com a página (E6/E9); não têm carregamento nem erro próprios |
| loading, error, long-text | E14 navegação do painel | ➖ dismissed | Três links estáticos de rótulo curto; sem dados nem requisição própria |
| unclassified | E3 avisos, E5 espera | ✅ covered | Revisão manual: estados já cobertos nas linhas de E3 e E5 acima |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | nenhum bloco novo (`button` e `card` já estão no repo desde a Fase 2) | not required |
| Terceiros | nenhum declarado | não aplicável: sem registro de terceiros, o gate de vetting (`shadcn view`) não roda nesta fase |

Nenhum pacote npm novo no web por causa da UI. Se o plano quiser `radix-ui` (dropdown, dialog, avatar) ou `sonner`, isso precisa do aval do autor num `checkpoint:human-verify`, como na Matriz de pacotes da Fase 2; o contrato visual acima não muda.

---

## Premissas assumidas (não perguntadas ao autor)

| # | Decisão | Motivo | Risco se errada |
|---|---------|--------|-----------------|
| P1 | Abaixo de 768px a conta (Entrar, avatar, itens) fica **só no painel ☰**; o header do celular não ganha botão novo | Em 320px marca + tema + ☰ + mais um alvo de 44px estoura a largura | A pessoa não vê de relance que está logada no celular; dá para pôr só o avatar no header a partir de 390px depois |
| P2 | Rótulo do Entrar em duas larguras: "Entrar com Discord" ≥ 1024px e "Entrar" (+ `sr-only`) de 768 a 1023px; nome do gatilho só ≥ 1024px | Soma estimada da linha em 768px: ~645px de 704px disponíveis com "Entrar", ~735px com o rótulo completo | Se a fonte medir mais larga que o estimado, a troca sobe de breakpoint (1 classe) |
| P3 | Ordem do header: marca · navegação · conta · tema (o tema continua no fim) | Não mexer no layout e nos testes da Fase 2; o polimento do botão de tema é do fim do marco | Convenção mais comum seria a conta no fim; troca barata |
| P4 | Insígnia no formato do Discord: pílula neutra + ponto colorido; o texto nunca usa a cor do cargo | Texto sempre AA pelos tokens; ponto precisa só de 3:1; sem `style=` inline; familiar para quem usa Discord | Se o autor quiser o nome na cor do cargo, a cor ajustada precisa chegar a 4,5:1 e entra por variável CSS (`style`), revisando a regra da Fase 2 |
| P5 | Nome de pessoa (inclusive o `h1` do perfil) em Atkinson 700; Yuji Boku só em títulos fixos | Legibilidade de apelidos (crítica Impeccable sobre as capitulares) e caracteres fora do subconjunto latino da Yuji | O perfil fica menos "pincel" que as páginas de leitura |
| P6 | Menu da conta e diálogos sem `radix-ui`: disclosure e `<dialog>` nativos | `radix-ui` não foi aprovado; o padrão disclosure já existe no ☰ | Se o autor aprovar `radix-ui`, troca-se a implementação sem mudar o visual |
| P7 | Painel em três rotas (`/admin/papeis`, `/insignias`, `/historico`) com navegação em pílulas, não abas ARIA | Funciona sem JS, filtros e páginas na URL, testes E2E simples | Nenhum relevante |
| P8 | Tela de espera `/entrar/conferindo` para a conferência do login | A API na Render dorme e a primeira chamada pode levar até ~1 min; sem a tela a pessoa vê o navegador "parado" | Se a pesquisa mostrar que a conferência cabe no callback, a tela some (o resto não muda) |
| P9 | Aviso de não-membro em **todo** login enquanto a pessoa for comum; aviso de membro só no primeiro login | D-23 fala do primeiro login; D-24 quer que quem é do clã saiba pedir o cargo | Pode cansar quem nunca vai ser do clã; dá para limitar a N logins |
| P10 | Membro sem papel extra não tem selo no perfil; Admin/Moderador têm | D-18 cita "papel no blog (moderador/admin)" | Se o autor quiser "Membro" visível, entra um terceiro selo neutro |
| P11 | Uma mudança por confirmação (papel **ou** publicação), cada uma com o seu botão no diálogo | Histórico limpo (uma linha por mudança), confirmações claras | Um clique a mais para quem quer mudar as duas coisas |
| P12 | Filtro "Publicação bloqueada" dentro do select de papel, em vez de um filtro à parte | D-12 pede filtro por papel; o bloqueio é exibido como coluna | Nenhum |
| P13 | Datas no fuso `America/Sao_Paulo`, formato curto no painel e mês por extenso no perfil | O servidor da Vercel roda em UTC; o clã é brasileiro | Membros em outro fuso veem a hora de Brasília |
| P14 | Logout por `POST` (formulário), nunca `GET` | Evita logout forçado por imagem/link de terceiros | Nenhum |

---

## Respostas do autor (2026-12-04)

- **A1 · Insígnias:** pílula neutra com bolinha na cor do cargo (P4 confirmada). O nome do cargo nunca usa a cor do cargo; a regra da Fase 2 contra `style=` continua.
- **A2 · Logo do Discord:** sempre **branco**, em todos os usos (faixa do header, painel ☰, `/entrar`, avisos), conforme as regras de marca do Discord. Não usa o dourado da faixa.
- **A3 · Aviso de não-membro:** em **todo login** enquanto a pessoa não for membro, e pode ser fechado (P9 confirmada).
- **A4 · Histórico:** registra também as mudanças automáticas de membro, com o autor **"Conferência com o Discord"**, só quando o estado muda. Isso estende o D-11 do CONTEXT.

### Condição para o texto da Privacidade (não é escolha do autor)

O texto proposto diz que o e-mail "não aparece no blog e não é usado para nada" e que os avisos de erro vão "sem dados pessoais". O spike da fase precisa confirmar se o Supabase guarda o e-mail na tabela de login e se o Sentry fica sem dados do usuário logado. Se algo disso não se confirmar, o texto muda **antes** do checkpoint de aprovação do autor (D-28).

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-04 (gsd-ui-checker, Sonnet). FLAGs das dimensões 1, 2 e 7 aplicados depois da verificação: CTAs "Filtrar pessoas" e `aria-label` do Ressincronizar, ponto focal por superfície e a lista do registro marcada como ilustrativa.
