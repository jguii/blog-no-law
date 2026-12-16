# Funcionalidade: Painel do Discord (Insígnias, Histórico e Ressincronizar)

Escrita antes dos testes (BDD). Cada cenário traz a tag do teste que o implementa: `@e2e` roda em
`apps/web/e2e/painel-discord.spec.ts` (GoTrue real e Discord falso, plano 03-15; os dois cenários de
backstop são do plano 03-25); `@unit` roda em `apps/web/lib/historico.test.ts`, `apps/web/lib/admin.test.ts`
e `apps/web/components/admin/form-insignias.test.tsx`.

Complementa `docs/bdd/papeis.feature.md` (aba Pessoas) e `docs/bdd/sincronizacao.feature.md` (a API da
rotina e do Ressincronizar). Aqui está o que o admin vê e faz nas abas Insígnias e Histórico e no botão
Ressincronizar (D-02, D-04, D-11, D-15, D-16; AUTH-03, AUTH-06).

Como admin do blog
Quero escolher as insígnias, ver o histórico de papéis e pedir uma conferência com o Discord
Para manter os perfis e as permissões em dia com o servidor

## Cenário: Ressincronizar confere todos na hora

Tags: `@e2e` `@unit`

- **Dado** um admin e um membro que já entraram, e dois cargos no servidor do Discord
- **E** o painel diz "Ainda não houve conferência geral."
- **Quando** o admin clica em "Ressincronizar"
- **Então** o botão mostra "Ressincronizando…" enquanto roda (D-02)
- **E** a resposta é "Pronto: 2 perfis e 2 cargos conferidos com o Discord."
- **E** a linha passa a dizer "Última conferência geral com o Discord:" com a data e a hora

## Cenário: Ressincronizar de novo em menos de um minuto avisa para esperar

Tags: `@e2e` `@unit`

- **Dado** uma ressincronização que acabou de rodar
- **Quando** o admin clica em "Ressincronizar" outra vez
- **Então** a tela diz "Uma ressincronização acabou de rodar. Espere um minuto para pedir outra."
- **E** nada muda no banco (a API responde 409 `sincronizacao_recente`)

## Cenário: Discord fora durante a ressincronização não muda ninguém

Tags: `@e2e` `@unit`

- **Dado** um membro do clã e um Discord que não responde para ninguém (D-04)
- **Quando** o admin clica em "Ressincronizar"
- **Então** a tela avisa, como alerta, "O Discord não respondeu. Ninguém ganhou nem perdeu permissão. Tente de novo em alguns minutos."
- **E** o membro continua sendo membro

## Cenário: Ressincronizar parcial diz quantos ficaram como estavam

Tags: `@unit`

- **Dado** uma rodada em que o Discord respondeu para uma parte dos perfis
- **Quando** a resposta chega à tela
- **Então** a frase diz "Conferidos {n} de {total} perfis. O Discord não respondeu para {k}; essas pessoas ficaram como estavam."

## Cenário: Escolher um cargo como insígnia aparece no perfil

Tags: `@e2e`

- **Dado** os cargos "Veteranos" e "Membros" lidos do Discord, ambos desmarcados
- **Quando** o admin marca "Mostrar Veteranos como insígnia" e clica em "Salvar insígnias"
- **Então** o botão mostra "Salvando…" e depois "Insígnias salvas. Os perfis já mostram a escolha nova."
- **E** um visitante que abre o perfil do membro com o cargo "Veteranos" vê a insígnia "Veteranos" (AUTH-06)

## Cenário: Cargos novos chegam ocultos

Tags: `@e2e`

- **Dado** cargos que o bot acabou de ler pela primeira vez
- **Quando** o admin abre a aba "Insígnias"
- **Então** os cargos aparecem na ordem da hierarquia do Discord, o mais alto primeiro
- **E** nenhum vem marcado (D-15)
- **E** "Membros", que dá o papel de membro, traz a marca "Dá o papel de membro"

## Cenário: Cargo gerenciado não aparece para escolher

Tags: `@e2e`

- **Dado** um cargo gerenciado por bot ou integração no servidor
- **Quando** o admin abre a aba "Insígnias"
- **Então** esse cargo não está na lista, nem o `@everyone` (D-15)

## Cenário: Marca de cor ajustada

Tags: `@e2e` `@unit`

- **Dado** um cargo amarelo, que não tem contraste suficiente no tema claro, e um cargo azul que tem nos dois temas
- **Quando** o admin abre a aba "Insígnias"
- **Então** só o amarelo traz a marca "Cor ajustada para leitura" (D-16)

## Cenário: Falha ao salvar as insígnias mantém as caixas

Tags: `@e2e` `@unit`

- **Dado** o admin com uma caixa marcada que ainda não foi salva
- **Quando** o salvamento falha
- **Então** a tela mostra, como alerta, "Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando (leva até um minuto)."
- **E** a caixa continua marcada como a pessoa deixou

## Cenário: Muitos cargos repetem o botão de salvar no topo

Tags: `@e2e` `@unit`

- **Dado** mais de 12 cargos na lista
- **Quando** o admin abre a aba "Insígnias"
- **Então** o botão "Salvar insígnias" aparece também no topo da lista (backstop E12, plano 03-25)

## Cenário: Histórico mostra quem mudou o quê

Tags: `@e2e` `@unit`

- **Dado** um admin que tornou alguém moderador, bloqueou a publicação de outra pessoa e depois ressincronizou com um membro que saiu do servidor
- **Quando** o admin abre a aba "Histórico"
- **Então** a lista mostra, do mais novo ao mais velho, "{pessoa} deixou de ser membro (Conferência com o Discord).", "{admin} bloqueou a publicação de {pessoa}.", "{admin} tornou {pessoa} moderador." e "Configuração inicial tornou {admin} admin."
- **E** cada linha traz a data e a hora em `America/Sao_Paulo` e o avatar de quem sofreu a mudança
- **E** a página não tem formulário nem botão: o histórico é só de leitura (D-11)

## Cenário: Histórico vazio

Tags: `@e2e`

- **Dado** um blog em que ninguém mudou de papel ainda
- **Quando** o admin abre a aba "Histórico"
- **Então** a tela diz "Nenhuma mudança ainda" e "Quando alguém for promovido, rebaixado ou bloqueado, aparece aqui."

## Cenário: Ver mais antigas

Tags: `@e2e` `@unit`

- **Dado** mais de 50 mudanças no histórico
- **Quando** o admin abre a aba "Histórico"
- **Então** a primeira página mostra 50 entradas e o link "Ver mais antigas"
- **E** o link leva a `?pagina=2`, que mostra as restantes e não tem mais o link

## Cenário: Navegação do painel cabe em 320px

Tags: `@e2e`

- **Dado** o painel aberto num aparelho de 320px de largura
- **Quando** o admin olha a navegação "Pessoas", "Insígnias" e "Histórico"
- **Então** as três pílulas quebram em linha, sem rolagem lateral, nas três abas e nos dois temas (backstop E14, plano 03-25)
