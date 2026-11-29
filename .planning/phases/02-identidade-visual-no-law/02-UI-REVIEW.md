# Fase 02 — Revisão de UI

**Auditado em:** 2026-11-28
**Baseline:** `02-UI-SPEC.md` (contrato aprovado em 2026-11-27)
**Screenshots:** capturadas, mas da produção (https://blog-no-law.vercel.app), não do branch. Ajustes do branch (parágrafo novo da capa, rótulo "Menu", link do erro global) podem não aparecer nas imagens. Captura via Docker (`mcr.microsoft.com/playwright:v1.65.1-noble`), 4 rotas × 2 viewports (375×812, 1280×800) × 2 temas. Arquivos em `/tmp/claude-1000/-home-jgui-Blog-No-Law/1a67d2b7-c086-403a-b851-d833a9bc6e03/scratchpad/uat-shots/` (`home|sobre|regras|privacidade-{mobile|desktop}-{dark|light}.png`).
**Interaction captures:** off (`workflow.ui_interaction_capture` desligado). Achados de interação são derivados do código, não de captura.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | CTAs e estados de erro/404 com texto específico; sem rótulo genérico encontrado |
| 2. Visuals | 3/4 | Identidade forte e hierarquia clara; ornamento de pincel sobrepõe texto corrido na capa mobile |
| 3. Color | 3/4 | Tokens batem com o contrato e os contrastes passam AA; cores hex fixas em SVGs fora de token |
| 4. Typography | 4/4 | Só os tokens `text-display/heading/body/label` e pesos 400/700; nenhum tamanho fora da escala |
| 5. Spacing | 3/4 | Valores arbitrários fora da escala (`h-3.5`, `rounded-[7px]`) e breakpoint `max-[480px]` não declarado |
| 6. Experience Design | 3/4 | Foco visível, `aria-expanded`/`aria-current`, `prefers-reduced-motion`, 404 e erro global; estados de interação só verificados por código |

**Overall: 19/24**

Nenhum pilar ficou em 1. Não há BLOCKER. Os WARNINGs abaixo são de qualidade, não de fluxo quebrado.

---

## Top 3 Priority Fixes

1. **Ornamento de pincel sobreposto ao texto corrido na capa mobile** — leitura do parágrafo de abertura é interrompida por manchas vermelhas (visíveis em `home-mobile-dark.png`, perto de "Somos" e "histórias") — afastar o pincel decorativo do bloco de texto (`position`/`z-index` ou margem) ou ocultá-lo abaixo de `md`. Verificar no branch antes de fechar.
2. **Valores de espaçamento fora da escala do contrato** — `h-3.5` (14px não é múltiplo de 4 e a spec proíbe valor fora da tabela) e `rounded-[7px]` no bastão da capa (`app/page.tsx:18`) — trocar por `h-4` (16px) e `rounded-sm`/`rounded-md`, ou registrar a exceção na spec se for intencional.
3. **Cores hex fixas em componentes SVG** — `#c8a04a` (aro dourado) em `components/dragon-mark.tsx:7` e `components/ornaments/cloud.tsx:7` não existe nos tokens do contrato, e `#ac020f`/`#420b0d` estão duplicados em `brush-stroke.tsx` e nos dois arquivos acima — mover para variáveis CSS (`var(--primary)` etc.) ou centralizar as constantes em um só módulo de tokens, para que mudança de tema não exija editar três arquivos.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

- CTAs específicos: "Conheça o clã" na capa (`app/page.tsx`). Texto de 404: "Voltar para o início" (`app/not-found.tsx:17`). Erro global: "Voltar para a página inicial" (`app/global-error.tsx:49`). Nenhum "Submit", "OK", "Click Here" ou "Save" encontrado nos arquivos auditados.
- Estado de erro global não expõe `error.message`, `digest` nem pilha ao visitante (comentário e implementação em `app/global-error.tsx`). Bom.
- Não verifiquei palavra por palavra todo o copy contra a tabela "Copywriting Contract" do UI-SPEC. Nota de limite: a conferência ficou em amostragem. Por isso a nota fica em 3, não 4.
- Captura da produção mostra o parágrafo antigo da capa. Esperado pelo ajuste não publicado; não é defeito do branch.

### Pillar 2: Visuals (3/4)

- Hierarquia boa: `h1` em Display (Yuji Boku), label em caixa alta com tracking, corpo em Atkinson. Leitura em card com faixa de gradiente no topo (`regras-desktop-light.png`).
- `WARNING`: na capa mobile (`home-mobile-dark.png`) o pincel decorativo cruza o parágrafo de abertura. Há manchas vermelhas em cima de "Somos" e de "histórias", o que prejudica a leitura e foge da regra "ornamento só um toque nas páginas de leitura".
- Ícones: `components/icons.tsx` e `dragon-mark.tsx` são `aria-hidden` e o botão tem rótulo próprio ("Menu", com `aria-expanded`). Correto.
- O botão de tema usa `aria-label` dinâmico ("Mudar para tema claro/escuro") em `components/theme-toggle.tsx:74`. Correto.

### Pillar 3: Color (3/4)

- Tokens em `app/globals.css` batem com o contrato: claro `#ecdcc4`/`#f6eddc`/`#8a0210`, escuro `#000000`/`#420b0d`/`#ff6b75`.
- Contraste calculado (WCAG 2.x):
  - Corpo escuro `#d3aa82` sobre `#420b0d`: 7,66:1 (AA).
  - Secundário escuro `#bfa07f` sobre `#420b0d`: 6,65:1 (AA).
  - Link escuro `#ff6b75` sobre `#420b0d`: 5,92:1 (AA).
  - Branco sobre `#ac020f` (botão): 7,58:1 (AA).
  - Corpo claro `#1a1210` sobre `#f6eddc`: 15,88:1 (AA).
  - Link claro `#8a0210` sobre `#f6eddc`: 8,62:1 (AA).
  - Borda clara `#8a6a4a` sobre `#ecdcc4`: 3,68:1 (passa como componente de UI, 3:1).
- `WARNING`: `#c8a04a` (ouro) em `components/dragon-mark.tsx:7` e `components/ornaments/cloud.tsx:7` não é token. `#ac020f` e `#420b0d` aparecem como constantes em `brush-stroke.tsx:5-6`, `dragon-mark.tsx` e `cloud.tsx`. Hoje funciona, mas não segue a origem única de tokens que o contrato pede.
- Distribuição 60/30/10 visível nas capturas: fundo escuro/pergaminho dominante, card como secundário, vermelho restrito a botão, pílula ativa e ornamento. Conforme.
- `app/kit/page.tsx:60` usa `style={{ backgroundColor: hex }}` nas amostras da paleta. Aceitável por ser a página de amostras; não é fonte de cor de componente.

### Pillar 4: Typography (4/4)

- Classes encontradas (contagem em `app/` e `components/`): `text-label` (30), `text-body` (20), `text-display` (10), `text-heading` (4); pesos `font-normal` (2) e `font-bold` (1). Só os quatro tamanhos e dois pesos do contrato.
- Títulos com `font-synthesis: none` e sem negrito falso (regra da spec em Yuji Boku, peso 400).
- `text-wrap: balance` e `pretty` seguidos conforme a regra.
- Sem itálico fora de `<em>`.

### Pillar 5: Spacing (3/4)

- `WARNING`: `h-3.5` no bastão da capa (`app/page.tsx:18`). 14px não é múltiplo de 4 e não está na tabela da spec.
- `WARNING`: `rounded-[7px]` no mesmo bastão. A spec tem `rounded-sm` (4px), `--radius` (6px) e `rounded-full`. 7px fica fora da escala.
- `INFO`: `max-[480px]:` (`app/page.tsx:12,44`) cria um breakpoint que não está no contrato. O contrato usa 768px como divisor. Documentar ou trocar para `md`.
- `INFO`: `tracking-[3px]` e `shadow-[...]` são arbitrários, mas vêm da própria spec (letter-spacing 3px; sombra do bastão). Aceitável.
- `max-w-190` (760px) e `gap-4` estão na escala. Conforme.

### Pillar 6: Experience Design (3/4)

- Foco visível global: `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }` em `app/globals.css:217`. Conforme ao contrato.
- Movimento reduzido: `@media (prefers-reduced-motion: reduce)` em `app/globals.css:245` e em `components/ornaments/petals.module.css:90`. Conforme.
- Menu mobile: disclosure com `aria-expanded` e `aria-controls`, rótulo "Menu" (`components/mobile-menu.tsx:65-67`). Navegação com `aria-label="Principal"` e `aria-current="page"` só na rota exata (`components/nav-links.tsx`). Conforme ao contrato.
- Erro e 404: `app/not-found.tsx` e `app/global-error.tsx` existem, com `lang="pt-BR"` em ambos.
- Ornamentos decorativos marcados como `aria-hidden` em todos os arquivos (`petals.tsx`, `hanko.tsx`, `cloud.tsx`, `brush-stroke.tsx`).
- Limite: a página é majoritariamente estática, então estados de carregamento e vazio quase não se aplicam. A avaliação de interação vem do código, não de captura de clique. Não confirmei o teste de teclado do menu mobile em navegador.
- Nota: sem achado de registry (projeto sem `components.json` nesta fase).

---

## Files Audited

- `.planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md`
- `apps/web/app/globals.css`, `apps/web/lib/theme.ts`
- `apps/web/app/page.tsx`, `app/layout.tsx`, `app/not-found.tsx`, `app/global-error.tsx`, `app/kit/page.tsx`, `app/status/page.tsx`
- `apps/web/components/site-header.tsx`, `site-footer.tsx`, `mobile-menu.tsx`, `nav-links.tsx`, `theme-toggle.tsx`, `icons.tsx`, `dragon-mark.tsx`, `prose.tsx`, `reading-page.tsx`
- `apps/web/components/ornaments/brush-stroke.tsx`, `cloud.tsx`, `hanko.tsx`, `petals.tsx`, `petals.module.css`
- Capturas de produção listadas no cabeçalho
