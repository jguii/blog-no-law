import { expect, test } from '@playwright/test';
import { fecharBanco, resetIdentidade } from './support/db';
import { CARGO_MEMBRO_ID, novoUsuario, resetDiscordFalso } from './support/discord';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/avisos.feature.md. O GoTrue é real e o Discord é falso (03-03).

test.beforeEach(async () => {
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

const NOME = 'Maria Teste';

// O header do desktop também tem um `menu-conta-painel` (escondido no celular); a seção do ☰ é a que
// se chama "Sua conta".
const SECAO_CONTA = '[data-testid="menu-conta-painel"][aria-label="Sua conta"]';

test('@e2e Primeiro login de membro mostra boas-vindas uma vez', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  const aviso = page.getByTestId('aviso-sessao');
  await expect(aviso).toContainText(
    'Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!',
  );
  await expect(aviso).toHaveAttribute('role', 'status');

  await page.reload();
  await expect(page.locator('header')).toBeVisible();
  // O cookie de uso único já foi consumido pela primeira leitura.
  await expect(page.getByTestId('aviso-sessao')).toHaveCount(0);
});

test('@e2e No celular o ☰ mostra a conta de quem entrou', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'o ☰ só existe abaixo de 768px');
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const conta = page.locator(SECAO_CONTA);
  await expect(conta).toBeVisible();
  await expect(conta.getByText(NOME)).toBeVisible();
  await expect(conta.getByText('Membro do clã')).toBeVisible();
  await expect(conta.getByRole('link', { name: 'Meu perfil' })).toBeVisible();
  await expect(conta.getByRole('button', { name: 'Sair' })).toBeVisible();
});

test('@e2e No celular o ☰ mostra Entrar com Discord para visitante', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'o ☰ só existe abaixo de 768px');
  await page.goto('/');

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const conta = page.locator(SECAO_CONTA);
  const entrar = conta.getByRole('link', { name: 'Entrar com Discord' });
  await expect(entrar).toBeVisible();
  const caixa = await entrar.boundingBox();
  const painel = await page.locator('#menu-principal').boundingBox();
  expect(caixa?.height).toBeGreaterThanOrEqual(52);
  expect((caixa?.width ?? 0) >= (painel?.width ?? 1) - 40).toBe(true);
});
