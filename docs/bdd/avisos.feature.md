# Funcionalidade: Saber se fui reconhecido como membro e levar a conta no celular

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa:
`@unit` roda no Vitest do web (`apps/web/lib` e `components`); `@e2e` roda em
`apps/web/e2e/avisos.spec.ts` (Playwright, com GoTrue real e Discord falso do 03-03, nos projetos
`chromium` e `mobile`).

Como pessoa que acabou de entrar
Quero saber se fui reconhecida como membro e o que fazer se não fui
Para não ficar em dúvida sobre o que posso fazer no blog

## Cenário: Primeiro login de membro mostra boas-vindas uma vez

Tags: `@e2e`, `@unit`

- **Dado** que uma pessoa com o cargo do clã entra pela primeira vez (D-23)
- **Quando** ela volta para a capa
- **Então** vê "Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!" sob o header
- **E** ao recarregar a página o aviso não aparece de novo

## Cenário: Primeiro login de admin mostra o papel e a dica do painel

Tags: `@e2e`, `@unit`

- **Dado** que o admin do bootstrap entra pela primeira vez
- **Quando** ele volta para a capa
- **Então** vê "Pronto, você entrou como admin do blog. O painel de Papéis fica no menu da sua conta."
- **E** o moderador vê "Pronto, você entrou como moderador do blog." sem a dica

## Cenário: Quem entra sem o cargo vê o convite em todo login

Tags: `@e2e`, `@unit`

- **Dado** que uma pessoa sem o cargo do clã entra (D-24)
- **Quando** ela volta para a capa
- **Então** vê "Você entrou, mas ainda não é reconhecido como membro do clã" e o link "Abrir o servidor do clã no Discord"
- **E** ao sair e entrar de novo o aviso volta, porque ela continua sem o cargo
- **E** o rodapé continua sem link para o Discord

## Cenário: Sem convite configurado, o aviso manda pedir o cargo a um admin

Tags: `@unit`

- **Dado** que o convite não está configurado, ou não é de `discord.gg` nem de `discord.com/invite`
- **Quando** o aviso de não-membro é montado
- **Então** o texto termina em "peça o cargo a um admin no Discord." e não há link

## Cenário: Discord fora no primeiro login mostra o alerta

Tags: `@e2e`, `@unit`

- **Dado** que o Discord não responde e a pessoa nunca foi conferida (D-04)
- **Quando** ela volta para a capa
- **Então** vê o aviso com `role="alert"` dizendo que os cargos não foram conferidos

## Cenário: Quem já foi conferido não vê aviso quando o Discord falha

Tags: `@e2e`

- **Dado** que um membro já foi conferido antes e saiu
- **Quando** ele entra de novo e o Discord não responde
- **Então** nenhum aviso de conferência aparece e o último estado continua (D-04)

## Cenário: Sair mostra a despedida

Tags: `@e2e`, `@unit`

- **Dado** que a pessoa está logada
- **Quando** ela sai deste aparelho (AUTH-02)
- **Então** a capa mostra "Você saiu deste aparelho. Até a próxima!"

## Cenário: Fechar o aviso pelo ✕

Tags: `@e2e`

- **Dado** que um aviso está na tela
- **Quando** a pessoa aperta "Fechar aviso"
- **Então** o aviso some
- **E** não volta ao recarregar

## Cenário: Aviso vindo do cookie só escolhe um tipo conhecido

Tags: `@unit`

- **Dado** que o cookie `nl_aviso` tem um valor fora da lista de tipos
- **Quando** a sessão é lida
- **Então** nenhum aviso é devolvido e nada do cookie vira texto (T-03-39)

## Cenário: No celular, a conta mora no ☰

Tags: `@e2e`, `@unit`

- **Dado** que a tela tem menos de 768px
- **Quando** a pessoa abre o ☰
- **Então** depois da navegação há a seção "Sua conta": "Entrar com Discord" de largura total para quem não entrou, ou o nome, o papel, "Meu perfil" e "Sair" para quem entrou (D-22)

## Cenário: O header cabe em 320, 375 e 412px

Tags: `@e2e`

- **Dado** uma tela de 320, 375 ou 412px de largura, no tema escuro ou claro
- **Quando** a capa carrega, com a pessoa logada ou não, com o ☰ fechado ou aberto
- **Então** a página não tem rolagem lateral (backstop E1)
- **E** um nome de 100 caracteres quebra dentro do painel
