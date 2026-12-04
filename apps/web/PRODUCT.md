# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Membros do clã No Law** (15–50 pessoas ativas, amigos há mais de 10 anos): publicam posts com fotos, vídeos e histórias do grupo e reencontram a memória do clã. Chegam quase sempre pelo Discord do clã, no celular ou no PC.
- **Comunidade logada via Discord**: comenta e reage aos posts.
- **Visitantes sem login**: só leem; chegam por links compartilhados no Discord ou no WhatsApp.
- **Moderadores e admins** (membros com papel no blog): aprovam posts, removem comentários, registram eras e concedem conquistas.

## Product Purpose

Blog público do clã No Law, nascido no GTA San Andreas Multiplayer (SA-MP) em 2017 no servidor Cidade Vida Real (CVR). É o canto do grupo para guardar histórias, fotos e vídeos. Sucesso: membros conseguem publicar e reencontrar a história do clã, com posts organizados por ano e categoria e navegáveis por qualquer pessoa.

## Positioning

É o acervo de um grupo de amigos específico, com uma história real de saídas e retornos ao servidor desde 2017. O "ano do acontecimento" e as eras do clã organizam o conteúdo pela história do grupo, não pela data da postagem. Não é um fórum genérico nem um blog de jogo.

## Operating Context

- O clã vive no Discord: login exclusivamente via Discord; cargos do servidor aparecem como insígnias no perfil; posts aprovados são anunciados por webhook no Discord.
- Estrutura inspirada em comunidades tipo Reddit: feed em cards, categorias, perfis, reações e comentários.
- Posts de membros passam por fila de aprovação antes de ficarem públicos.

## Capabilities and Constraints

- Hoje no ar (Fase 2): capa, Sobre, Regras, Privacidade, página de status, kit de componentes (`/kit`), temas claro e escuro.
- Planejado: login com Discord, posts com texto rico, imagens (upload) e vídeos (só embed do YouTube), tags, ano do acontecimento, feed "Explorar" com filtros (categoria, membro, ano), perfis, linha do tempo de eras, conquistas manuais, notificações no site.
- Stack fixa: Next.js 16 + React 19 + Tailwind 4 + shadcn/ui no web; NestJS na API; Supabase.
- Custo mensal zero (só planos gratuitos). Nada de hospedagem de vídeo.
- CSP restrita (sem origens externas de fonte, imagem ou script além das declaradas); fontes auto-hospedadas via `next/font`.
- Textos do site em português do Brasil.
- Prioridade atual do autor: deixar o site funcional; ajustes de design maiores ficam para o fim do milestone.

## Brand Commitments

- Nome **No Law**; emblema dos dragões em yin-yang ("SINCE 2017"), em `apps/web/public/brand/emblema.png`; banner com o slogan "Uma nova face, uma nova história." (`apps/web/public/brand/banner.jpg`).
- Paleta do clã definida pelo autor: preto `#000000`, vermelho escuro `#420b0d`, vermelho principal `#ac020f`, bege `#d3aa82` (detalhes em `.planning/BRAND-BRIEF.md`).
- Direção visual aprovada pelo autor nos esboços da Fase 2 (estética de tinta sumi-e sobre pergaminho, temas "tinta" e "pergaminho"): registrada em `.claude/skills/sketch-findings-blog-no-law/` e em `.planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md`.
- A marca é do clã: não imitar a identidade oficial do GTA/Rockstar (ex.: fonte Pricedown).
- Voz: informal, de amigos ("a gente quer reunir o pessoal, fazer amizades e zoar"), com respeito acima de tudo.

## Evidence on Hand

- Textos reais do autor: Sobre, Regras (adaptadas do Discord do clã) e Privacidade, em `apps/web/lib/conteudo.ts`.
- Ativos de marca em `assets/brand/` e `apps/web/public/brand/`.
- Ainda não há posts, fotos do acervo, perfis nem depoimentos no site. Não inventar membros, histórias, números ou fotos.

## Product Principles

1. A história do clã vem primeiro: ano, eras e acervo organizam tudo.
2. Público para ler, restrito para escrever: qualquer pessoa navega; só membros publicam, com moderação.
3. Fazer do jeito certo: segurança, testes e acessibilidade não são opcionais (o projeto também é de aprendizado).
4. Custo zero e simplicidade: nada que exija plano pago ou serviço extra.

## Accessibility & Inclusion

- Contraste WCAG AA nos dois temas (vermelho `#ac020f` nunca como texto sobre preto); testes de contraste e axe no E2E.
- Respeitar `prefers-reduced-motion` (pétalas e brilho do emblema).
- Web responsiva: o celular é um uso principal.
