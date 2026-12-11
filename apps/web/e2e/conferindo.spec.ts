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

test('@e2e Passou de um minuto: segue logado como estava e avisa que o Discord não respondeu', async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'o teto é o mesmo no celular; roda só no desktop');
  test.setTimeout(150_000);
  const usuario = novoUsuario({
    membro: { cargos: [CARGO_MEMBRO_ID] },
    modo: 'lento',
    atrasoMs: 70_000,
  });
  await clicarEntrar(page, usuario, '/regras');

  await page.waitForURL((url) => url.pathname === '/regras', { timeout: 100_000 });
  await expect(
    page.getByTestId('aviso-sessao').filter({ hasText: 'o Discord não respondeu' }),
  ).toBeVisible();
  // Nunca vira membro por ter passado do prazo (D-04).
  const perfil = await perfilPorDiscordId(usuario.id);
  expect(perfil?.clan_member ?? false).toBe(false);
  const sessao = (await context.cookies()).filter((c) => /^sb-.+-auth-token/.test(c.name));
  expect(sessao.length).toBeGreaterThan(0);
});

test('@e2e POST /api/sessao/conferir sem sessão volta para Entrar e recusa outra origem', async ({
  request,
  baseURL,
}) => {
  const origem = new URL(baseURL ?? '').origin;
  const semSessao = await request.post('/api/sessao/conferir', { headers: { origin: origem } });
  expect(semSessao.status()).toBe(200);
  expect(await semSessao.json()).toEqual({ destino: '/entrar?erro=sessao' });
  expect(semSessao.headers()['cache-control']).toContain('no-store');

  const deFora = await request.post('/api/sessao/conferir', {
    headers: { origin: 'https://evil.example' },
  });
  expect(deFora.status()).toBe(403);
  const semOrigem = await request.post('/api/sessao/conferir');
  expect(semOrigem.status()).toBe(403);
});

test('@e2e Páginas de conta e do painel saem com noindex; as públicas não', async ({ request }) => {
  const noindex = 'noindex, nofollow';
  for (const caminho of ['/entrar', '/entrar/conferindo']) {
    const resposta = await request.get(caminho);
    expect(resposta.status(), caminho).toBe(200);
    expect(resposta.headers()['x-robots-tag'], caminho).toBe(noindex);
  }
  const painel = await request.get('/admin/papeis');
  expect(painel.status()).toBe(404);
  expect(painel.headers()['x-robots-tag']).toBe(noindex);
  const publica = await request.get('/sobre');
  expect(publica.headers()['x-robots-tag']).toBeUndefined();
});
