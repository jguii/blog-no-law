---
phase: quick-261129-gkj
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - scripts/brand/images.test.mjs
  - scripts/brand/images.mjs
  - apps/web/public/brand/emblema.png
  - docs/bdd/capa.feature.md
  - .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md
autonomous: true
requirements: [VIS-02]

estimate:
  tokens: 40000
  raw_tokens: 40000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "O emblema da capa (apps/web/public/brand/emblema.png) não tem as duas pontas vermelhas das nuvens na borda de baixo: nas zonas polares onde elas ficavam (direita: ângulos 40 a 64 graus, raio de 276 a 300; esquerda: ângulos 116 a 142 graus, raio de 280 a 300; 0 grau = direita, 90 = baixo) há 0 pixel fortemente vermelho (no HEAD bebecfe eram 1244 e 1100)"
    - "No lugar das pontas, a borda de baixo segue o anel do próprio logo (traço preto, faixa bege e aro preto fino), opaca: nada de entalhe transparente nem mancha chapada"
    - "O resto do emblema não muda: o corpo do dragão vermelho à direita (ângulos 330 a 360 e 0 a 30, raio de 254 a 284) continua com pelo menos 5000 pixels vermelhos (6591 no HEAD), e os testes antigos do círculo (cantos transparentes, centro e bordas de cima e da esquerda opacos) seguem verdes"
    - "O Open Graph (apps/web/app/opengraph-image.jpg), o alt dele e o banner (apps/web/public/brand/banner.jpg) ficam byte a byte iguais aos do commit bebecfe"
    - "Os testes novos do emblema foram vistos falhar (RED) antes da mudança no gerador (GREEN), em commits separados"
  artifacts:
    - path: scripts/brand/images.test.mjs
      provides: "Testes que contam pixels vermelhos nas zonas das pontas das nuvens, na saída do gerador e no arquivo versionado, mais o controle do dragão vermelho"
      contains: "pontas vermelhas"
    - path: scripts/brand/images.mjs
      provides: "renderEmblem com o remendo rotacional das duas zonas das nuvens antes da máscara circular"
      contains: "CLOUD_TIP_PATCHES"
    - path: apps/web/public/brand/emblema.png
      provides: "Emblema 600x600 RGBA regenerado, sem as pontas das nuvens"
  key_links:
    - from: scripts/brand/images.test.mjs
      to: scripts/brand/images.mjs
      via: "runGenerator(tmp) + sharp(...).raw() + contagem de pixels vermelhos por zona polar"
      pattern: "CLOUD_TIP_ZONES"
    - from: scripts/brand/images.test.mjs
      to: apps/web/public/brand/emblema.png
      via: "teste de arquivo versionado decodifica o PNG com sharp e exige 0 pixel vermelho nas zonas"
      pattern: "apps/web/public/brand/emblema.png"
    - from: apps/web/app/page.tsx
      to: apps/web/public/brand/emblema.png
      via: "Image src=\"/brand/emblema.png\" dentro do aro dourado de 3px (não muda neste plano)"
      pattern: "/brand/emblema.png"
---

<objective>
Fechar o gap da UAT da Fase 2 (teste 3, severidade minor, em .planning/phases/02-identidade-visual-no-law/02-UAT.md, seção Gaps): o autor não quer as duas pontinhas vermelhas das nuvens na borda de baixo do emblema recortado da capa. O corte lateral leve do aro preto fica como está (o autor não o percebe).

Por que uma técnica nova: o 02-12-SUMMARY registra que nenhum círculo único mantém o anel inteiro e exclui as nuvens, e que mover `top` para 150 trocou as pontas por um respingo no topo. O logo desenha as nuvens na frente do anel. Só que, perto da borda de baixo, o anel do logo é concêntrico ao recorte (traço preto, faixa bege e aro preto fino, no mesmo raio em qualquer ângulo). Então cada pixel das duas zonas das nuvens pode ser trocado pelo pixel do mesmo raio num ângulo vizinho limpo (de 66 a 114 graus), girado 30 graus. Esse "remendo rotacional" foi prototipado no planejamento (scratchpad, fora do repo): as zonas das pontas foram de 1244 e 1100 pixels vermelhos para 0 e 0, o controle do dragão vermelho ficou em 6591 (igual ao HEAD), e a olho o anel ficou contínuo. Sobra só uma leve dobra de traço na emenda direita, visível em 2x e imperceptível em 300px.

Purpose: a capa mostra só o emblema dentro do aro dourado, como o autor pediu na UAT. Vai no PR final da fase 2, na branch atual `gsd/phase-02-identidade-visual-no-law`.

Output: dois testes novos em scripts/brand/images.test.mjs (RED, depois GREEN), renderEmblem com o remendo em scripts/brand/images.mjs, apps/web/public/brand/emblema.png regenerado, e o cenário BDD da capa e o UI-SPEC registrando o recorte sem as pontas.

Fora do escopo, de propósito:
- Open Graph, o alt dele e banner: não mudam (o gerador é determinístico, e no planejamento as 4 saídas rodadas no HEAD bateram byte a byte com as versionadas).
- apps/web/app/page.tsx: o aro dourado de 3px e o tamanho do emblema ficam iguais.
- 02-UAT.md e 02-12-SUMMARY.md: o fluxo do quick e a reverificação da UAT cuidam deles, não este plano.
</objective>

<execution_context>
@/home/jgui/Blog No Law/.claude/gsd-core/workflows/execute-plan.md
@/home/jgui/Blog No Law/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.claude/CLAUDE.md
@scripts/brand/images.mjs
@scripts/brand/images.test.mjs

Baseline medida no planejamento (HEAD bebecfe, Node v26.13.1):
- `node --test scripts/brand/images.test.mjs`: 6 testes verdes, cerca de 0,8 s. `pnpm run test:scripts`: 96 testes verdes, cerca de 8,5 s.
- `node scripts/brand/images.mjs --out <dir temporário>` reproduz byte a byte os 4 arquivos versionados (OG 127456 bytes, emblema 649972 bytes, banner 135072 bytes). Por isso a conferência "OG e banner iguais" por git diff contra bebecfe é válida.
- Contagem de pixels fortemente vermelhos (alfa >= 128, R > 110, R > 2G, R > 2B), em coordenadas polares a partir do centro (300, 300), com o pixel no seu centro (x + 0,5 e y + 0,5), ângulo em graus em [0, 360) com 0 = direita e 90 = baixo (o y cresce para baixo), limites de ângulo inclusivos e raio no intervalo meio-aberto [mínimo, máximo):
  - zona direita (40 a 64 graus, raio 276 a 300): 1244 no HEAD, 0 no protótipo;
  - zona esquerda (116 a 142 graus, raio 280 a 300): 1100 no HEAD, 0 no protótipo;
  - controle do dragão vermelho (330 a 360 graus mais 0 a 30 graus, raio 254 a 284): 6591 no HEAD e no protótipo.
- Onde ficam as pontas (vermelho que encosta na borda, medido grau a grau): direita de 48 a 62 graus a partir do raio 277, mais um domo pequeno de contorno creme perto de 40 a 48 graus no raio 293 ou mais; esquerda de 118 a 131 graus a partir do raio 281, mais um segundo lobo de 134 a 140 graus no raio 296 ou mais. Entre 65 e 115 graus, a partir do raio 272, o anel é limpo: traço preto até cerca de 282, faixa bege de 284 a 292 e aro preto a partir de 294.
- Os métodos do sharp que preservam metadados aparecem 0 vez em scripts/brand/images.mjs (guarda T-02-09 do 02-12, que deve continuar em 0).
- A frase "sem as pontas vermelhas das nuvens" aparece 0 vez em docs/bdd/capa.feature.md e em .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md. A frase "pontas vermelhas" aparece 0 vez em scripts/brand/images.test.mjs.
- O `.prettierignore` ignora `.planning` e `assets`, e o `docs/` passa pelo Prettier.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Emblema sem as pontas das nuvens, de ponta a ponta (teste RED, remendo no gerador GREEN, PNG regenerado)</name>
  <files>scripts/brand/images.test.mjs, scripts/brand/images.mjs, apps/web/public/brand/emblema.png</files>
  <read_first>
    - scripts/brand/images.mjs (linhas 31-33: EMBLEM e o comentário dele; linhas 86-99: renderEmblem com a máscara SVG e o `dest-in`; linhas 8-12: o cabeçalho que descreve cada saída)
    - scripts/brand/images.test.mjs (linhas 20-23: loadSharp; 56-78: readOutput, withTempDir, runGenerator; 138-160: o teste do círculo, que lê os pixels com raw e resolveWithObject e deve continuar passando sem mudança)
    - .planning/phases/02-identidade-visual-no-law/02-12-SUMMARY.md (linhas 189 e 193: as tentativas que não funcionaram)
  </read_first>
  <behavior>
    - Teste novo A (gerador): roda o gerador num diretório temporário e, no public/brand/emblema.png escrito, conta 0 pixel fortemente vermelho em cada zona de CLOUD_TIP_ZONES; o controle do dragão vermelho soma pelo menos 5000; os pixels (478, 528) e (121, 528) (raio de cerca de 290, no meio de cada zona) têm alfa 255.
    - Teste novo B (arquivo versionado): decodifica apps/web/public/brand/emblema.png com o sharp e conta 0 pixel fortemente vermelho em cada zona de CLOUD_TIP_ZONES.
    - RED: com só os testes escritos, A falha (1244 na zona direita) e B falha (1244 na zona direita); os 6 testes antigos seguem verdes.
    - GREEN: depois do remendo no gerador e da regeneração, os 8 testes do arquivo passam, inclusive o do círculo (cantos transparentes, centro e bordas de cima e da esquerda opacos).
  </behavior>
  <action>
Fluxo TDD obrigatório do projeto (CLAUDE.md: RED, depois GREEN), em dois commits. Implementa o gap da UAT da Fase 2 (teste 3) sobre a decisão D-01 da fase 2 (o emblema é um recorte do logo aprovado pelo autor).

RED, em scripts/brand/images.test.mjs:
1. Adicione, perto das outras constantes do topo, CLOUD_TIP_ZONES: um array de dois objetos { lado, from, to, minRadius }, com { lado: 'direita', from: 40, to: 64, minRadius: 276 } e { lado: 'esquerda', from: 116, to: 142, minRadius: 280 }. Adicione também DRAGON_BODY_ZONES com { from: 330, to: 360, minRadius: 254, maxRadius: 284 } e { from: 0, to: 30, minRadius: 254, maxRadius: 284 }. Escreva um comentário em português que explique a convenção (centro do emblema em 300,300; ângulo em graus de 0 a 360 com 0 = direita e 90 = baixo, porque o y cresce para baixo; raio até 300), a origem dos números (medidos no emblema do commit bebecfe, que tinha 1244 e 1100 pixels vermelhos nessas zonas por causa das nuvens que o logo desenha na frente do anel) e o papel do controle (o dragão vermelho da direita precisa continuar vermelho, para nenhum "conserto" apagar o vermelho do emblema inteiro).
2. Adicione a função isStronglyRed(r, g, b, a), que devolve a >= 128 && r > 110 && r > 2 * g && r > 2 * b, e a função countRedInZone({ data, info }, { from, to, minRadius, maxRadius = 300 }). Ela percorre todos os pixels; para cada um calcula dx = x + 0.5 - info.width / 2 e dy = y + 0.5 - info.height / 2, o raio Math.hypot(dx, dy) e o ângulo Math.atan2(dy, dx) em graus, normalizado para [0, 360) somando 360 quando der negativo. Conta o pixel quando minRadius <= raio < maxRadius, from <= ângulo <= to e isStronglyRed com os 4 canais do pixel (índice (y * info.width + x) * info.channels). Mais uma auxiliar, readRaw(buffer), que devolve await sharp(buffer).raw().toBuffer({ resolveWithObject: true }) usando loadSharp().
3. Teste A, com o nome 'gerador: o emblema não tem as pontas vermelhas das nuvens na borda de baixo e mantém o dragão vermelho'. Usa withTempDir e runGenerator como os testes vizinhos e confere status 0. Lê public/brand/emblema.png com readOutput e passa por readRaw. Para cada zona de CLOUD_TIP_ZONES, faz assert.equal(contagem, 0, mensagem com o lado e a contagem). Soma countRedInZone nas duas DRAGON_BODY_ZONES e faz assert.ok(soma >= 5000, mensagem com a soma). Confere alfa 255 em (478, 528) e em (121, 528), com a mensagem "a borda de baixo continua opaca, sem entalhe".
4. Teste B, com o nome 'arquivos versionados: o emblema da capa não tem as pontas vermelhas das nuvens'. Lê apps/web/public/brand/emblema.png com readFile, passa por readRaw e faz o mesmo assert.equal(contagem, 0) por zona. Atualize o comentário do topo do arquivo: este teste é o único que decodifica um arquivo versionado com o sharp, porque o que se confere são os pixels, e o cabeçalho não basta.
5. Rode node --test scripts/brand/images.test.mjs e confirme que falham só A e B (contagens perto de 1244 e 1100) e que os 6 antigos passam. Commit: test(quick-261129-gkj): emblema exige a borda de baixo sem as pontas das nuvens.

GREEN, em scripts/brand/images.mjs (não toque em renderOpenGraph, renderBanner, OG, BANNER_JPEG nem no laço de escrita):
6. Adicione, logo depois de EMBLEM, a constante CLOUD_TIP_PATCHES, um array de { from, to, shift, innerRadius } com os valores validados no protótipo: { from: 36, to: 66, shift: 30, innerRadius: 272 } (nuvem da direita, copia de 66 a 96 graus) e { from: 114, to: 144, shift: -30, innerRadius: 276 } (nuvem da esquerda, copia de 84 a 114 graus). Adicione também PATCH_FEATHER_DEGREES = 3. Comentário em português: o logo desenha as duas nuvens vermelhas na frente do anel; perto da borda de baixo o anel é concêntrico (traço preto, faixa bege, aro preto); por isso, em cada setor e a partir de innerRadius, o pixel é trocado pelo pixel do mesmo raio girado de shift graus, onde o anel está limpo, e as pontas do setor se misturam em PATCH_FEATHER_DEGREES graus para não deixar emenda (gap da UAT da fase 2, teste 3). Ajuste também o comentário de EMBLEM e a linha do cabeçalho do arquivo sobre public/brand/emblema.png, dizendo que o recorte sai sem as pontas das nuvens.
7. Adicione a função pura patchCloudTips(data, size). Ela copia o buffer de entrada uma vez (Buffer.from(data)) e só lê dessa cópia intacta, para um setor nunca ler pixel já remendado. Para cada pixel (x, y), usa o mesmo centro de pixel do teste: dx = x + 0.5 - size / 2, dy = y + 0.5 - size / 2, o raio pelo Math.hypot e o ângulo em graus normalizado para [0, 360). Para cada setor de CLOUD_TIP_PATCHES com raio >= innerRadius e from <= ângulo <= to, calcula o peso w = Math.min(1, (ângulo - from) / PATCH_FEATHER_DEGREES, (to - ângulo) / PATCH_FEATHER_DEGREES). O ponto de origem é o mesmo raio no ângulo + shift, convertido de volta para coordenadas de pixel (centro size / 2, menos 0.5). Amostra esse ponto por interpolação bilinear nos 4 vizinhos, com os índices presos a [0, size - 1], nos 4 canais. Escreve em data o valor Math.round(original * (1 - w) + amostra * w) por canal. A função muda data no lugar e o devolve.
8. Reescreva renderEmblem: extract com left, top, width e height de EMBLEM, depois ensureAlpha, raw e toBuffer({ resolveWithObject: true }). Se info.channels não for 4, lance um Error com mensagem clara. Aplique patchCloudTips(data, size) e crie o PNG a partir do buffer cru com sharp(data, { raw: { width: size, height: size, channels: 4 } }), compondo a mesma máscara SVG circular (blend 'dest-in') e o mesmo png({ compressionLevel: 9 }). Não use nenhum método do sharp que preserve ou reinjete metadados (T-02-09): o caminho cru já descarta tudo, e o teste do EXIF do emblema continua valendo.
9. Rode node --test scripts/brand/images.test.mjs: A passa e B ainda falha, porque o PNG versionado é o antigo. Regere os ativos à mão a partir da raiz com node scripts/brand/images.mjs (saída padrão apps/web). Confirme BRAND_IMAGES_OK e que git status só mostra apps/web/public/brand/emblema.png modificado entre as saídas. Se o OG, o alt ou o banner aparecerem modificados (não deveria, o gerador é determinístico e o caminho deles não mudou), restaure-os com git checkout bebecfe -- e o caminho de cada um, e registre o fato no SUMMARY. Rode de novo o arquivo de teste: os 8 passam.
10. Rode pnpm exec prettier --write scripts/brand/images.mjs scripts/brand/images.test.mjs. Commit com os dois scripts e o PNG: feat(quick-261129-gkj): emblema da capa sem as pontas vermelhas das nuvens.
  </action>
  <verify>
    <automated>node --test scripts/brand/images.test.mjs && grep -q "pontas vermelhas" scripts/brand/images.test.mjs && grep -q "CLOUD_TIP_ZONES" scripts/brand/images.test.mjs && grep -q "CLOUD_TIP_PATCHES" scripts/brand/images.mjs && ! git diff --quiet bebecfe -- apps/web/public/brand/emblema.png && git diff --quiet bebecfe -- apps/web/app/opengraph-image.jpg apps/web/app/opengraph-image.alt.txt apps/web/public/brand/banner.jpg && test -z "$(git status --porcelain -- apps/web/public/brand apps/web/app/opengraph-image.jpg apps/web/app/opengraph-image.alt.txt scripts/brand)" && ! grep -nE 'withMetadata|keepExif|keepMetadata' scripts/brand/images.mjs && pnpm exec prettier --check scripts/brand/images.mjs scripts/brand/images.test.mjs && echo TASK1_OK</automated>
  </verify>
  <done>
    Os 8 testes de scripts/brand/images.test.mjs passam, e os dois novos exigem 0 pixel vermelho nas zonas das pontas (na saída do gerador e no PNG versionado), mais o controle do dragão (>= 5000). apps/web/public/brand/emblema.png difere do bebecfe e está commitado. OG, alt e banner seguem byte a byte iguais ao bebecfe. O git log mostra test(quick-261129-gkj), visto falhar, antes de feat(quick-261129-gkj). Os dois scripts estão formatados pelo Prettier.
  </done>
</task>

<task type="auto">
  <name>Task 2: Conferência visual do emblema, cenário BDD e UI-SPEC atualizados, portões verdes</name>
  <files>docs/bdd/capa.feature.md, .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md</files>
  <read_first>
    - docs/bdd/capa.feature.md (linha 22: o passo "E vê o emblema do clã recortado, com aro dourado, e o banner pendurado ...")
    - .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md (linha 246: o item "Emblema: recorte PNG do emblema (`public/brand/emblema.png`, ...")
  </read_first>
  <action>
1. Conferência visual (o executor lê PNG). Crie um diretório temporário FORA do repositório com mktemp -d, e nunca escreva prévia dentro do repo. Com um node -e que carrega o sharp por createRequire a partir de apps/web/package.json (o mesmo jeito do gerador), gere três prévias de apps/web/public/brand/emblema.png nesse diretório: (a) o emblema inteiro reduzido a 300x300; (b) a região left 400, top 400, 180x180, ampliada para 360x360 com kernel nearest; (c) a região left 40, top 420, 180x180, ampliada para 360x360 com kernel nearest. Nas duas ampliações, use flatten sobre um fundo azul (#3060ff) para a transparência aparecer. Leia as três com Read e confirme: na 300x300, nenhuma ponta vermelha de nuvem na borda de baixo; nas ampliações, o traço preto, a faixa bege e o aro preto fino seguem contínuos onde ficavam as nuvens, sem mancha chapada nem entalhe transparente. O dragão vermelho, o texto NO LAW e o SINCE 2017 ficam como antes. Na emenda direita pode sobrar uma leve dobra de traço visível só na ampliação (prevista pelo protótipo). Se alguma emenda aparecer na prévia de 300x300, ajuste só PATCH_FEATHER_DEGREES (de 3 até no máximo 6) ou o innerRadius de um setor (até 4 a mais ou a menos) em scripts/brand/images.mjs. Depois regenere com node scripts/brand/images.mjs, rode node --test scripts/brand/images.test.mjs (as zonas dos testes não mudam), refaça o git diff --quiet bebecfe do OG, do alt e do banner e commite como fix(quick-261129-gkj), registrando os valores finais no SUMMARY. Apague o diretório temporário no fim.
2. Em docs/bdd/capa.feature.md, linha 22, troque o trecho "vê o emblema do clã recortado, com aro dourado, e o banner pendurado" por "vê o emblema do clã recortado, com aro dourado e sem as pontas vermelhas das nuvens na borda de baixo, e o banner pendurado". Mantenha o resto da linha (a legenda "Do acervo do clã · o banner") e o nome do cenário, que é o nome do test() da E2E em apps/web/e2e/capa.spec.ts e não pode mudar.
3. Em .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md, linha 246, use Edit com escopo de uma linha (nunca Write no arquivo inteiro). No item "Emblema: recorte PNG do emblema (`public/brand/emblema.png`, `alt=""`, decorativo, o nome está no `h1`)", acrescente logo depois do parêntese o trecho ", recortado sem as pontas vermelhas das nuvens do logo na borda de baixo (UAT da fase 2, teste 3)". O resto do item fica igual.
4. Rode os portões que o CI usa para estes arquivos: pnpm run test:scripts e pnpm run format:check. Se o Prettier reclamar do capa.feature.md, rode pnpm exec prettier --write docs/bdd/capa.feature.md. Commit: docs(quick-261129-gkj): cenário da capa e UI-SPEC registram o emblema sem as pontas das nuvens.
  </action>
  <verify>
    <automated>grep -qF "com aro dourado e sem as pontas vermelhas das nuvens na borda de baixo, e o banner pendurado" docs/bdd/capa.feature.md && grep -qF "sem as pontas vermelhas das nuvens do logo na borda de baixo (UAT da fase 2, teste 3)" .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md && grep -q "^## Cenário: Capa do clã$" docs/bdd/capa.feature.md && git diff --quiet bebecfe -- apps/web/app/opengraph-image.jpg apps/web/app/opengraph-image.alt.txt apps/web/public/brand/banner.jpg apps/web/app/page.tsx && pnpm run test:scripts && pnpm run format:check && echo TASK2_OK</automated>
    <human-check>No fim da fase (human_verify_mode end-of-phase), o autor abre a capa em / nos dois temas e confirma que o emblema, dentro do aro dourado, não tem mais as duas pontinhas vermelhas na borda de baixo. Esse é o critério do teste 3 da 02-UAT.md, reverificado pelo /gsd-verify-work 2.</human-check>
  </verify>
  <done>
    O executor viu as três prévias (fora do repo) e confirmou a borda de baixo sem as pontas e com o anel contínuo. O passo da capa no BDD e o item do emblema no UI-SPEC dizem que o recorte sai sem as pontas vermelhas das nuvens. O nome do cenário não mudou. test:scripts (98 testes) e format:check estão verdes. page.tsx, OG, alt e banner estão sem diff contra o bebecfe. O commit docs(quick-261129-gkj) foi criado.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Nenhuma nova | O gerador roda só à mão e no teste (nunca no build da Vercel nem como rota), lê arte versionada do próprio repo e escreve arquivos estáticos; não há entrada de usuário, rede nem dependência nova |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-Q261129-01 | Information disclosure | scripts/brand/images.mjs (renderEmblem pelo caminho cru) | low | mitigate | O buffer cru não carrega metadados e o PNG é recriado dele; nenhum método do sharp que preserve metadados entra no arquivo (gate negativo da Task 1, baseline 0); o teste existente exige `exif` ausente no emblema (mantém a T-02-09 do 02-12) |
| T-Q261129-02 | Tampering | Ativos versionados (OG, alt, banner) | low | mitigate | A regeneração reescreve as 4 saídas; o git diff --quiet contra bebecfe nas Tasks 1 e 2 exige OG, alt e banner byte a byte iguais, e só o emblema muda |
| T-Q261129-03 | Repudiation | Histórico TDD | low | mitigate | Commits separados test(...) RED e feat(...) GREEN na Task 1 mostram que o teste exigiu a borda limpa antes do código |
| T-Q261129-SC | Tampering | npm/pip/cargo installs | low | accept | Nenhuma instalação de pacote: o sharp 0.35.5 já é devDependency do @blog/web desde o 02-01 (aprovado na D-23) |
</threat_model>

<verification>
- node --test scripts/brand/images.test.mjs: 8 testes verdes, entre eles os dois novos das pontas vermelhas (gerador e arquivo versionado).
- pnpm run test:scripts (98 testes) e pnpm run format:check verdes.
- git diff --quiet bebecfe -- apps/web/app/opengraph-image.jpg apps/web/app/opengraph-image.alt.txt apps/web/public/brand/banner.jpg apps/web/app/page.tsx sai 0; git diff --quiet bebecfe -- apps/web/public/brand/emblema.png sai 1 (o emblema mudou).
- git log --reverse --format=%s bebecfe..HEAD lista test(quick-261129-gkj) antes de feat(quick-261129-gkj), e docs(quick-261129-gkj) depois.
- As três prévias, geradas fora do repo, mostram a borda de baixo sem pontas de nuvem e com o anel contínuo; nenhum arquivo de prévia ficou no repositório (git status limpo).
</verification>

<success_criteria>
- O emblema da capa não tem mais as duas pontas vermelhas das nuvens na borda de baixo, o que fecha o gap do teste 3 da 02-UAT.md. A medida: 0 pixel vermelho nas duas zonas, que antes tinham 1244 e 1100.
- O anel do emblema continua inteiro e opaco na borda de baixo. O dragão vermelho, o texto e o círculo ficam como estavam.
- Open Graph, alt, banner e page.tsx ficam byte a byte iguais. Teste, gerador, ativo, BDD e UI-SPEC dizem a mesma coisa.
</success_criteria>

<output>
Create `.planning/quick/261129-gkj-remover-as-duas-pontas-vermelhas-de-nuve/261129-gkj-SUMMARY.md` when done
</output>
