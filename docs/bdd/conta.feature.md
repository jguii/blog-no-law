# Funcionalidade: Ver a minha conta no topo e sair quando quiser

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@unit` roda no Vitest do web (`apps/web/lib` e `components`); `@e2e` roda em
`apps/web/e2e/conta.spec.ts` (Playwright, com GoTrue real e Discord falso do 03-03, a partir de 768px).
Os cenários marcados "03-22" ganham teste naquele plano.

Como pessoa que entrou no blog
Quero ver a minha conta no topo e sair quando quiser
Para saber que estou logado e o que posso fazer

## Cenário: Visitante vê Entrar com Discord

Tags: `@e2e`, `@unit`

- **Dado** que a pessoa não entrou e abre a capa no desktop
- **Quando** o header termina de carregar
- **Então** ele mostra o botão "Entrar com Discord" (D-22)
- **E** continua sem "Explorar", "Perfil" nem "em breve" e com as 3 pílulas da navegação
- **E** todas as páginas públicas seguem legíveis sem entrar (AUTH-04)

## Cenário: Membro vê o avatar e o menu com Meu perfil e Sair

Tags: `@e2e`

- **Dado** que o membro do clã entrou com o Discord
- **Quando** ele abre o "Menu da conta" no header
- **Então** vê "Membro do clã", "Meu perfil" (link para `/membros/@usuario`) e "Sair" (D-19)
- **E** não vê "Papéis"

## Cenário: Admin vê Papéis no menu

Tags: `@e2e`

- **Dado** que o admin do bootstrap entrou com o Discord
- **Quando** ele abre o "Menu da conta"
- **Então** vê "Admin" e o link "Papéis" para `/admin/papeis` (D-13)

## Cenário: Usuário comum vê só Sair

Tags: `@e2e`

- **Dado** que uma pessoa sem o cargo do clã entrou com o Discord
- **Quando** ela abre o "Menu da conta"
- **Então** vê "Ainda não reconhecido como membro" e só o item "Sair" (D-19)

## Cenário: Sessão continua depois de fechar e reabrir o navegador

Tags: `@e2e`

- **Dado** que o membro entrou com o Discord
- **Quando** ele fecha o navegador e abre o site de novo (fechar e reabrir o navegador descarta só os cookies sem validade)
- **Então** o header continua mostrando a conta dele sem pedir para entrar (D-25, critério 1 do ROADMAP, AUTH-01)
- **E** o cookie da sessão vence em 400 dias, não ao fechar o navegador

## Cenário: Sair encerra a sessão só neste aparelho

Tags: `@e2e`, `@unit`

- **Dado** que o membro entrou e abriu o menu da conta
- **Quando** ele clica em "Sair"
- **Então** o botão mostra "Saindo…" e ele termina em `/` com "Entrar com Discord" no header
- **E** os cookies `sb-*` e `nl_conta` foram apagados, mesmo que o Supabase falhe (D-26, AUTH-02)
- **E** voltar e recarregar continua deslogado

## Cenário: Sair não funciona por link de outro site

Tags: `@e2e`

- **Dado** que o membro está logado
- **Quando** uma requisição `POST /api/sair` chega sem `Origin` do próprio site, ou um `GET /api/sair`
- **Então** o POST é recusado (403) e o GET não sai (405), e a sessão continua

## Cenário: API dormindo mostra a pessoa logada só com Sair

Tags: `@e2e`, `@unit`

- **Dado** que o membro entrou e a API não responde em 3 s
- **Quando** o header abre o menu da conta
- **Então** mostra o nome e o avatar do cookie `nl_conta` e só o item "Sair" (D-30)
- **E** nunca mostra linha de papel, "Meu perfil" nem "Papéis"

## Cenário: Cookie inválido mostra Entrar

Tags: `@e2e`

- **Dado** que o cookie `sb-…-auth-token` está adulterado
- **Quando** o header consulta a sessão
- **Então** mostra "Entrar com Discord" (D-30)

## Cenário: Avatar quebrado vira iniciais

Tags: `@unit` (03-22)

- **Dado** que a imagem do avatar não carrega
- **Então** o círculo mostra as iniciais do nome (D-21)

## Cenário: Menu abre e fecha pelo teclado

Tags: `@e2e` (03-22)

- **Dado** que o foco está no gatilho do menu da conta
- **Quando** a pessoa aperta Enter e depois Esc
- **Então** o menu abre e fecha, e o foco volta ao gatilho
