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

---

# Tela do painel de papéis (`/admin/papeis`)

Cenários de tela, todos `@e2e` em `apps/web/e2e/papeis.spec.ts` (plano 03-14), salvo onde a linha diz que o
teste é do 03-24. GoTrue real e Discord falso (03-03). A tela é só uma casca: quem autoriza é a API.

## Cenário: Admin vê todos que já entraram

Tags: `@e2e`

- **Dado** um admin e um membro do clã que já entraram
- **Quando** o admin abre `/admin/papeis`
- **Então** vê o título "Papéis", a navegação "Seções do painel" com "Pessoas" ativa e uma linha por pessoa (D-12)
- **E** cada linha mostra papel, cargo do clã, publicação e a última conferência (D-12)

## Cenário: Admin torna um membro moderador com confirmação

Tags: `@e2e`

- **Dado** o admin com o painel aberto e um membro na lista
- **Quando** ele abre "Gerenciar {nome}", escolhe "Moderador" e clica em "Mudar papel"
- **Então** o diálogo pede a confirmação "Tornar {nome} moderador?" com o foco em "Voltar"
- **E** ao confirmar o diálogo fecha, a linha mostra o selo "Moderador" e a mensagem "{nome} agora é moderador." aparece
- **E** o histórico ganha a linha de papel, de `none` para `moderator` (AUTH-05)

## Cenário: Membro nunca é opção no diálogo

Tags: `@e2e`

- **Dado** o diálogo "Gerenciar {nome}" aberto
- **Então** o fieldset "Papel no blog" tem só "Sem papel extra", "Moderador" e "Admin"
- **E** "Membro" não existe como opção, porque vem sempre do cargo do Discord (D-07)

## Cenário: Quem não é admin recebe a página não encontrada

Tags: `@e2e`

- **Dado** um visitante, um membro e um moderador
- **Quando** cada um abre `/admin/papeis`
- **Então** todos recebem 404 com "Página não encontrada", a mesma de um endereço que não existe
- **E** o HTML não traz o título "Papéis" nem a navegação do painel (D-13, D-14)

## Cenário: Busca e filtro na URL

Tags: `@e2e` (teste do 03-24)

- **Dado** várias pessoas na lista
- **Quando** o admin busca por nome ou `@` e escolhe um papel
- **Então** a busca e o filtro ficam na URL e a lista mostra só quem combina (D-12)

## Cenário: Bloquear a publicação de um membro

Tags: `@e2e`

- **Dado** um membro do clã com a publicação liberada
- **Quando** o admin abre "Gerenciar", clica em "Bloquear publicação" e confirma com "Sim, bloquear"
- **Então** a linha mostra "Bloqueada" e a mensagem "A publicação de {nome} foi bloqueada."
- **E** desbloquear devolve "Liberada" (D-08)

## Cenário: Bloqueio indisponível para moderador

Tags: `@e2e`

- **Dado** um moderador na lista
- **Quando** o admin abre "Gerenciar" dele
- **Então** o botão de bloqueio fica desabilitado, com "Para bloquear a publicação, primeiro tire o papel de moderador." (D-08)

## Cenário: Único admin não consegue se rebaixar

Tags: `@e2e`

- **Dado** um único admin
- **Quando** ele abre o próprio "Gerenciar"
- **Então** "Sem papel extra" e "Moderador" ficam desabilitados e a nota explica que ele é o único admin (D-10)

## Cenário: Admin rebaixa a si mesmo e sai do painel

Tags: `@e2e`

- **Dado** dois admins
- **Quando** um deles escolhe "Sem papel extra" no próprio "Gerenciar" e confirma "Deixar de ser admin?"
- **Então** vai para a capa com o aviso "Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel."
- **E** `/admin/papeis` passa a responder 404 para ele (D-10)

## Cenário: Corrida do último admin mostra o erro

Tags: `@e2e`

- **Dado** dois admins A e B, e A na confirmação "Deixar de ser admin?"
- **Quando** B perde o papel no banco antes de A confirmar e A confirma
- **Então** a confirmação continua aberta com "Não deu: {nome} é o único admin agora. Torne outra pessoa admin antes." e A continua admin

## Cenário: Sessão expirada leva para Entrar

Tags: `@e2e`

- **Dado** o admin na confirmação de uma mudança
- **Quando** a sessão some antes de ele confirmar e ele confirma
- **Então** vai para `/entrar?erro=sessao&next=/admin/papeis` e a mudança não acontece

## Cenário: API fora mostra o erro do painel

Tags: `@e2e`

- **Dado** um admin logado e a API fora do ar
- **Quando** ele abre `/admin/papeis`
- **Então** vê "Não deu para carregar o painel agora. A API pode estar acordando; recarregue em um minuto." com o link "Recarregar"
- **E** nunca o conteúdo do painel

## Cenário: Tabela cabe em 1024px

Tags: `@e2e` (backstop E9, teste do 03-24)

- **Dado** o painel aberto com a janela em 1024px
- **Então** as seis colunas cabem sem rolagem lateral
