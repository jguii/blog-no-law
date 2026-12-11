# Funcionalidade: Sincronização com o Discord (rotina diária e Ressincronizar)

Escrita antes dos testes (BDD). `@integration` roda em `apps/api/test/sincronizacao.int-spec.ts`
(Postgres real, com Supabase e Discord falsos); `@e2e` roda em `apps/web/e2e/papeis.spec.ts`.

Como admin do blog
Quero que o blog confira o Discord sozinho e quando eu pedir
Para quem sai do clã perder a permissão sem precisar relogar

## Cenário: Rotina diária tira o membro de quem saiu do clã

Tags: `@integration`

- **Dado** um admin e um membro do clã que já entraram
- **E** o Discord passa a dizer que o membro saiu do servidor
- **Quando** a rotina diária roda (última conferência geral há mais de 24 h, D-02)
- **Então** o membro deixa de ser membro sem precisar relogar
- **E** o histórico ganha uma linha `membership`, de `member` para `none`, feita por `discord_sync` (D-03, D-11)

## Cenário: Ressincronizar na hora

Tags: `@integration` `@e2e`

- **Dado** um admin e um membro que saiu do clã
- **Quando** o admin pede `POST /admin/ressincronizar`
- **Então** a resposta traz `status: ok`, `total`, `conferidos`, `falhas` e `cargos`
- **E** `GET /admin/sincronizacao` mostra a última conferência geral e quando os cargos foram lidos

## Cenário: Discord fora no meio da rodada não muda ninguém

Tags: `@integration`

- **Dado** dois perfis e o Discord falhando para um deles
- **Quando** a rodada roda
- **Então** o resultado é `parcial` e o perfil que falhou mantém `clan_member` e não ganha histórico (D-04)

## Cenário: Bot sem acesso interrompe a rodada

Tags: `@integration`

- **Dado** o Discord respondendo 401 ou 403 ao bot
- **Quando** a rodada roda
- **Então** o resultado é `falhou`, ninguém muda e a última conferência geral não avança

## Cenário: Duas rodadas não correm juntas

Tags: `@integration`

- **Dado** duas chamadas simultâneas a `POST /admin/ressincronizar`
- **Então** uma responde 200 e a outra 409 `sincronizacao_recente`

## Cenário: Ressincronizar de novo em menos de um minuto é recusado

Tags: `@integration`

- **Dado** uma rodada que terminou agora há pouco
- **Quando** o admin pede outra
- **Então** a resposta é 409 `sincronizacao_recente`; passados 2 minutos, 200

## Cenário: Rodada que morreu não trava para sempre

Tags: `@integration`

- **Dado** uma rodada iniciada há 20 minutos e nunca terminada
- **Quando** o admin pede uma nova rodada
- **Então** ela consegue a vez (lease de 15 min)

## Cenário: Cargos novos chegam ocultos

Tags: `@integration`

- **Dado** cargos no servidor, incluindo o `@everyone`
- **Quando** a rodada roda
- **Então** `discord_roles` guarda nome, cor, posição e se é gerenciado, sem o `@everyone`, todos com `show_badge` falso (D-15)
- **E** cargo apagado no Discord sai, e cargo renomeado atualiza sem mexer em `show_badge`

## Cenário: Admin escolhe as insígnias

Tags: `@integration` `@e2e`

- **Dado** os cargos lidos do servidor
- **Quando** o admin marca quais cargos aparecem como insígnia
- **Então** só os marcados ficam visíveis (teste no plano 03-21)

## Cenário: Insígnias seguem a hierarquia do Discord

Tags: `@integration`

- **Dado** cargos com posições diferentes
- **Então** as insígnias saem ordenadas pela posição no Discord (D-16, teste no plano 03-21)
