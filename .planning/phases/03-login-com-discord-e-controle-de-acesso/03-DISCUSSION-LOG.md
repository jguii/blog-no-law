# Phase 3: Login com Discord e controle de acesso - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 03-login-com-discord-e-controle-de-acesso
**Areas discussed:** Gate de membro, Primeiro admin e painel, Insígnias e nome exibido, Entrar/sair e não-membro

---

## Gate de membro

| Pergunta | Opções | Escolha |
|---|---|---|
| O que faz alguém virar membro | Ter um cargo específico / Estar no servidor / Aprovação do admin | Ter um cargo específico |
| Qual cargo | Eu informo depois / Mais de um cargo | Mais de um cargo (lista configurável) |
| Quando reconferir | No login + todo dia / Só no login / A cada ação de escrita | No login + todo dia |
| Saída do servidor ou perda do cargo | Perde membro, posts ficam / Perde tudo e posts somem / Admin decide caso a caso | Perde membro, posts ficam |
| Discord fora do ar | Mantém o último estado / Bloqueia todo mundo | Mantém o último estado |

---

## Primeiro admin e painel

| Pergunta | Opções | Escolha |
|---|---|---|
| Primeiro admin | ID do Discord em variável / SQL manual uma vez | ID do Discord em variável |
| Mod/admin que perde o cargo | Perde tudo / Mantém o papel do blog | Mantém o papel do blog |
| Admin pode se rebaixar | Sim, com confirmação / Não | Sim, com confirmação |
| Histórico de mudanças de papel | Sim, já nesta fase / Só a partir da Fase 4 | Sim, já nesta fase |
| Mod/admin fora do clã publica | Sim, o papel basta / Não, publicar exige o cargo | Sim, o papel basta |
| Promover alguém sem o cargo | Só a moderador/admin / Sim, a qualquer papel / Não | Só a moderador/admin |
| Quem aparece na lista | Todos que já logaram / Só quem tem papel | Todos que já logaram |
| Acesso ao painel | Link no menu da conta / Endereço direto | Link no menu da conta |
| Moderador vê o painel | Não / Só leitura | Não |
| Admin pode tirar membro de quem tem o cargo | Não, isso é no Discord / Sim, um bloqueio manual | Sim, um bloqueio manual |

**Notes:** o bloqueio manual foi registrado de forma estreita (só publicação; não bloqueia login nem leitura). O banimento completo continua em Ideias futuras.

---

## Insígnias e nome exibido

| Pergunta | Opções | Escolha |
|---|---|---|
| Quais cargos viram insígnia | O admin escolhe no painel / Todos menos os automáticos / Só os cargos do clã | O admin escolhe no painel |
| Nome exibido | Apelido no servidor / Nome global | Apelido no servidor |
| Onde aparecem | Página Minha conta / Perfil público já agora | Perfil público já agora |
| Ordem | Hierarquia do Discord / Você decide | Hierarquia do Discord |
| Quem tem perfil público | Só quem é do clã ou tem papel / Todo mundo que já logou | Só quem é do clã ou tem papel |
| URL do perfil | /membros/@usuario / /membros/ID numérico | /membros/@usuario |
| Conteúdo do perfil | Avatar, nome, papel e insígnias / Só avatar, nome e insígnias | Avatar, nome, papel e insígnias |
| Avatar | CDN do Discord / Cópia no Storage | CDN do Discord |

---

## Entrar, sair e não-membro

| Pergunta | Opções | Escolha |
|---|---|---|
| Botão Entrar | Botão no header → avatar / Só no menu ☰ | Botão no header → avatar |
| Depois do login | Volta para onde estava / Sempre para o perfil | Volta para onde estava |
| Não-membro | Aviso + convite do Discord / Aviso sem link | Aviso + convite do Discord |
| Duração da sessão | Até sair, renovando sozinha / Expira em 30 dias | Até sair, renovando sozinha |
| E-mail | Não guardar / Guardar | Não guardar |
| Sair | Só neste aparelho / Em todos | Só neste aparelho |
| Texto da Privacidade | Claude propõe, autor aprova / Autor escreve | Claude propõe, autor aprova |

---

## Claude's Discretion

- Regra do avatar (servidor > global > padrão), nomes de rotas, tabelas e variáveis, cadência da rotina diária, textos de interface e visual (via UI-SPEC).

## Deferred Ideas

- Banimento completo; diretório e posts no perfil (Fases 6 e 8); sair de todos os aparelhos; e-mail para avisos.
