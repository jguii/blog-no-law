# Funcionalidade: Perfil público do membro em /membros/@usuario

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@integration` roda em `apps/api/test/membros.int-spec.ts`; `@unit` roda no Vitest do web
(`apps/web/app/membros/[handle]/page.test.tsx`) e do shared; `@e2e` roda em
`apps/web/e2e/perfil.spec.ts`. Os cenários marcados "03-23" ganham teste naquele plano.

Como visitante do blog
Quero ver quem é membro do clã, com os cargos do Discord
Para conhecer as pessoas por trás dos posts

## Cenário: Perfil de membro com avatar, nome e insígnias

Tags: `@integration` `@e2e`

- **Dado** que o membro `zeca` tem o cargo A (visível) e o cargo B (oculto)
- **Quando** um visitante abre `/membros/@zeca`
- **Então** ele vê o nome, o `@zeca` e a insígnia A, e não vê a B (D-18, AUTH-06)

## Cenário: Insígnias na ordem do Discord e só as escolhidas

Tags: `@integration`

- **Dado** que o membro tem três cargos visíveis nas posições 2, 9 e 5, um cargo gerenciado marcado por engano e um cargo visível que ele não tem
- **Quando** a API devolve o perfil
- **Então** as insígnias vêm na ordem 9, 5, 2 e só com os cargos da pessoa que não são gerenciados (D-15, D-16)

## Cenário: Perfil sem insígnias não mostra a seção

Tags: `@unit` (03-23)

- **Dado** que o membro não tem cargo visível
- **Quando** a página abre
- **Então** a seção de insígnias não aparece

## Cenário: Admin e moderador têm selo

Tags: `@integration` `@unit` (selo visual: 03-23)

- **Dado** que a pessoa é moderadora e não tem cargo no Discord
- **Quando** a API devolve o perfil
- **Então** o perfil existe e traz `papel: 'moderator'` (D-18)

## Cenário: Usuário comum não tem perfil

Tags: `@integration` `@e2e`

- **Dado** que a pessoa entrou mas não é membro do clã nem tem papel
- **Quando** alguém abre o `@` dela
- **Então** vê a 404 do clã, igual à de um `@` que não existe (D-19)

## Cenário: Ex-membro sem papel some até voltar

Tags: `@integration`

- **Dado** que a pessoa deixou o clã e não tem papel
- **Quando** alguém abre o `@` dela
- **Então** a resposta é a mesma 404 de um `@` inexistente, até ela voltar (D-19)

## Cenário: Endereço antigo redireciona para o novo

Tags: `@integration` `@unit` `@e2e`

- **Dado** que a pessoa trocou de `@` no Discord e entrou de novo
- **Quando** alguém abre o `@` antigo
- **Então** é redirecionada em caráter permanente para `/membros/@atual` (D-20)

## Cenário: @ inexistente mostra a 404 do clã

Tags: `@integration` `@unit` `@e2e`

- **Dado** que o `@` não existe, não segue o padrão ou não tem o prefixo `@` na URL
- **Quando** alguém o abre
- **Então** vê "Página não encontrada", com o mesmo status e corpo de um perfil oculto

## Cenário: A pessoa vê a nota no próprio perfil

Tags: `@e2e` (03-23)

- **Dado** que a pessoa abre o próprio perfil
- **Então** vê a nota que só o dono enxerga

## Cenário: Avatar quebrado vira iniciais

Tags: `@unit` (03-23, D-21)

- **Dado** que a imagem do avatar não carrega
- **Então** o perfil mostra as iniciais do nome

## Cenário: Cor do cargo legível nos dois temas

Tags: `@unit` `@e2e` (03-23, D-16)

- **Dado** um cargo com cor de baixo contraste
- **Então** a insígnia ajusta a cor para ficar legível no tema claro e no escuro
