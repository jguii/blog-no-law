import { expect, test, type Page } from '@playwright/test';
import { fecharBanco, resetIdentidade } from './support/db';
import {
  CARGO_MEMBRO_ID,
  novoUsuario,
  registrarUsuario,
  resetDiscordFalso,
} from './support/discord';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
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

const WEB = 'http://127.0.0.1:3200';
const CONVITE = 'https://discord.gg/convite-e2e';

// Sai deste aparelho como o botão "Sair" faz (POST do próprio site) e deixa o aviso "saiu" no cookie.
async function sair(page: Page): Promise<void> {
  const r = await page.request.post('/api/sair', { headers: { origin: WEB } });
  expect(r.ok()).toBe(true);
}

test('@e2e Quem entra sem o cargo vê o convite em todo login', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME });
  await entrarComo(page, usuario);

  const texto = 'ainda não é reconhecido como membro do clã';
  await expect(page.getByTestId('aviso-sessao')).toContainText(texto);
  const link = page.getByTestId('aviso-sessao').getByRole('link', {
    name: 'Abrir o servidor do clã no Discord',
  });
  await expect(link).toHaveAttribute('href', CONVITE);
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link).toHaveAttribute('target', '_blank');
  // O rodapé não ganha o convite (D-24 só revisa o D-09 para este aviso).
  await expect(page.locator('footer a[href*="discord"]')).toHaveCount(0);

  await sair(page);
  await entrarComo(page, usuario);
  await expect(page.getByTestId('aviso-sessao')).toContainText(texto);
});

test('@e2e Discord fora no primeiro login mostra o alerta', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, modo: 'fora' });
  await entrarComo(page, usuario);

  const alerta = page.getByRole('alert').filter({ hasText: 'o Discord não respondeu' });
  await expect(alerta).toBeVisible();
  await expect(alerta).toContainText('não deu para conferir os seus cargos');
});

test('@e2e Quem já foi conferido não vê aviso quando o Discord falha', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);
  await expect(page.getByTestId('aviso-sessao')).toBeVisible();
  await sair(page);

  await registrarUsuario({ ...usuario, modo: 'fora' });
  await entrarComo(page, usuario);
  await expect(page.locator('header')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('aviso-sessao')).toHaveCount(0);
  await expect(page.getByText('o Discord não respondeu')).toHaveCount(0);
});

test('@e2e Sair mostra a despedida e o ✕ fecha o aviso para sempre', async ({ page }) => {
  const usuario = novoUsuario({ globalName: NOME, membro: { cargos: [CARGO_MEMBRO_ID] } });
  await entrarComo(page, usuario);
  await sair(page);

  await page.goto('/');
  const aviso = page.getByTestId('aviso-sessao');
  await expect(aviso).toContainText('Você saiu deste aparelho. Até a próxima!');

  await aviso.getByRole('button', { name: 'Fechar aviso' }).click();
  await expect(aviso).toHaveCount(0);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('aviso-sessao')).toHaveCount(0);
});

// Backstop E1 (UI-SPEC): o header cabe nas telas estreitas mais comuns, logado e deslogado, nos dois
// temas, com o ☰ fechado e aberto.
const LARGURAS = [320, 375, 412];
const NOME_LONGO = `Nome${'muitolongo'.repeat(9)}Fim`.padEnd(100, 'm');

async function semRolagemLateral(page: Page): Promise<void> {
  const medidas = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    janela: window.innerWidth,
  }));
  expect(medidas.scroll).toBeLessThanOrEqual(medidas.janela);
}

for (const tema of TEMAS) {
  for (const largura of LARGURAS) {
    test(`@e2e Header cabe em ${largura}px no tema ${tema}, deslogado e logado`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, 'o ☰ só existe abaixo de 768px');
      await comTema(page, tema);
      await page.setViewportSize({ width: largura, height: 800 });
      const abrir = page.getByRole('button', { name: 'Menu', exact: true });

      await page.goto('/');
      await expect(abrir).toBeVisible();
      await semRolagemLateral(page);
      await abrir.click();
      await expect(page.locator(SECAO_CONTA)).toBeVisible();
      await semRolagemLateral(page);

      // Nome de 100 caracteres no Discord falso: quebra dentro do painel, sem rolagem lateral.
      expect(NOME_LONGO).toHaveLength(100);
      const usuario = novoUsuario({
        globalName: NOME_LONGO,
        membro: { cargos: [CARGO_MEMBRO_ID] },
      });
      await entrarComo(page, usuario);
      await expect(page.getByTestId('aviso-sessao')).toBeVisible();
      await semRolagemLateral(page);
      await abrir.click();
      await expect(page.locator(SECAO_CONTA).getByText(NOME_LONGO)).toBeVisible();
      await semRolagemLateral(page);
      await expectNoAxeViolations(page);
    });
  }
}
