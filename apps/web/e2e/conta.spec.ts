import { expect, test } from '@playwright/test';
import { fecharBanco, resetIdentidade } from './support/db';
import { BOOTSTRAP_ID, CARGO_MEMBRO_ID, novoUsuario, resetDiscordFalso } from './support/discord';
import { entrarComo } from './support/login';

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
