import { expect, test } from '@playwright/test';
import { fecharBanco, perfilPorDiscordId, resetIdentidade } from './support/db';
import { CARGO_MEMBRO_ID, novoUsuario, resetDiscordFalso } from './support/discord';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/login.feature.md. O GoTrue é real e o Discord é falso (03-03).

test.beforeEach(async () => {
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

const QUATROCENTOS_DIAS_MENOS_UM = 399 * 86400;

function decodificar(valor: string): string {
  const bruto = decodeURIComponent(valor);
  return bruto.startsWith('base64-')
    ? Buffer.from(bruto.slice('base64-'.length), 'base64url').toString('utf8')
    : bruto;
}

test('membro entra em /sobre, volta para /sobre com cookie de sessão seguro e persistente', async ({
  page,
  context,
}) => {
  const usuario = novoUsuario({ membro: { cargos: [CARGO_MEMBRO_ID] } });
  await page.goto('/sobre');
  await entrarComo(page, usuario, { next: '/sobre' });
  expect(new URL(page.url()).pathname).toBe('/sobre');

  const perfil = await perfilPorDiscordId(usuario.id);
  expect(perfil?.clan_member).toBe(true);

  const cookies = await context.cookies();
  const sessao = cookies.filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
  expect(sessao.length).toBeGreaterThan(0);
  for (const cookie of sessao) {
    expect(cookie.httpOnly, cookie.name).toBe(true);
    expect(cookie.sameSite, cookie.name).toBe('Lax');
    // D-25: persistente (nunca -1, que morre ao fechar o navegador) e por pelo menos 399 dias.
    expect(cookie.expires, cookie.name).toBeGreaterThan(
      Date.now() / 1000 + QUATROCENTOS_DIAS_MENOS_UM,
    );
  }

  expect(await page.evaluate(() => document.cookie)).not.toContain('sb-');
  for (const cookie of cookies) {
    expect(decodificar(cookie.value), cookie.name).not.toContain('provider_token');
  }
});

for (const tema of TEMAS) {
  test(`/entrar sem violação do axe no tema ${tema}`, async ({ page }) => {
    await comTema(page, tema);
    await page.goto('/entrar');
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto('/entrar?erro=falha');
    // O Next também põe um `role="alert"` vazio (anunciador de rotas): filtra pela caixa de erro.
    await expect(page.getByRole('alert').filter({ hasText: 'Não deu para entrar' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
}
