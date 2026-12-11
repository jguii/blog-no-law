# Funcionalidade: Gate de membro e criação do perfil no login

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@integration` roda em `apps/api/test/sessao.int-spec.ts` (Postgres real, com Supabase e Discord falsos);
`@e2e` roda nos specs do web (Playwright) dos planos 03-09, 03-19 e 03-11.

Quem é membro do clã é decidido pelo cargo no Discord (D-01), conferido a cada login (D-02, D-03).
A API nunca confia em nada que o próprio usuário possa escrever (SEC-01).

Como membro do clã
Quero ser reconhecido pelo cargo do Discord ao entrar
Para poder publicar sem pedir a ninguém

## Cenário: Membro do clã entra e é reconhecido

Tags: `@integration` `@e2e`

- **Dado** que a identidade do Discord da pessoa está no servidor com um dos cargos de membro
- **Quando** ela entra pela primeira vez
- **Então** o perfil é criado com o `@` do Discord, o nome e o avatar
- **E** a resposta diz que ela é membro, pode publicar e tem página pública
- **E** o histórico de papéis ganha uma linha de membro, feita pela sincronização do Discord

## Cenário: Quem está no servidor sem o cargo do clã entra como usuário comum

Tags: `@integration` `@e2e`

- **Dado** que a pessoa está no servidor, mas sem nenhum dos cargos de membro (D-01)
- **Quando** ela entra
- **Então** o perfil é criado, mas ela não é membro e não pode publicar
- **E** nenhuma linha de histórico é criada (usuário comum novo não muda de estado)

## Cenário: Quem perdeu o cargo deixa de ser membro no próximo login

Tags: `@integration`

- **Dado** que a pessoa era membro e o Discord agora mostra que ela perdeu o cargo (D-03)
- **Quando** ela entra de novo
- **Então** deixa de ser membro e a resposta diz `membro: false`
- **E** o histórico ganha a linha de saída do clã

## Cenário: Discord fora mantém o último estado

Tags: `@integration` `@e2e`

- **Dado** que a pessoa era membro e o Discord falha (erro, limite, acesso negado ou token inválido)
- **Quando** ela entra
- **Então** continua membro e a resposta diz `conferencia: "falhou"` (D-04)
- **E** nenhuma linha de histórico é criada e a falha vai para o log sem token

## Cenário: Usuário novo com o Discord fora entra como comum

Tags: `@integration` `@e2e`

- **Dado** que o Discord está fora ou lento além do prazo e a pessoa nunca foi conferida
- **Quando** ela entra
- **Então** o perfil é criado como usuário comum e a resposta diz `conferencia: "nunca"` (AUTH-03)

## Cenário: Primeiro admin pela variável só enquanto não há admin

Tags: `@integration`

- **Dado** que o ID da pessoa está na lista de bootstrap e o banco não tem nenhum admin (D-09)
- **Quando** ela entra
- **Então** vira admin e o histórico registra a promoção feita pelo bootstrap
- **E** se já existe um admin, o mesmo ID entra como usuário comum
- **E** dois IDs de bootstrap entrando ao mesmo tempo resultam em um só admin

## Cenário: Conta sem identidade do Discord é recusada

Tags: `@integration`

- **Dado** que a sessão do Supabase não tem identidade do Discord (e-mail ou anônima)
- **Quando** ela chama `POST /me/sessao`
- **Então** a API responde 403 com `sem_identidade_discord`
- **E** nenhum perfil é criado

## Cenário: Identidade adulterada nos metadados do usuário não muda o ID

Tags: `@integration`

- **Dado** que a pessoa editou os metadados da própria conta com o ID de outra pessoa (SEC-01)
- **Quando** ela entra
- **Então** o perfil fica ligado ao ID da identidade verificada pelo Supabase, nunca ao dos metadados

## Cenário: Duas abas entrando ao mesmo tempo criam um só perfil

Tags: `@integration`

- **Dado** um usuário novo que abre duas abas e entra nas duas ao mesmo tempo
- **Quando** as duas chamam `POST /me/sessao`
- **Então** existe um só perfil e só uma das respostas diz `primeiroLogin: true`

## Cenário: Troca de `@` guarda o antigo e resolve conflito

Tags: `@integration`

- **Dado** que a pessoa trocou o nome de usuário no Discord (D-20)
- **Quando** ela entra
- **Então** o `@` novo vale e o antigo fica guardado para redirecionar
- **E** se outro perfil já usava o `@` novo, o outro cai para `u<id>` e o `@` passa a quem chegou

## Cenário: A resposta não expõe e-mail

Tags: `@integration`

- **Dado** que o Supabase conhece o e-mail da pessoa
- **Quando** ela entra ou lê `GET /me`
- **Então** nenhuma resposta nem coluna do banco tem e-mail (D-27)
