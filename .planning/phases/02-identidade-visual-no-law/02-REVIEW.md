---
phase: 02-identidade-visual-no-law
reviewed: 2026-11-28T00:00:00Z
depth: standard
files_reviewed: 88
files_reviewed_list:
  - apps/web/app/global-error.test.tsx
  - apps/web/app/global-error.tsx
  - apps/web/app/globals.css
  - apps/web/app/kit/page.test.tsx
  - apps/web/app/kit/page.tsx
  - apps/web/app/layout.test.tsx
  - apps/web/app/layout.tsx
  - apps/web/app/manifest.test.ts
  - apps/web/app/manifest.ts
  - apps/web/app/not-found.test.tsx
  - apps/web/app/not-found.tsx
  - apps/web/app/page.test.tsx
  - apps/web/app/page.tsx
  - apps/web/app/privacidade/page.test.tsx
  - apps/web/app/privacidade/page.tsx
  - apps/web/app/regras/page.test.tsx
  - apps/web/app/regras/page.tsx
  - apps/web/app/sobre/page.test.tsx
  - apps/web/app/sobre/page.tsx
  - apps/web/app/status/page.tsx
  - apps/web/components.json
  - apps/web/components/dragon-mark.tsx
  - apps/web/components/icons.tsx
  - apps/web/components/mobile-menu.test.tsx
  - apps/web/components/mobile-menu.tsx
  - apps/web/components/nav-links.tsx
  - apps/web/components/ornaments/brush-stroke.tsx
  - apps/web/components/ornaments/cloud.tsx
  - apps/web/components/ornaments/hanko.tsx
  - apps/web/components/ornaments/ornaments.test.tsx
  - apps/web/components/ornaments/petals.module.css
  - apps/web/components/ornaments/petals.tsx
  - apps/web/components/prose.tsx
  - apps/web/components/reading-page.test.tsx
  - apps/web/components/reading-page.tsx
  - apps/web/components/site-footer.tsx
  - apps/web/components/site-header.test.tsx
  - apps/web/components/site-header.tsx
  - apps/web/components/theme-toggle.test.tsx
  - apps/web/components/theme-toggle.tsx
  - apps/web/components/ui/button.test.tsx
  - apps/web/components/ui/button.tsx
  - apps/web/components/ui/card.test.tsx
  - apps/web/components/ui/card.tsx
  - apps/web/e2e/capa.spec.ts
  - apps/web/e2e/erros.spec.ts
  - apps/web/e2e/helpers.ts
  - apps/web/e2e/identidade.spec.ts
  - apps/web/e2e/kit.spec.ts
  - apps/web/e2e/marca.spec.ts
  - apps/web/e2e/navegacao.spec.ts
  - apps/web/e2e/paginas.spec.ts
  - apps/web/e2e/status.spec.ts
  - apps/web/e2e/tema.spec.ts
  - apps/web/lib/conteudo.test.ts
  - apps/web/lib/conteudo.ts
  - apps/web/lib/contrast.test.ts
  - apps/web/lib/contrast.ts
  - apps/web/lib/fonts.ts
  - apps/web/lib/marca-consistencia.test.tsx
  - apps/web/lib/nav.ts
  - apps/web/lib/security-headers.test.ts
  - apps/web/lib/security-headers.ts
  - apps/web/lib/site.test.ts
  - apps/web/lib/site.ts
  - apps/web/lib/theme.test.ts
  - apps/web/lib/theme.ts
  - apps/web/lib/tokens.ts
  - apps/web/lib/utils.test.ts
  - apps/web/lib/utils.ts
  - apps/web/next.config.ts
  - apps/web/package.json
  - apps/web/playwright.config.ts
  - apps/web/postcss.config.mjs
  - apps/web/test/status.int-spec.ts
  - apps/web/tsconfig.json
  - apps/web/types/next.d.ts
  - apps/web/vitest.config.ts
  - docs/runbooks/deploy.md
  - scripts/brand/ico.mjs
  - scripts/brand/ico.test.mjs
  - scripts/brand/icons.mjs
  - scripts/brand/icons.test.mjs
  - scripts/brand/images.mjs
  - scripts/brand/images.test.mjs
  - scripts/smoke-local.sh
  - scripts/verify-remote-web.sh
  - scripts/verify-remote-web.test.mjs
findings:
  critical: 0
  warning: 4
  info: 7
  total: 11
  necessity: 1
status: issues_found
---

# Phase 2: Relatório de Code Review

**Revisado:** 2026-11-28
**Profundidade:** standard
**Arquivos revisados:** 88
**Status:** issues_found

## Resumo

Foram revisados os 88 arquivos da fase: tokens e tema, script anti-flash, faixas de tinta, menu móvel, capa, páginas institucionais, `/kit`, CSP v1 estática, manifesto, ícones, scripts de geração de marca (sharp), `verify-remote-web.sh` e os testes unitários e E2E. Os arquivos de teste foram lidos com foco em confiabilidade (asserções vazias, padrões instáveis). Nenhum problema nessa linha foi encontrado além do que está listado abaixo.

Pontos verificados e sem defeito:

- **Injeção de script no tema.** `THEME_INIT_SCRIPT` é uma constante sem dado de runtime. O valor lido do `localStorage` passa por allowlist exata e nunca chega ao DOM.
- **XSS nas páginas de conteúdo.** Todo o conteúdo institucional é renderizado como texto JSX. Não há `dangerouslySetInnerHTML` no escopo.
- **CSP.** A construção é estática, a origem do Sentry é extraída só como `origin` e DSN inválido ou `http:` não libera nada.
- **`verify-remote-web.sh`.** Todas as variáveis estão entre aspas e o HTML é passado ao `node -e` por `argv`, não por interpolação. Não há injeção de comando e nenhum corpo de resposta é impresso.
- **Scripts de marca.** Não aceitam entrada de rede e `--out` é resolvido a partir da raiz do repositório.

Não há problema crítico. Os pontos que merecem correção são: o botão de recuperação do `global-error` que pode não recuperar nada, a CSP com `'unsafe-inline'` em `script-src` antes da chegada de conteúdo de usuário, um reset indevido do tema ao montar um segundo `ThemeToggle`, e a verificação remota que prova menos do que declara.

## Warnings

### WR-01: "Voltar para a página inicial" do `global-error` pode não recuperar o erro

**File:** `apps/web/app/global-error.tsx:46`
**Issue:** O CTA é um `<Link href="/">` (navegação suave) e a prop `reset` está declarada (`reset?: () => void`), mas nunca é usada. O error boundary raiz do App Router só se limpa quando o `pathname` muda. Se o erro acontece em `/` (a capa), o clique em "Voltar para a página inicial" navega para o mesmo caminho e a tela de erro continua. O visitante fica preso até recarregar à mão. Em outras rotas o `Link` funciona, o que esconde o problema nos testes. O teste unitário só confere `href="/"` e a classe, e o E2E admite que não consegue provocar o erro global (`erros.spec.ts:5-6`).
**Fix:** Usar navegação completa, que sempre sobe uma árvore nova, e opcionalmente tentar o `reset` antes:
```tsx
// global-error.tsx: renderiza fora do layout raiz, então um <a> comum é o mais seguro
// eslint-disable-next-line @next/next/no-html-link-for-pages
<a href="/" className={buttonVariants({ variant: 'primary' })}>
  Voltar para a página inicial
</a>
```
O `buttonVariants` continua aplicável e o teste atual (`<a ... href="/" ... bg-brand-button`) segue passando.

**Resolução:** corrigido (`c72230c`). O CTA virou `<a href="/">` (navegação completa) e o teste reprova o uso de `next/link`.

### WR-02: CSP v1 com `'unsafe-inline'` em `script-src` deixa a CSP sem efeito contra XSS antes da Fase 4

**File:** `apps/web/lib/security-headers.ts:52`
**Issue:** `script-src 'self' 'unsafe-inline'` anula, na prática, a CSP como defesa contra XSS refletido ou armazenado: qualquer `<script>` inline injetado executa. Hoje o risco é baixo porque o site só renderiza texto estático e `/status`. O comentário da linha 40-47 adia o aperto para a Fase 4, quando chega conteúdo de usuário (HTML sanitizado, comentários). Esse adiamento não está protegido por nenhum teste ou gate: `security-headers.test.ts:60` afirma explicitamente que `script-src` é `'self' 'unsafe-inline'`, então o contrato atual consagra o valor. Se a Fase 4 chegar sem o aperto, a única barreira passa a ser a sanitização na escrita.
**Fix:** Registrar o aperto como requisito bloqueante da Fase 4 (ROADMAP/REQUIREMENTS) e, antes dela, avaliar a troca por `'nonce-...'` + `'strict-dynamic'` via `proxy.ts` (custo: rotas dinâmicas) ou por hashes. O script do tema é constante e pode ter hash SHA-256 fixo, mas os scripts de bootstrap do Next variam por página. Até lá, um teste que falhe quando `'unsafe-inline'` ainda estiver em `script-src` e a rota de posts existir impede o esquecimento.

**Resolução:** adiado (deferred). O aperto da CSP (nonce/`strict-dynamic` ou hashes) é dívida registrada para a Fase 4, quando chega conteúdo de usuário.

### WR-03: Montar um segundo `ThemeToggle` desfaz a troca de tema quando o `localStorage` está bloqueado

**File:** `apps/web/components/theme-toggle.tsx:45-48`
**Issue:** O `useLayoutEffect` de montagem reaplica `readStoredTheme()` no `<html>`. Com storage bloqueado (modo privado restrito, política de navegador), `readStoredTheme()` devolve sempre `'dark'`. Cenário: o visitante troca para o claro (vale só na sessão, como o comentário da linha 57 promete), navega por `Link` até `/kit` e o segundo `ThemeToggle` (`app/kit/page.tsx:295`) monta, força `dark` e dispara `notify()`. O tema volta ao escuro sem ação do visitante. O mesmo efeito de montagem também significa que não há sincronização entre abas (sem ouvinte de `storage`), então outra aba fica com o tema antigo até recarregar.
**Fix:** Limitar o reaplicar ao caso em que o atributo foi realmente apagado, sem sobrescrever uma escolha de sessão:
```tsx
useLayoutEffect(() => {
  const root = document.documentElement;
  if (!root.hasAttribute('data-theme')) {
    root.setAttribute('data-theme', readStoredTheme());
    notify();
  }
}, []);
```
E, se quiser sincronizar abas, ouvir `window.addEventListener('storage', ...)` filtrando por `THEME_KEY`.

**Resolução:** corrigido (`0ff84e3`). `themeOnMount` mantém o `data-theme` atual do `<html>` quando o storage está bloqueado, e há sincronização entre abas pelo evento `storage`.

### WR-04: `verify-remote-web.sh` declara provar os cabeçalhos de segurança mas confere só dois

**File:** `scripts/verify-remote-web.sh:80-83`
**Issue:** O cabeçalho do script e o runbook (`docs/runbooks/deploy.md`, "Identidade visual publicada") vendem a verificação como prova dos cabeçalhos de segurança da produção. O código só confere `frame-ancestors 'none'` e `X-Frame-Options: DENY`. Uma regressão que remova `object-src 'none'`, `base-uri`, `form-action`, adicione `'unsafe-eval'` ou perca `X-Content-Type-Options: nosniff` passa na verificação de produção. O E2E (`kit.spec.ts:67-78`) cobre isso, mas contra um `next start` local, e não contra o que a Vercel de fato serve (que pode injetar ou sobrescrever cabeçalhos). Os ícones também são conferidos só por status 200, sem tipo de conteúdo para `/favicon.ico` e `/apple-icon.png` (um HTML de erro 200 passaria).
**Fix:** Acrescentar, sobre os mesmos `$HEADERS`:
```bash
grep -iE "^content-security-policy:.*object-src[[:space:]]+'none'" "$HEADERS" > /dev/null || fail csp
! grep -iE '^content-security-policy:.*unsafe-eval' "$HEADERS" > /dev/null || fail csp
grep -iE '^x-content-type-options:[[:space:]]*nosniff' "$HEADERS" > /dev/null || fail nosniff
grep -iE '^referrer-policy:' "$HEADERS" > /dev/null || fail referrer
```
E conferir `content_type` de `/apple-icon.png` (`image/png`) e `/favicon.ico` (`image/x-icon` ou `image/vnd.microsoft.icon`). Ajustar a lista de saídas documentada e os testes de `verify-remote-web.test.mjs`.

## Info

**Resolução:** corrigido (`e419b20`). O script confere `object-src 'none'`, ausência de `unsafe-eval`, `nosniff`, `Referrer-Policy` e o tipo de `/favicon.ico` e `/apple-icon.png`; testes e runbook atualizados.

### IN-01: `verify-remote-web.sh` não valida a URL base e extrai mal o caminho do `og:image` sem path

**File:** `scripts/verify-remote-web.sh:24`, `scripts/verify-remote-web.sh:91`
**Issue:** `BASE=${1%/}` é concatenado direto ao `curl`. Um argumento começando com `-` seria lido como opção, e esquemas como `file://` seriam aceitos. A fonte hoje é a variável `WEB_BASE_URL` do GitHub (confiável), então é só endurecimento. Além disso, `og_path=/${og#https://*/}` assume que há uma barra depois do host: um `og:image` como `https://host` (sem caminho) vira `/https://host` e o `fail og_image` sai com a mensagem errada. O script também só usa o caminho do `og:image` e nunca confere se o host dele é o do site (decisão documentada no runbook), então um `NEXT_PUBLIC_SITE_URL` errado em produção passa.
**Fix:** Validar logo após o `BASE`:
```bash
case "$BASE" in
  https://*|http://127.0.0.1*|http://localhost*) ;;
  *) echo "uso: $0 {base_url} (https:// ou http://localhost)" >&2; exit 2 ;;
esac
```
Usar `curl --proto '=http,https'`. Opcionalmente aceitar `VERIFY_OG_HOST` para exigir o host esperado em produção.

**Resolução:** adiado (deferred). Endurecimento de baixo risco: a URL base vem de variável confiável do GitHub.

### IN-02: Botão do menu móvel troca o `aria-label` e usa `aria-expanded` ao mesmo tempo

**File:** `apps/web/components/mobile-menu.tsx:56-58`
**Issue:** O padrão de disclosure do ARIA recomenda rótulo fixo com `aria-expanded` indicando o estado. Com `aria-label` mudando entre "Abrir menu" e "Fechar menu" mais `aria-expanded="true"`, leitores de tela anunciam algo como "Fechar menu, expandido", o que é redundante e confuso. Há também o `Escape` ouvido no `document` (linhas 27-37): com o menu aberto, o `Esc` devolve o foco ao botão mesmo que o foco do visitante esteja em outro lugar da página, já que o painel não fecha ao clicar fora.
**Fix:** Usar um rótulo estável ("Menu") com `aria-expanded`, ou manter o rótulo dinâmico e remover o `aria-expanded`. Restringir o `Esc` a quando o foco está dentro do `<div>` do menu, ou fechar também no `focusout` para fora do contêiner. Os E2E em `navegacao.spec.ts` dependem dos nomes "Abrir menu" e "Fechar menu" e precisariam acompanhar.

**Resolução:** corrigido (`6562197`, formatação em commit seguinte). Rótulo fixo "Menu" com `aria-expanded` e Esc só age com o foco dentro da faixa; E2E, BDD e UI-SPEC acompanharam.

### IN-03: `.faixa` não redefine `--muted-foreground`, então esse token fica ilegível dentro da faixa no tema claro

**File:** `apps/web/app/globals.css:88-99`, `apps/web/lib/tokens.ts:50-58`
**Issue:** A faixa redefine `--background`, `--foreground`, `--link`, `--border`, `--ring`, `--accent` e `--panel`, mas não `--muted-foreground`. Qualquer `text-muted-foreground` colocado no header ou no rodapé herda o `#5c4631` do tema claro sobre fundo preto (razão por volta de 2:1, reprova AA). Hoje nenhum componente da faixa usa essa classe, então não há defeito visível, e o teste de contraste não cobre porque o escopo `faixa` de `TOKENS` não lista esse par. É um defeito latente para a próxima pessoa que adicionar um texto secundário no header ou rodapé.
**Fix:** Definir `--muted-foreground` (por exemplo `#bfa07f`, o valor do escuro) em `.faixa` e em `TOKENS.faixa`, e acrescentar o par `muted-foreground` sobre `FAIXA_BGS` em `CONTRAST_PAIRS`.

**Resolução:** corrigido (`9a96e0e`). `.faixa` e `TOKENS.faixa` redefinem `--muted-foreground` e o par entrou no contrato de contraste.

### IN-04: Comentário de `site.ts` cita `canonical` que não existe

**File:** `apps/web/lib/site.ts:14`, `apps/web/lib/site.ts:31-36`
**Issue:** O comentário diz que a base das URLs absolutas serve a "og:image, canonical", mas `siteMetadata` não define `alternates.canonical`. Sem canonical, previews da Vercel (`*.vercel.app` com outro host) e o domínio de produção servem o mesmo conteúdo sem um sinal canônico para buscadores. Os previews têm Deployment Protection, o que reduz o risco, mas o comentário induz a achar que está coberto.
**Fix:** Ajustar o comentário para "og:image" ou adicionar `alternates: { canonical: '/' }` em `siteMetadata` e `alternates: { canonical: '/sobre' }` etc. por página (o `metadataBase` resolve para absoluta).

**Resolução:** adiado (deferred). Só o comentário diverge e os previews têm Deployment Protection; resolver junto com o SEO da Fase 4.

### IN-05: Runbook de rollback expõe a URL do deploy hook no `argv` e usa caminho previsível em `/tmp`

**File:** `docs/runbooks/deploy.md:88-91`, `docs/runbooks/deploy.md:151-152`
**Issue:** O passo manda colar o hook "num prompt sem eco, nunca na linha de comando", mas em seguida o passa como argumento do `curl` (`"$RENDER_DEPLOY_HOOK_URL&imgURL=$IMG_ENC"`). O argumento fica legível em `/proc/<pid>/cmdline` e em `ps` por qualquer usuário local durante a execução. Numa máquina de uso pessoal o risco é pequeno, mas contradiz a regra declarada no mesmo documento. A checagem de produção também grava em `/tmp/status.html` (nome fixo e previsível, sujeito a symlink em máquina multiusuário).
**Fix:** Passar a URL por stdin com `curl -K -` (`printf 'url = "%s"\n' "$URL" | curl -fsS -o /dev/null -X POST -K -`) e usar `mktemp` para o arquivo temporário da checagem.

**Resolução:** adiado (deferred). Risco pequeno em máquina de uso pessoal; ajuste do runbook fica para uma revisão de operação.

### IN-06: Detalhes frágeis nos E2E e no smoke local

**File:** `apps/web/e2e/erros.spec.ts:9-10`, `apps/web/e2e/capa.spec.ts:10`, `apps/web/e2e/status.spec.ts:33`, `scripts/smoke-local.sh:121`
**Issue:** (a) `erros.spec.ts` chama `comTema(page, tema)` duas vezes na mesma página; cada chamada acumula um `addInitScript`, e o teste só passa porque `dark` vem antes de `light` (o último vence). Inverter a ordem de `TEMAS` quebraria o segundo ciclo sem pista do motivo. (b) A porta do web degradado (`3202`) está escrita à mão em `capa.spec.ts` e `status.spec.ts`, duplicando `DEGRADED_WEB_PORT` do `playwright.config.ts`. (c) `smoke-local.sh` sobe o Postgres do compose (`docker compose ... up -d --wait`) e o `cleanup` não o derruba, deixando um contêiner órfão a cada execução.
**Fix:** (a) Abrir uma página nova por tema, como nos outros specs. (b) Exportar a porta (ou derivá-la de `process.env`) a partir de um único módulo de config e importá-la nos specs. (c) Registrar `docker compose -f compose.test.yaml down` no `trap cleanup` quando o script tiver sido quem subiu o serviço.

**Resolução:** adiado (deferred). Fragilidades de E2E e smoke local sem impacto no produto; tratar em limpeza de testes.

### IN-07: `REGRAS_PROVISORIAS` guarda um estado que não pode ocorrer

**File:** `apps/web/lib/conteudo.ts:66`, `apps/web/app/regras/page.tsx:15`
**Category:** necessity
**Issue:** `REGRAS_PROVISORIAS = REGRAS.grupos.length === 0` é avaliado sobre uma constante literal com três grupos (`conteudo.ts:41-62`), logo é sempre `false`, e o `!REGRAS_PROVISORIAS &&` da página é sempre verdadeiro. O comentário da linha 29 justifica pela hipótese de "um dia ficar sem grupos", que não existe no código: não há fonte dinâmica, CMS nem entrada que possa esvaziar a lista. É um ramo de generalidade sem instanciação, com um símbolo exportado e testado só para manter esse ramo vivo. Evidência: `REGRAS` é `export const` com `grupos` preenchido e nenhum outro módulo o altera.
**Fix:** Remover `REGRAS_PROVISORIAS` e o condicional da página, renderizando `REGRAS.grupos.map(...)` direto. Se as regras voltarem a ser provisórias, reintroduzir o ramo nesse momento.

**Resolução:** adiado (deferred). Achado de necessidade: remover código é decisão de escopo da pessoa responsável, fora do `critical_warning`.

---

_Revisado: 2026-11-28_
_Revisor: Claude (gsd-code-reviewer)_
_Profundidade: standard_
