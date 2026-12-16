# Funcionalidade: Entrar com o Discord e voltar para onde estava

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@unit` roda no Vitest do web (`apps/web/lib`, `components` e `app`); `@e2e` roda em
`apps/web/e2e/login.spec.ts` (Playwright, com GoTrue real e Discord falso do 03-03).
Os cenários marcados "03-19" ganham teste naquele plano.

Como pessoa do clã
Quero entrar com o meu Discord e voltar para onde eu estava
Para usar o blog com a minha conta sem criar senha

## Cenário: Membro entra e volta para a página de onde clicou

Tags: `@e2e`

- **Dado** que a pessoa está no servidor do clã com o cargo de membro e lê `/sobre`
- **Quando** ela vai a Entrar, clica em "Entrar com Discord" e autoriza no Discord
- **Então** ela volta para `/sobre` (D-23)
- **E** o perfil dela existe no banco como membro do clã

## Cenário: Conta do Discord sem e-mail entra igual

Tags: `@e2e` (03-19)

- **Dado** que a conta do Discord não tem e-mail
- **Quando** a pessoa entra
- **Então** ela entra e volta para a página de origem (AUTH-01)

## Cenário: Cookie da sessão não é legível por JavaScript, não guarda o token do Discord e vale por 400 dias

Tags: `@unit` `@e2e`

- **Dado** que a pessoa entrou
- **Então** os cookies `sb-…-auth-token` são `httpOnly` e `SameSite=Lax`
- **E** `document.cookie` não mostra nada com `sb-`
- **E** nenhum cookie guarda o `provider_token` do Discord
- **E** o cookie de sessão expira daqui a pelo menos 399 dias, nunca some ao fechar o navegador (D-25)
- **E** o `Set-Cookie` gerado com as opções da sessão traz `Max-Age=34560000`, `HttpOnly`, `Path=/` e `SameSite=lax`

## Cenário: Destino de volta para fora do site vira a capa

Tags: `@unit` (03-19)

- **Dado** que o destino de volta é `//outro.site`, `https://outro.site`, `/\outro` ou `/auth/callback`
- **Quando** a pessoa entra
- **Então** ela volta para a capa (D-23)

## Cenário: Cancelar no Discord mostra o aviso de cancelado

Tags: `@e2e` (03-19)

- **Quando** a pessoa cancela a autorização no Discord
- **Então** `/entrar` mostra "Você cancelou a entrada no Discord. Quando quiser, é só tentar de novo."

## Cenário: API recusou a conta mostra a falha

Tags: `@e2e` (03-19)

- **Quando** a API recusa a conta depois do Discord
- **Então** `/entrar` mostra a frase de falha com `role="alert"`

## Cenário: Muitas tentativas mostra o limite

Tags: `@e2e` (03-19)

- **Quando** a API responde 429 ao conferir a sessão
- **Então** `/entrar` mostra "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo."

## Cenário: Visitante lê tudo sem entrar e encontra Entrar em /entrar

Tags: `@unit` `@e2e`

- **Dado** que a pessoa não entrou
- **Quando** ela abre `/entrar`
- **Então** vê o título "Entrar", a explicação de que ler não exige conta, o botão "Entrar com Discord" e a nota de privacidade com link para `/privacidade` (AUTH-04)
- **E** a página não tem violação de acessibilidade nos dois temas, no desktop e no celular

## Cenário: Erro de login aparece com a frase certa

Tags: `@unit`

- **Quando** `/entrar?erro=cancelado`, `falha`, `sessao` ou `limite` é aberto
- **Então** um bloco `role="alert"` mostra a frase exata da tabela "Erros do login", antes do botão
- **E** um `erro` desconhecido não mostra bloco nenhum

## Cenário: Botão Entrar vira "Abrindo o Discord…" ao clicar

Tags: `@unit`

- **Quando** a pessoa clica em "Entrar com Discord"
- **Então** o texto vira "Abrindo o Discord…", o botão ganha `aria-disabled="true"` e um segundo clique não navega de novo (D-22)

## Cenário: Login sem configuração (preview) mostra a falha

Tags: `@unit`

- **Dado** que faltam `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` ou `SITE_URL`
- **Quando** a pessoa clica em Entrar
- **Então** ela cai em `/entrar?erro=falha` e nada quebra

## Cenário: Visitante sem sessão que tenta escrever é convidado a entrar e volta para a mesma página

Tags: `@unit` (`apps/web/lib/safe-next.test.ts`; vira `@e2e` nas Fases 4 e 7)

- **Dado** que a pessoa não entrou e está em `/sobre?x=1#y`
- **Quando** tenta uma ação de escrita
- **Então** `conviteParaEntrar(false, '/sobre?x=1#y')` leva a `/entrar?next=%2Fsobre%3Fx%3D1%23y`, e com sessão devolve `null` (a ação segue)
- **E** um caminho de fora do site (`//evil.com`, `https://evil.com`) ou de `/entrar`, `/auth` vira `next=%2F`
- E2E com uma ação de escrita real nas Fases 4 (posts) e 7 (comentários e reações), per D-31 (AUTH-04, critério 3 do ROADMAP)

## Cenário: API acordando mostra a tela de espera e segue para o destino

Tags: `@e2e` (03-12, `apps/web/e2e/conferindo.spec.ts`)

- **Dado** que a pessoa está no servidor do clã com o cargo de membro, que a conferência no Discord demora 9 s (mais que os 8 s do callback) e que ela lê `/regras`
- **Quando** ela entra com o Discord
- **Então** passa por `/entrar/conferindo`, com o título "Entrando…" e o status "Conferindo os seus cargos no Discord. Se o servidor estiver acordando, pode levar até um minuto." (D-02)
- **E** termina em `/regras` (D-23), com o perfil dela como membro do clã e o aviso de boas-vindas

## Cenário: Passou de um minuto: segue logado como estava e avisa que o Discord não respondeu

Tags: `@unit` (`components/conta/conferindo.test.tsx`) `@e2e` (03-12)

- **Dado** que a conferência não termina dentro de 60 s
- **Quando** o prazo da tela de espera acaba
- **Então** a pessoa segue para o destino logada como estava (usuário novo = comum) e vê o alerta de Discord fora (D-04)
- **E** nunca é tratada como membro só por ter passado do prazo
- **E** uma recusa (401, 403, 409) ou o limite (429) encerra a sessão e leva a `/entrar?erro=…`, como no callback

## Cenário: Tela de espera sem sessão volta para Entrar

Tags: `@e2e` (03-12)

- **Quando** `POST /api/sessao/conferir` chega sem cookie de sessão
- **Então** a resposta indica `/entrar?erro=sessao` (D-23)
- **E** um `Origin` de outro site recebe 403 (T-03-41)

## Cenário: Páginas de conta e do painel ficam fora dos buscadores

Tags: `@unit` (`lib/security-headers.test.ts`) `@e2e` (03-12)

- **Quando** `/entrar`, `/entrar/conferindo` ou `/admin/papeis` é pedido
- **Então** a resposta tem `X-Robots-Tag: noindex, nofollow` (D-13)
- **E** uma página pública como `/sobre` não tem o cabeçalho (AUTH-04)

## Cenário: A sessão é renovada antes das páginas que a leem

Tags: `@unit` (`proxy.test.ts`)

- **Dado** que a requisição traz cookies de sessão `sb-`
- **Quando** ela vai a `/entrar` ou `/admin/*`
- **Então** o `proxy.ts` renova a sessão e grava os cookies na requisição e na resposta antes da página (D-25)
- **E** sem cookie de sessão, ou fora do matcher, nada é criado nem custa tempo (AUTH-04)
