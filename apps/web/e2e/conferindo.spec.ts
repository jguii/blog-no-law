import { expect, test } from '@playwright/test';
import { fecharBanco, perfilPorDiscordId, resetIdentidade } from './support/db';
import {
  CARGO_MEMBRO_ID,
  novoUsuario,
  proximoLogin,
  registrarUsuario,
  resetDiscordFalso,
  type UsuarioFalso,
} from './support/discord';

// @e2e de docs/bdd/login.feature.md (03-12). O GoTrue é real e o Discord é falso (03-03): o modo `lento`
// faz a conferência passar dos 8 s do callback e leva a pessoa à tela de espera.

test.beforeEach(async () => {
  await resetIdentidade();
  await resetDiscordFalso();
});

test.afterAll(async () => {
  await fecharBanco();
});

// Como `entrarComo`, mas sem esperar o destino: quem chama acompanha as telas pelo caminho.
async function clicarEntrar(
  page: import('@playwright/test').Page,
  usuario: UsuarioFalso,
  next: string,
) {
  await registrarUsuario(usuario);
  await proximoLogin(usuario.id);
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await page.getByRole('main').getByRole('link', { name: 'Entrar com Discord' }).click();
}

test('@e2e API acordando mostra a tela de espera e segue para o destino', async ({ page }) => {
  test.setTimeout(120_000);
  const usuario = novoUsuario({
    membro: { cargos: [CARGO_MEMBRO_ID] },
    modo: 'lento',
    atrasoMs: 9000,
  });
  await page.goto('/regras');
  await clicarEntrar(page, usuario, '/regras');

  await page.waitForURL((url) => url.pathname === '/entrar/conferindo', { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Entrando…' })).toBeVisible();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Conferindo os seus cargos no Discord. Se o servidor estiver acordando' }),
  ).toBeVisible();

  await page.waitForURL((url) => url.pathname === '/regras', { timeout: 90_000 });
  const perfil = await perfilPorDiscordId(usuario.id);
  expect(perfil?.clan_member).toBe(true);
  await expect(page.getByTestId('aviso-sessao')).toContainText('foi reconhecido como membro');
});
