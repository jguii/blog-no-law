import { expect, test } from '@playwright/test';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
import { fecharBanco, resetIdentidade } from './support/db';
import { BOOTSTRAP_ID, CARGO_MEMBRO_ID, novoUsuario, resetDiscordFalso } from './support/discord';
import { entrarComo } from './support/login';

const DEGRADADO = 'http://127.0.0.1:3202';

// @e2e de docs/bdd/conta.feature.md. A conta no header só existe a partir de 768px; o GoTrue é real e o
// Discord é falso (03-03).

test.beforeEach(async ({ isMobile }) => {
  test.skip(isMobile, 'a conta no header só existe a partir de 768px');
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

const NOME = 'Maria Teste';
const WEB = 'http://127.0.0.1:3200';

test('@e2e Visitante vê Entrar com Discord', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('header');
  await expect(header.getByRole('link', { name: 'Entrar com Discord' })).toBeVisible();
  await expect(header.getByTestId('conta-reservada')).toHaveCount(0);
});

test('@e2e Membro vê o avatar e o menu com Meu perfil e Sair', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  const gatilho = page.getByRole('button', { name: `Menu da conta: ${NOME}` });
  await expect(gatilho).toBeVisible();
  await expect(page.locator('header').getByText('Entrar com Discord')).toHaveCount(0);
  await gatilho.click();

  const painel = page.getByTestId('menu-conta-painel');
  await expect(painel.getByText('Membro do clã')).toBeVisible();
  await expect(painel.getByRole('link', { name: 'Meu perfil' })).toHaveAttribute(
    'href',
    /^\/membros\/@.+/,
  );
  await expect(painel.getByRole('button', { name: 'Sair' })).toBeVisible();
  await expect(painel.getByRole('link', { name: 'Papéis' })).toHaveCount(0);
});

test('@e2e Admin vê Papéis no menu', async ({ page }) => {
  const usuario = novoUsuario({
    id: BOOTSTRAP_ID,
    username: `u${BOOTSTRAP_ID}`,
    globalName: NOME,
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
  await entrarComo(page, usuario);

  await page.getByRole('button', { name: `Menu da conta: ${NOME}` }).click();
  const painel = page.getByTestId('menu-conta-painel');
  await expect(painel.getByText('Admin', { exact: true })).toBeVisible();
  await expect(painel.getByRole('link', { name: 'Papéis' })).toHaveAttribute(
    'href',
    '/admin/papeis',
  );
});

test('@e2e Usuário comum vê só Sair', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME });
  await entrarComo(page, usuario);

  await page.getByRole('button', { name: `Menu da conta: ${NOME}` }).click();
  const painel = page.getByTestId('menu-conta-painel');
  await expect(painel.getByText('Ainda não reconhecido como membro')).toBeVisible();
  await expect(painel.getByRole('link')).toHaveCount(0);
  await expect(painel.getByRole('button', { name: 'Sair' })).toBeVisible();
});

test('@e2e Sessão continua depois de fechar e reabrir o navegador', async ({
  page,
  context,
  browser,
}) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  const estado = await context.storageState();
  const sessao = estado.cookies.filter(
    (c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'),
  );
  expect(sessao.length).toBeGreaterThan(0);
  for (const cookie of sessao) {
    // D-25: persistente (nunca -1, que morre ao fechar o navegador) e por pelo menos 399 dias.
    expect(cookie.expires, cookie.name).toBeGreaterThan(Date.now() / 1000 + 399 * 86400);
  }
  await context.close();

  // Reabrir o navegador descarta os cookies sem validade (expires -1); o Playwright não guarda cookie
  // entre execuções, então o descarte é explícito.
  const reaberto = await browser.newContext({
    baseURL: WEB,
    storageState: {
      cookies: estado.cookies.filter((c) => c.expires !== -1),
      origins: estado.origins,
    },
  });
  try {
    const pagina = await reaberto.newPage();
    await pagina.goto('/');
    await expect(pagina.getByRole('button', { name: `Menu da conta: ${NOME}` })).toBeVisible();
    await expect(pagina.locator('header').getByText('Entrar com Discord')).toHaveCount(0);
  } finally {
    await reaberto.close();
  }
});

test('@e2e Sair encerra a sessão só neste aparelho', async ({ page, context }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);
  await page.getByRole('button', { name: `Menu da conta: ${NOME}` }).click();

  // Durante a navegação os locators esperam por ela, então o estado pendente é registrado pela própria
  // página (no console) 100 ms depois do envio, com a resposta atrasada em 800 ms.
  const registros: string[] = [];
  page.on('console', (mensagem) => registros.push(mensagem.text()));
  await page.evaluate(() => {
    document.addEventListener('submit', () => {
      setTimeout(() => {
        const botao = document.querySelector<HTMLButtonElement>('[data-testid="item-sair"]');
        console.log(`sair:${botao?.textContent}:${botao?.disabled}`);
      }, 100);
    });
  });
  await page.route('**/api/sair', async (rota) => {
    await new Promise((resolver) => setTimeout(resolver, 800));
    await rota.continue();
  });
  await page.getByTestId('item-sair').click({ noWaitAfter: true });

  await page.waitForURL((url) => url.pathname === '/');
  await expect(
    page.locator('header').getByRole('link', { name: 'Entrar com Discord' }),
  ).toBeVisible();
  expect(registros).toContain('sair:Saindo…:true');
  const nomes = (await context.cookies()).map((c) => c.name);
  expect(nomes.filter((n) => n.startsWith('sb-'))).toEqual([]);
  expect(nomes).not.toContain('nl_conta');

  await page.goBack();
  await page.reload();
  await expect(
    page.locator('header').getByRole('link', { name: 'Entrar com Discord' }),
  ).toBeVisible();
});

test('@e2e Sair não funciona por link de outro site nem por GET', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  const semOrigin = await page.request.post('/api/sair', { maxRedirects: 0 });
  expect(semOrigin.status()).toBe(403);
  const outraOrigem = await page.request.post('/api/sair', {
    maxRedirects: 0,
    headers: { origin: 'https://evil.example' },
  });
  expect(outraOrigem.status()).toBe(403);
  const porGet = await page.request.get('/api/sair', { maxRedirects: 0 });
  expect(porGet.status()).toBe(405);

  await page.reload();
  await expect(page.getByRole('button', { name: `Menu da conta: ${NOME}` })).toBeVisible();
});

test('@e2e API dormindo mostra a pessoa logada só com Sair', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  // Os cookies valem nas duas portas do 127.0.0.1; o web em 3202 aponta para uma API fechada.
  await page.goto(`${DEGRADADO}/`);
  await page.getByRole('button', { name: `Menu da conta: ${NOME}` }).click();
  const painel = page.getByTestId('menu-conta-painel');
  await expect(painel.getByTestId('item-sair')).toBeVisible();
  await expect(painel.getByRole('link')).toHaveCount(0);
  await expect(painel.getByText(/Admin|Moderador|Membro do clã|Ainda não reconhecido/)).toHaveCount(
    0,
  );
});

test('@e2e Cookie inválido mostra Entrar', async ({ page, context }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  const adulterados = (await context.cookies())
    .filter((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))
    .map((c) => ({ ...c, value: 'base64-AAAAAAAAAAAA' }));
  expect(adulterados.length).toBeGreaterThan(0);
  await context.addCookies(adulterados);

  await page.goto(`${DEGRADADO}/`);
  await expect(
    page.locator('header').getByRole('link', { name: 'Entrar com Discord' }),
  ).toBeVisible();
  await expect(page.getByTestId('menu-conta')).toHaveCount(0);
});

test('@e2e Foto do Discord bloqueada mostra as iniciais no gatilho', async ({ page }) => {
  await page.route('**/cdn.discordapp.com/**', (rota) => rota.abort());
  const usuario = novoUsuario({
    globalName: NOME,
    avatar: 'abc123',
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
  await entrarComo(page, usuario);

  const gatilho = page.getByTestId('menu-conta');
  await expect(gatilho).toBeVisible();
  await expect(gatilho.locator('img')).toHaveCount(0);
  await expect(gatilho).toContainText('MT');
});

test('@e2e O header cabe em 768 e 1024px, logado e deslogado', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  const semRolagemLateral = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

  for (const largura of [768, 1024]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/');
    await expect(
      page.locator('header').getByRole('link', { name: 'Entrar com Discord' }),
    ).toBeVisible();
    await semRolagemLateral();
  }

  await entrarComo(page, usuario);
  for (const largura of [768, 1024]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/');
    const gatilho = page.getByTestId('menu-conta');
    await expect(gatilho).toBeVisible();
    await semRolagemLateral();
    // O nome aparece só a partir de 1024px; abaixo disso fica em sr-only (1px) dentro do gatilho.
    const caixa = await gatilho.getByText(NOME, { exact: true }).boundingBox();
    if (largura >= 1024) expect(caixa?.width ?? 0).toBeGreaterThan(20);
    else expect(caixa?.width ?? 0).toBeLessThanOrEqual(1);
  }
});

test('@e2e O menu da conta funciona só pelo teclado', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);
  const gatilho = page.getByTestId('menu-conta');
  const painel = page.getByTestId('menu-conta-painel');

  await gatilho.focus();
  await page.keyboard.press('Enter');
  await expect(gatilho).toHaveAttribute('aria-expanded', 'true');
  await expect(painel).toBeVisible();

  // Tab percorre os itens na ordem: Meu perfil, Sair.
  await page.keyboard.press('Tab');
  await expect(painel.getByRole('link', { name: 'Meu perfil' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(painel.getByTestId('item-sair')).toBeFocused();

  // Esc fecha e o foco volta ao gatilho.
  await page.keyboard.press('Escape');
  await expect(gatilho).toHaveAttribute('aria-expanded', 'false');
  await expect(gatilho).toBeFocused();

  // Espaço abre; Tab para fora do menu fecha.
  await page.keyboard.press('Space');
  await expect(gatilho).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(gatilho).toHaveAttribute('aria-expanded', 'false');

  // Clique fora fecha.
  await gatilho.click();
  await expect(painel).toBeVisible();
  await page.getByRole('main').click({ position: { x: 5, y: 300 } });
  await expect(gatilho).toHaveAttribute('aria-expanded', 'false');
});

test('@e2e Menu da conta aberto sem violação do axe nos dois temas', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);
  for (const tema of TEMAS) {
    await comTema(page, tema);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
    await page.getByTestId('menu-conta').click();
    await expect(page.getByTestId('menu-conta-painel')).toBeVisible();
    await expectNoAxeViolations(page);
  }
});
