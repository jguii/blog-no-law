import { expect, test } from '@playwright/test';
import { fecharBanco, gravarCargosNoBanco, resetIdentidade } from './support/db';
import { CARGO_MEMBRO_ID, novoUsuario, resetDiscordFalso } from './support/discord';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/perfil.feature.md. GoTrue real e Discord falso (03-03); o cache dos cargos é
// gravado direto no banco (DISCORD_SYNC_ENABLED=false nos E2E).

const CARGO_A = '600000000000000001';
const CARGO_B = '600000000000000002';

test.beforeEach(async ({ isMobile }) => {
  test.skip(isMobile, 'o login do E2E roda só no desktop');
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

test('@e2e Perfil de membro com avatar, nome e insígnias', async ({ page }) => {
  const usuario = novoUsuario({
    username: 'zeca',
    globalName: 'Zeca da Silva',
    membro: { cargos: [CARGO_MEMBRO_ID, CARGO_A, CARGO_B] },
  });
  await entrarComo(page, usuario);
  await gravarCargosNoBanco([
    { id: CARGO_A, nome: 'Veterano', cor: 0xe74c3c, posicao: 5, visivel: true },
    { id: CARGO_B, nome: 'Cargo Secreto', cor: 0x3498db, posicao: 3, visivel: false },
  ]);

  // Visitante: sem sessão.
  await page.context().clearCookies();
  await page.goto('/membros/@zeca');

  await expect(page.getByTestId('perfil-nome')).toHaveText('Zeca da Silva');
  await expect(page.getByText('@zeca', { exact: true })).toBeVisible();
  const insignias = page.getByTestId('perfil-insignias');
  await expect(insignias.getByText('Veterano')).toBeVisible();
  await expect(insignias.getByText('Cargo Secreto')).toHaveCount(0);
});

test('@e2e Endereço antigo redireciona para o novo', async ({ page }) => {
  const usuario = novoUsuario({ username: 'antigo', membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);

  // A pessoa troca de @ no Discord e entra de novo.
  await page.context().clearCookies();
  await entrarComo(page, { ...usuario, username: 'novo' });
  await page.context().clearCookies();

  await page.goto('/membros/@antigo');
  await expect(page).toHaveURL(/\/membros\/@novo$/);
  await expect(page.getByTestId('perfil-nome')).toBeVisible();
});

test('@e2e Usuário comum não tem perfil e vê a 404 do clã', async ({ page }) => {
  const usuario = novoUsuario();
  await entrarComo(page, usuario);

  const resposta = await page.goto(`/membros/@${usuario.username}`);
  expect(resposta?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
  ).toBeVisible();
});

test('@e2e @ inexistente mostra a 404 do clã', async ({ page }) => {
  const resposta = await page.goto('/membros/@ninguem');
  expect(resposta?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
  ).toBeVisible();
});
