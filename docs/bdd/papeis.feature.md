# Funcionalidade: Painel de papéis (API e tela)

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@integration` roda em `apps/api/test/papeis.int-spec.ts` (Postgres real, com Supabase e Discord falsos);
`@e2e` roda em `apps/web/e2e/papeis.spec.ts` (planos 03-14, 03-24 e 03-15).

Só admin muda papéis e a API recusa os outros mesmo que a tela seja contornada (D-13, D-14). O papel é
lido do banco a cada requisição, nunca do token (SEC-01).

Como admin do blog
Quero dar e tirar papéis e bloquear a publicação de quem precisa
Para o clã controlar quem publica e modera

## Cenário: Admin torna alguém moderador

Tags: `@integration` `@e2e`

- **Dado** um admin e um membro do clã que já entraram
- **Quando** o admin escolhe o papel moderador para o membro
- **Então** a resposta traz a pessoa como moderador e `rebaixouASiMesmo` falso
- **E** o histórico ganha uma linha de papel, de `none` para `moderator`, feita por esse admin

## Cenário: Admin torna admin alguém sem o cargo do clã

Tags: `@integration`

- **Dado** uma pessoa que entrou sem o cargo de membro (D-07)
- **Quando** o admin escolhe o papel admin para ela
- **Então** ela passa a ser admin, sem depender do cargo do Discord
- **E** o papel `membro` nunca é aceito como papel (400, D-05)

## Cenário: Admin rebaixa a si mesmo havendo outro admin

Tags: `@integration` `@e2e`

- **Dado** dois admins
- **Quando** um deles se rebaixa
- **Então** a resposta diz `rebaixouASiMesmo: true`
- **E** na requisição seguinte esse ex-admin recebe 403 no painel

## Cenário: O último admin não pode sair

Tags: `@integration` `@e2e`

- **Dado** um único admin
- **Quando** ele tenta se rebaixar
- **Então** a API responde 409 com o código `ultimo_admin` e nada muda (D-10)

## Cenário: Dois admins se rebaixam ao mesmo tempo

Tags: `@integration`

- **Dado** dois admins
- **Quando** cada um tenta rebaixar o outro no mesmo instante
- **Então** uma requisição dá certo, a outra recebe 409 e sobra exatamente um admin

## Cenário: Admin bloqueia a publicação de um membro

Tags: `@integration` `@e2e`

- **Dado** um membro do clã sem papel
- **Quando** o admin bloqueia a publicação dele
- **Então** a publicação aparece como bloqueada e o histórico ganha uma linha de bloqueio (D-08)
- **E** o `GET /me` dele continua respondendo, com `membro` verdadeiro e `podePublicar` falso
- **E** desbloquear devolve a publicação e grava a linha inversa

## Cenário: Bloqueio de moderador não existe

Tags: `@integration`

- **Dado** um moderador ou um admin
- **Quando** o admin tenta bloquear a publicação dele
- **Então** a API responde 409 com o código `bloqueio_indisponivel` (D-08)

## Cenário: Moderador e membro não entram no painel

Tags: `@integration` `@e2e`

- **Dado** um moderador, um membro e um usuário comum
- **Quando** cada um chama qualquer rota `/admin/*`
- **Então** todos recebem 403, e quem chega sem token recebe 401 (D-13, D-14)

## Cenário: Histórico mostra cada mudança

Tags: `@integration` `@e2e`

- **Dado** mudanças de papel, de bloqueio e de pertencimento
- **Quando** o admin abre o histórico
- **Então** vê as mais recentes primeiro, 50 por página, com autor (pessoa, bootstrap ou sincronização), alvo, tipo, de e para (D-11)
- **E** repetir o estado atual não grava nada

## Cenário: Lista de pessoas com busca e filtro

Tags: `@integration` `@e2e`

- **Dado** várias pessoas que já entraram
- **Quando** o admin busca por nome ou `@` e filtra por papel ou por publicação bloqueada
- **Então** a lista vem ordenada por papel e nome, 50 por página
- **E** os curingas `%` e `_` da busca valem como texto comum (D-12)

## Cenário: Admin rebaixado perde o acesso na hora

Tags: `@integration`

- **Dado** um admin com token ainda válido
- **Quando** outro admin o rebaixa
- **Então** a requisição seguinte dele ao painel recebe 403, porque o papel é relido do banco (SEC-01)
