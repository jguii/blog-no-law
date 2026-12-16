import { expect, test } from '@playwright/test';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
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

const NOTA = /Este é o seu perfil\./;

test('@e2e A pessoa vê a nota no próprio perfil e não no de outra', async ({ page }) => {
  const zeca = novoUsuario({ username: 'zeca', membro: { cargos: [CARGO_MEMBRO_ID] } });
  const maria = novoUsuario({ username: 'maria', membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, maria);
  await page.context().clearCookies();
  await entrarComo(page, zeca);

  await page.goto('/membros/@zeca');
  await expect(page.getByText(NOTA)).toBeVisible();
  await expect(page.getByText(/se atualizam quando você entra e uma vez por dia/)).toBeVisible();

  await page.goto('/membros/@maria');
  await expect(page.getByTestId('perfil-nome')).toBeVisible();
  await expect(page.getByText(NOTA)).toHaveCount(0);

  // Visitante sem sessão também não vê.
  await page.context().clearCookies();
  await page.goto('/membros/@zeca');
  await expect(page.getByTestId('perfil-nome')).toBeVisible();
  await expect(page.getByText(NOTA)).toHaveCount(0);
});

test('@e2e Perfil completo: avatar de 96px, desde quando, selo e insígnias', async ({ page }) => {
  const usuario = novoUsuario({
    username: 'zeca',
    globalName: 'Zeca da Silva',
    membro: { cargos: [CARGO_MEMBRO_ID, CARGO_A] },
  });
  await entrarComo(page, usuario);
  await gravarCargosNoBanco([
    { id: CARGO_A, nome: 'Veterano', cor: 0xf1c40f, posicao: 5, visivel: true },
  ]);
  await page.context().clearCookies();
  await page.goto('/membros/@zeca');

  await expect(page.getByText(/^No blog desde \p{Ll}+ de \d{4}$/u)).toBeVisible();
  const avatar = page.getByRole('article').locator('span[aria-hidden="true"]').first();
  const caixa = await avatar.boundingBox();
  expect(caixa?.width).toBe(96);
  // Dois círculos por insígnia; só o do tema ativo aparece.
  await expect(page.getByTestId('perfil-insignias').locator('circle')).toHaveCount(2);
  await expect(page.getByTestId('perfil-insignias').locator('circle:visible')).toHaveCount(1);
});

test('@e2e Com a CDN do Discord bloqueada o perfil mostra as iniciais', async ({ page }) => {
  const usuario = novoUsuario({
    username: 'zeca',
    globalName: 'Zeca da Silva',
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
  await entrarComo(page, usuario);
  await page.context().clearCookies();
  await page.route('https://cdn.discordapp.com/**', (rota) => rota.abort());
  await page.goto('/membros/@zeca');
  await expect(page.getByRole('article').getByText('ZD', { exact: true })).toBeVisible();
});

for (const tema of TEMAS) {
  for (const largura of [1280, 390]) {
    test(`@e2e Perfil sem violação do axe: ${largura}px no tema ${tema}`, async ({ page }) => {
      const usuario = novoUsuario({
        username: 'zeca',
        globalName: 'Zeca da Silva',
        membro: { cargos: [CARGO_MEMBRO_ID, CARGO_A, CARGO_B] },
      });
      await entrarComo(page, usuario);
      await gravarCargosNoBanco([
        { id: CARGO_A, nome: 'Amarelo', cor: 0xf1c40f, posicao: 5, visivel: true },
        { id: CARGO_B, nome: 'Branco', cor: 0xffffff, posicao: 3, visivel: true },
      ]);
      await comTema(page, tema);
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto('/membros/@zeca');
      await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
      await expect(page.getByTestId('perfil-nome')).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }
}

test('@e2e Nome de 100 caracteres não rola de lado em 320px', async ({ page }) => {
  const usuario = novoUsuario({
    username: 'zeca',
    globalName: 'W'.repeat(100),
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
  await entrarComo(page, usuario);
  await page.context().clearCookies();
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/membros/@zeca');
  await expect(page.getByTestId('perfil-nome')).toBeVisible();
  const medidas = await page.evaluate(() => ({
    conteudo: document.documentElement.scrollWidth,
    tela: window.innerWidth,
  }));
  expect(medidas.conteudo).toBeLessThanOrEqual(medidas.tela);
});
