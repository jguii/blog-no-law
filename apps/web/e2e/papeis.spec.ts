import { expect, test, type Page } from '@playwright/test';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
import {
  criarPessoas,
  definirPapel,
  fecharBanco,
  historicoDe,
  resetIdentidade,
  tornarAdmin,
} from './support/db';
import {
  BOOTSTRAP_ID,
  CARGO_MEMBRO_ID,
  novoUsuario,
  resetDiscordFalso,
  type UsuarioFalso,
} from './support/discord';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/papeis.feature.md (seção "Tela do painel de papéis"). GoTrue real e Discord falso
// (03-03). O admin é o do bootstrap (BOOTSTRAP_ADMIN_DISCORD_IDS); os specs entram em sequência no mesmo
// navegador, limpando os cookies entre uma pessoa e outra, como o `perfil.spec.ts`.

const NOME_ADMIN = 'Ana Admin';
const NOME_MEMBRO = 'Marcos Membro';

test.beforeEach(async ({ isMobile }) => {
  test.skip(isMobile, 'o login do E2E roda só no desktop');
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

function admin(): UsuarioFalso {
  return novoUsuario({
    id: BOOTSTRAP_ID,
    username: 'ana',
    globalName: NOME_ADMIN,
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
}

// Os testes do painel de pessoas (03-24 em diante) fazem muitas navegações seguidas e, com o admin do
// bootstrap, todas caem no mesmo balde por `sub` da API (`GET /me`: 120 por minuto). Junto com o
// painel-discord.spec isso estourava o limite e o painel mostrava "Painel indisponível". Aqui cada teste
// tem um admin novo (outro `sub`, outro balde): entra como membro e é promovido depois do primeiro login
// (promover antes dá `conta_divergente`).
async function entrarComoAdminNovo(page: Page): Promise<void> {
  const usuario = novoUsuario({
    username: 'ana',
    globalName: NOME_ADMIN,
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
  await entrarComo(page, usuario);
  await tornarAdmin(usuario.id);
}

function membro(): UsuarioFalso {
  return novoUsuario({
    username: 'marcos',
    globalName: NOME_MEMBRO,
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
}

// O membro precisa existir no banco antes de o admin abrir o painel: entra, sai (cookies) e o admin entra.
async function prepararAdminEMembro(page: Page, quemEntra: UsuarioFalso, quemAdmin: UsuarioFalso) {
  await entrarComo(page, quemEntra);
  await page.context().clearCookies();
  await entrarComo(page, quemAdmin);
}

async function tornarModeradorPeloPainel(page: Page, nome: string) {
  await page.goto('/admin/papeis');
  await page.getByRole('button', { name: `Gerenciar ${nome}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await page.getByTestId('confirmar-mudanca').click();
  await expect(dialogo).toBeHidden();
}

test('@e2e Admin torna um membro moderador com confirmação', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());

  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Seções do painel' });
  await expect(nav.getByRole('link', { name: 'Pessoas' })).toHaveAttribute('aria-current', 'page');
  const lista = page.getByTestId('painel-pessoas');
  await expect(lista.getByTestId('linha-pessoa')).toHaveCount(2);
  await expect(lista.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO })).toBeVisible();

  await page.getByRole('button', { name: `Gerenciar ${NOME_MEMBRO}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('group', { name: 'Papel no blog' })).toBeVisible();
  // "Membro" nunca é opção (D-07): só três radios e nenhum começa por "Membro".
  await expect(dialogo.getByRole('radio')).toHaveCount(3);
  await expect(dialogo.getByRole('radio', { name: /^Membro/ })).toHaveCount(0);
  await expect(dialogo.getByRole('radio', { name: /^Sem papel extra/ })).toBeVisible();
  await expect(dialogo.getByRole('radio', { name: /^Admin/ })).toBeVisible();

  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(
    dialogo.getByRole('heading', { name: `Tornar ${NOME_MEMBRO} moderador?` }),
  ).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Voltar' })).toBeFocused();
  const confirmar = page.getByTestId('confirmar-mudanca');
  await expect(confirmar).toHaveText('Sim, tornar moderador');
  await confirmar.click();

  await expect(dialogo).toBeHidden();
  const linha = page.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO });
  await expect(linha.getByText('Moderador', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'agora é moderador' })).toHaveText(
    `${NOME_MEMBRO} agora é moderador.`,
  );

  const historico = await historicoDe(quemEntra.id);
  expect(historico).toContainEqual(
    expect.objectContaining({ kind: 'role', from_value: 'none', to_value: 'moderator' }),
  );
});

test('@e2e Quem não é admin recebe a página não encontrada', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());

  // Contraprova: o admin vê o painel. Promove o membro a moderador para a terceira parte do cenário.
  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
  await tornarModeradorPeloPainel(page, NOME_MEMBRO);

  const naoEncontrada = async () => {
    const resposta = await page.goto('/admin/papeis');
    expect(resposta?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
    ).toBeVisible();
    const html = await resposta!.text();
    expect(html).not.toContain('Seções do painel');
    expect(html).not.toMatch(/Papéis/);
  };

  // Visitante.
  await page.context().clearCookies();
  await naoEncontrada();

  // Moderador recém-promovido (entra de novo, já com o papel).
  await entrarComo(page, quemEntra);
  await naoEncontrada();
  await expect(page.getByRole('navigation', { name: 'Seções do painel' })).toHaveCount(0);
});

test('@e2e Membro comum também recebe a página não encontrada', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();

  await page.context().clearCookies();
  await entrarComo(page, quemEntra);
  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
  ).toBeVisible();
  expect(await resposta!.text()).not.toMatch(/Papéis|Seções do painel/);
});

const DEGRADADO = 'http://127.0.0.1:3202';

// Abre o "Gerenciar" de uma pessoa e devolve o diálogo.
async function abrirGerenciar(page: Page, nome: string) {
  await page.getByRole('button', { name: `Gerenciar ${nome}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await expect(dialogo).toBeVisible();
  return dialogo;
}

test('@e2e Admin bloqueia e desbloqueia a publicação de um membro', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');
  const linha = page.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO });
  await expect(linha.getByText('Liberada', { exact: true })).toBeVisible();

  let dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByText('Liberada pelo cargo do clã')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Bloquear publicação' }).click();
  await expect(
    dialogo.getByRole('heading', { name: `Bloquear a publicação de ${NOME_MEMBRO}?` }),
  ).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Voltar' })).toBeFocused();
  const confirmar = page.getByTestId('confirmar-mudanca');
  await expect(confirmar).toHaveText('Sim, bloquear');
  // Estilo destructive: contorno na cor de alerta.
  await expect(confirmar).toHaveClass(/border-destructive/);
  await confirmar.click();

  await expect(dialogo).toBeHidden();
  await expect(linha.getByText('Bloqueada', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'foi bloqueada' })).toHaveText(
    `A publicação de ${NOME_MEMBRO} foi bloqueada.`,
  );
  await expect(page.getByRole('button', { name: `Gerenciar ${NOME_MEMBRO}` })).toBeFocused();

  dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByText('Bloqueada pelo admin')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Desbloquear publicação' }).click();
  await expect(page.getByTestId('confirmar-mudanca')).toHaveText('Sim, desbloquear');
  await page.getByTestId('confirmar-mudanca').click();

  await expect(dialogo).toBeHidden();
  await expect(linha.getByText('Liberada', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'foi desbloqueada' })).toHaveText(
    `A publicação de ${NOME_MEMBRO} foi desbloqueada.`,
  );

  const bloqueios = (await historicoDe(quemEntra.id)).filter((h) => h.kind === 'publish_block');
  expect(bloqueios.map((h) => h.to_value)).toHaveLength(2);
});

test('@e2e Bloqueio indisponível para moderador', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await definirPapel(quemEntra.id, 'moderator');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByRole('button', { name: 'Bloquear publicação' })).toBeDisabled();
  await expect(
    dialogo.getByText('Para bloquear a publicação, primeiro tire o papel de moderador.'),
  ).toBeVisible();
});

test('@e2e Único admin não consegue se rebaixar', async ({ page }) => {
  await entrarComo(page, admin());
  await page.goto('/admin/papeis');
  await expect(page.getByTestId('linha-pessoa')).toHaveCount(1);
  await expect(page.getByTestId('linha-pessoa')).toContainText('(você)');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await expect(dialogo.getByRole('radio', { name: /^Sem papel extra/ })).toBeDisabled();
  await expect(dialogo.getByRole('radio', { name: /^Moderador/ })).toBeDisabled();
  await expect(dialogo.getByRole('radio', { name: /^Admin/ })).toBeEnabled();
  await expect(dialogo.getByRole('note')).toContainText(
    'Você é o único admin. Torne outra pessoa admin antes de deixar o papel.',
  );
  await expect(dialogo.getByRole('button', { name: 'Mudar papel' })).toBeDisabled();
});

test('@e2e Admin rebaixa a si mesmo e sai do painel', async ({ page }) => {
  const outro = membro();
  await prepararAdminEMembro(page, outro, admin());
  await definirPapel(outro.id, 'admin');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await dialogo.getByRole('radio', { name: /^Sem papel extra/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();
  await expect(page.getByTestId('confirmar-mudanca')).toHaveText('Sim, deixar de ser admin');
  await page.getByTestId('confirmar-mudanca').click();

  await page.waitForURL((url) => url.pathname === '/');
  await expect(
    page.getByText(
      'Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel.',
    ),
  ).toBeVisible();

  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(404);
});

test('@e2e Corrida do último admin mostra o erro e mantém o admin', async ({ page }) => {
  const outro = membro();
  await prepararAdminEMembro(page, outro, admin());
  await definirPapel(outro.id, 'admin');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await dialogo.getByRole('radio', { name: /^Sem papel extra/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();

  // Antes de A confirmar, B perde o papel direto no banco: A passa a ser o único admin.
  await definirPapel(outro.id, 'none');
  await page.getByTestId('confirmar-mudanca').click();

  await expect(
    dialogo.getByRole('alert').filter({
      hasText: `Não deu: ${NOME_ADMIN} é o único admin agora. Torne outra pessoa admin antes.`,
    }),
  ).toBeVisible();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();
  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
});

test('@e2e Sessão expirada leva para Entrar e a mudança não acontece', async ({
  page,
  context,
}) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(page.getByTestId('confirmar-mudanca')).toBeVisible();

  await context.clearCookies();
  await page.getByTestId('confirmar-mudanca').click();

  await page.waitForURL((url) => url.pathname === '/entrar');
  expect(new URL(page.url()).searchParams.get('erro')).toBe('sessao');
  expect(new URL(page.url()).searchParams.get('next')).toBe('/admin/papeis');
  await expect(page.getByText('A sua sessão expirou.')).toBeVisible();
  expect((await historicoDe(quemEntra.id)).filter((h) => h.kind === 'role')).toHaveLength(0);
});

test('@e2e Com a API fora o admin vê o erro do painel e nunca o conteúdo', async ({ page }) => {
  await entrarComo(page, admin());

  // Os cookies valem nas duas portas do 127.0.0.1; o web em 3202 aponta para uma API fechada.
  await page.goto(`${DEGRADADO}/admin/papeis`);
  await expect(
    page.getByText(
      'Não deu para carregar o painel agora. A API pode estar acordando; recarregue em um minuto.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Recarregar' })).toBeVisible();
  await expect(page.getByTestId('painel-pessoas')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Seções do painel' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toHaveCount(0);
});

for (const tema of TEMAS) {
  test(`@e2e Painel e diálogo sem violação do axe no tema ${tema}`, async ({ page }) => {
    await comTema(page, tema);
    const quemEntra = membro();
    await entrarComo(page, quemEntra);
    await page.context().clearCookies();
    await entrarComoAdminNovo(page);
    await page.goto('/admin/papeis');
    await expect(page.getByTestId('painel-pessoas')).toBeVisible();
    await expectNoAxeViolations(page);

    const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
    await expectNoAxeViolations(page);
    await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
    await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
    await expect(page.getByTestId('confirmar-mudanca')).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

// ── Lista de pessoas com muita gente (03-24, D-12): busca, filtro e paginação pela URL ──────────────────

const NOME_LONGO = 'Wilhelmina'.repeat(10); // 100 caracteres, sem espaço: o pior caso da coluna Pessoa
const PREFIXO_LONGO = 'maximiliano_wilhelmina_ana_xy'; // 29 caracteres + 3 dígitos = @ de 32

function painelPessoas(page: Page) {
  return page.getByTestId('painel-pessoas');
}

function contagem(page: Page) {
  return page.getByTestId('contagem-pessoas');
}

function paginacao(page: Page) {
  return page.getByRole('navigation', { name: 'Paginação' });
}

async function filtrar(page: Page, { q, papel }: { q?: string; papel?: string }) {
  if (q !== undefined) await page.getByLabel('Buscar por nome ou @', { exact: true }).fill(q);
  if (papel !== undefined) await page.getByLabel('Papel', { exact: true }).selectOption(papel);
  await page.getByRole('button', { name: 'Filtrar pessoas' }).click();
}

// O que passa da área do conteúdo do card fica cortado (o Card tem overflow-hidden), então a rolagem da
// página sozinha não prova nada: mede o lado direito do layout e de cada elemento dentro dele.
async function medirLargura(page: Page, testid: string) {
  return page.evaluate((id) => {
    const raiz = document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const limite = raiz.parentElement!.getBoundingClientRect().right + 0.5;
    let maior = raiz.getBoundingClientRect().right;
    for (const el of raiz.querySelectorAll('*')) {
      maior = Math.max(maior, el.getBoundingClientRect().right);
    }
    return {
      maior,
      limite,
      rolagemDaPagina: document.documentElement.scrollWidth - window.innerWidth,
    };
  }, testid);
}

test('@e2e Com 51 pessoas a lista tem 50 por página e a página 2 mantém a busca e o papel', async ({
  page,
}) => {
  await entrarComoAdminNovo(page);
  // O admin do login mais 50 = 51 pessoas.
  await criarPessoas(50, { prefixo: 'zeta' });

  await page.goto('/admin/papeis');
  await expect(contagem(page)).toHaveText('51 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(50);
  await expect(paginacao(page).getByText('Página 1 de 2')).toBeVisible();
  await expect(paginacao(page).getByRole('link', { name: 'Anterior' })).toHaveCount(0);

  await paginacao(page).getByRole('link', { name: 'Próxima' }).click();
  await page.waitForURL((url) => url.searchParams.get('pagina') === '2');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(1);
  await expect(paginacao(page).getByText('Página 2 de 2')).toBeVisible();
  await expect(paginacao(page).getByRole('link', { name: 'Próxima' })).toHaveCount(0);
  await expect(contagem(page)).toHaveText('51 pessoas');

  // Uma pessoa a mais (52): com busca e papel a contagem vira "{n} de {total}" (51 "zeta" sem papel extra)
  // e os dois filtros sobrevivem à troca de página.
  await criarPessoas(1, { prefixo: 'zeta9' });
  await page.goto('/admin/papeis');
  await filtrar(page, { q: 'zeta', papel: 'comum' });
  await page.waitForURL((url) => url.searchParams.get('q') === 'zeta');
  expect(new URL(page.url()).searchParams.get('pagina')).toBeNull();
  await expect(contagem(page)).toHaveText('51 de 52 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(50);

  await paginacao(page).getByRole('link', { name: 'Próxima' }).click();
  await page.waitForURL((url) => url.searchParams.get('pagina') === '2');
  const url = new URL(page.url());
  expect(url.searchParams.get('q')).toBe('zeta');
  expect(url.searchParams.get('papel')).toBe('comum');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(1);
  await expect(page.getByLabel('Buscar por nome ou @', { exact: true })).toHaveValue('zeta');
  await expect(page.getByLabel('Papel', { exact: true })).toHaveValue('comum');

  await paginacao(page).getByRole('link', { name: 'Anterior' }).click();
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(50);
  expect(new URL(page.url()).searchParams.get('q')).toBe('zeta');
});

test('@e2e Contagem em 1 e 50 pessoas sem paginação e filtro por papel acha a publicação bloqueada', async ({
  page,
}) => {
  await entrarComoAdminNovo(page);
  await page.goto('/admin/papeis');
  await expect(contagem(page)).toHaveText('1 pessoa');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(1);
  await expect(paginacao(page)).toHaveCount(0);

  await criarPessoas(2, { prefixo: 'bloq', bloqueada: true, membro: true });
  await criarPessoas(3, { prefixo: 'livre', membro: true });
  await page.goto('/admin/papeis');
  await expect(contagem(page)).toHaveText('6 pessoas');
  await filtrar(page, { papel: 'bloqueada' });
  await expect(contagem(page)).toHaveText('2 de 6 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(2);
  await expect(painelPessoas(page).getByText('Bloqueada', { exact: true })).toHaveCount(2);
  await filtrar(page, { papel: 'admin' });
  await expect(contagem(page)).toHaveText('1 de 6 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toContainText(NOME_ADMIN);

  // Exatamente 50: cabe em uma página, sem "Página 1 de 1".
  await criarPessoas(44, { prefixo: 'zeta' });
  await page.goto('/admin/papeis');
  await expect(contagem(page)).toHaveText('50 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(50);
  await expect(paginacao(page)).toHaveCount(0);
});

test('@e2e Busca por @, sem resultado e curingas: "Ninguém encontrado" e "limpe a busca" volta à lista', async ({
  page,
}) => {
  await entrarComoAdminNovo(page);
  await criarPessoas(3, { prefixo: 'zeta' });

  await page.goto('/admin/papeis');
  // Acha pelo @ (zeta001), e o `%` do ILIKE vale como texto, não como curinga.
  await filtrar(page, { q: 'zeta001' });
  await expect(contagem(page)).toHaveText('1 de 4 pessoas');
  await filtrar(page, { q: '%' });
  await expect(page.getByRole('heading', { level: 3, name: 'Ninguém encontrado' })).toBeVisible();

  await filtrar(page, { q: 'ninguem-com-esse-nome' });
  await expect(page.getByRole('heading', { level: 3, name: 'Ninguém encontrado' })).toBeVisible();
  await expect(
    page.getByText('Ninguém com esse nome ou @ entrou no blog ainda. Confira a grafia ou'),
  ).toBeVisible();
  await expect(contagem(page)).toHaveText('0 de 4 pessoas');
  await expect(page.getByTestId('painel-pessoas')).toHaveCount(0);
  await expect(page.getByTestId('cartoes-pessoas')).toHaveCount(0);
  await expect(paginacao(page)).toHaveCount(0);

  await page.getByRole('link', { name: 'limpe a busca' }).click();
  await page.waitForURL((url) => url.pathname === '/admin/papeis' && url.search === '');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(4);
  await expect(contagem(page)).toHaveText('4 pessoas');
  // O campo não pode ficar com o texto antigo depois de limpar pela URL.
  await expect(page.getByLabel('Buscar por nome ou @', { exact: true })).toHaveValue('');
});

test('@e2e Sem JavaScript a busca e o filtro funcionam pela URL', async ({ page }) => {
  await entrarComoAdminNovo(page);
  await criarPessoas(3, { prefixo: 'zeta' });
  await criarPessoas(2, { prefixo: 'bloq', bloqueada: true });

  // Nenhum script do site chega ao navegador: nada hidrata, só o HTML do servidor e o formulário nativo.
  // (`javaScriptEnabled: false` também impediria o Playwright de preencher o campo.)
  await page.route(/\.js(\?.*)?$/, (rota) => rota.abort());
  await page.goto('/admin/papeis');
  await expect(page.getByRole('search', { name: 'Filtrar pessoas' })).toHaveAttribute(
    'method',
    'get',
  );
  await filtrar(page, { q: 'zeta', papel: 'comum' });
  await page.waitForURL((url) => url.searchParams.get('q') === 'zeta');
  expect(new URL(page.url()).searchParams.get('papel')).toBe('comum');
  await expect(contagem(page)).toHaveText('3 de 6 pessoas');
  await expect(painelPessoas(page).getByTestId('linha-pessoa')).toHaveCount(3);
});

test('@e2e Em 1024px a tabela cabe sem rolagem lateral e abaixo disso a lista vira cards', async ({
  page,
}) => {
  await entrarComoAdminNovo(page);
  await criarPessoas(1, {
    prefixo: PREFIXO_LONGO,
    nome: NOME_LONGO,
    ultimaFalhou: true,
    membro: true,
  });
  await criarPessoas(2, { prefixo: 'zeta', conferida: false });

  // 1024px: tabela com as 6 colunas, inclusive com o nome de 100 caracteres e a última tentativa que falhou.
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto('/admin/papeis');
  await expect(painelPessoas(page)).toBeVisible();
  await expect(page.getByTestId('cartoes-pessoas')).toBeHidden();
  await expect(painelPessoas(page).getByText(NOME_LONGO)).toBeVisible();
  await expect(painelPessoas(page).getByText('A última tentativa falhou')).toBeVisible();
  await expect(painelPessoas(page).getByRole('columnheader')).toHaveCount(6);
  const tabela = await medirLargura(page, 'painel-pessoas');
  expect(tabela.maior).toBeLessThanOrEqual(tabela.limite);
  expect(tabela.rolagemDaPagina).toBeLessThanOrEqual(0);

  // 1023px: já são cards.
  await page.setViewportSize({ width: 1023, height: 800 });
  await expect(page.getByTestId('cartoes-pessoas')).toBeVisible();
  await expect(painelPessoas(page)).toBeHidden();

  // 390px: cards com <dl> dos 4 campos e o "Gerenciar" ocupando o card inteiro.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('cartoes-pessoas')).toBeVisible();
  const cartoes = page.getByTestId('cartao-pessoa');
  await expect(cartoes).toHaveCount(4);
  const cartao = cartoes.filter({ hasText: NOME_LONGO });
  await expect(cartao.locator('dl dt')).toHaveText([
    'Papel',
    'Cargo do clã',
    'Publicação',
    'Última conferência',
  ]);
  await expect(cartao.getByText('A última tentativa falhou')).toBeVisible();
  const caixaCartao = (await cartao.boundingBox())!;
  const caixaBotao = (await cartao.getByRole('button', { name: /^Gerenciar/ }).boundingBox())!;
  expect(caixaBotao.width).toBeGreaterThanOrEqual(caixaCartao.width - 40);
  expect(caixaBotao.width).toBeLessThanOrEqual(caixaCartao.width);
  const cards = await medirLargura(page, 'cartoes-pessoas');
  expect(cards.maior).toBeLessThanOrEqual(cards.limite);
  expect(cards.rolagemDaPagina).toBeLessThanOrEqual(0);

  // O diálogo abre pelo botão do card e a ação funciona igual.
  await cartao.getByRole('button', { name: /^Gerenciar/ }).click();
  await expect(page.getByTestId('dialogo-gerenciar')).toBeVisible();
});

// Um login só para os dois temas: o limite de `POST /me/sessao` é 20 por minuto e o admin é sempre o mesmo `sub`.
test('@e2e Lista de pessoas em 1024px e 390px sem violação do axe nos dois temas', async ({
  page,
}) => {
  // 12 passadas do axe (2 temas, 2 larguras, 3 telas), cerca de 1,5 s cada: o corpo do teste passa de 30 s.
  test.setTimeout(90_000);
  await entrarComoAdminNovo(page);
  await criarPessoas(1, { prefixo: PREFIXO_LONGO, nome: NOME_LONGO, ultimaFalhou: true });
  await criarPessoas(50, { prefixo: 'zeta', conferida: false });

  for (const tema of TEMAS) {
    await comTema(page, tema);
    for (const largura of [1024, 390]) {
      await page.setViewportSize({ width: largura, height: 844 });
      // Lista cheia (filtros, contagem, paginação) com o diálogo fechado e aberto.
      await page.goto('/admin/papeis');
      await expect(contagem(page)).toHaveText('52 pessoas');
      await expectNoAxeViolations(page);
      await abrirGerenciar(page, NOME_ADMIN);
      await expectNoAxeViolations(page);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('dialogo-gerenciar')).toHaveCount(0);

      // Busca sem resultado.
      await page.goto('/admin/papeis?q=ninguem-com-esse-nome');
      await expect(
        page.getByRole('heading', { level: 3, name: 'Ninguém encontrado' }),
      ).toBeVisible();
      await expectNoAxeViolations(page);
    }
  }
});
