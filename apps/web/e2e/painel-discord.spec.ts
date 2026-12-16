import { expect, test } from '@playwright/test';
import { fecharBanco, resetIdentidade } from './support/db';
import {
  BOOTSTRAP_ID,
  CARGO_MEMBRO_ID,
  definirCargosDoServidor,
  novoUsuario,
  registrarUsuario,
  resetDiscordFalso,
  type UsuarioFalso,
} from './support/discord';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/painel.feature.md (plano 03-15). GoTrue real e Discord falso (03-03). O admin é o do
// bootstrap, e o login dele aceita 20 por minuto (`POST /me/sessao`): por isso cada teste entra uma vez só.

const NOME_ADMIN = 'Ana Admin';
const NOME_MEMBRO = 'Marcos Membro';
const VETERANOS_ID = '600000000000000011';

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

test('@e2e Admin ressincroniza, escolhe uma insígnia e o perfil público passa a mostrá-la', async ({
  page,
}) => {
  await definirCargosDoServidor([
    {
      id: VETERANOS_ID,
      name: 'Veteranos',
      colors: { primary_color: 0xf1c40f },
      position: 8,
      managed: false,
    },
    {
      id: CARGO_MEMBRO_ID,
      name: 'Membros',
      colors: { primary_color: 0x3498db },
      position: 3,
      managed: false,
    },
  ]);
  const marcos = novoUsuario({
    username: 'marcos',
    globalName: NOME_MEMBRO,
    membro: { cargos: [CARGO_MEMBRO_ID, VETERANOS_ID] },
  });
  await entrarComo(page, marcos);
  await page.context().clearCookies();
  const ana = admin();
  await entrarComo(page, ana, { next: '/admin/papeis' });

  // O Discord falso demora um pouco para responder, para o "Ressincronizando…" ficar na tela o bastante.
  await registrarUsuario({ ...ana, modo: 'lento', atrasoMs: 700 });
  await registrarUsuario({ ...marcos, modo: 'lento', atrasoMs: 700 });

  await expect(page.getByText('Ainda não houve conferência geral.')).toBeVisible();
  const ressincronizar = page.getByTestId('ressincronizar');
  await ressincronizar.click();
  await expect(ressincronizar).toHaveText('Ressincronizando…');
  await expect(
    page.getByText('Pronto: 2 perfis e 2 cargos conferidos com o Discord.'),
  ).toBeVisible();
  await expect(ressincronizar).toHaveText('Ressincronizar');
  await expect(page.getByText(/^Última conferência geral com o Discord: /)).toBeVisible();
  await expect(page.getByText('Ainda não houve conferência geral.')).toHaveCount(0);

  // Aba Insígnias: cargos na ordem da hierarquia do Discord, todos desmarcados (D-15).
  const nav = page.getByRole('navigation', { name: 'Seções do painel' });
  await nav.getByRole('link', { name: 'Insígnias' }).click();
  await expect(nav.getByRole('link', { name: 'Insígnias' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Insígnias do Discord' })).toBeVisible();
  const cargos = page.getByTestId('lista-insignias').getByRole('listitem');
  await expect(cargos).toHaveCount(2);
  await expect(cargos.nth(0)).toContainText('Veteranos');
  await expect(cargos.nth(1)).toContainText('Membros');
  await expect(cargos.nth(1)).toContainText('Dá o papel de membro');
  await expect(cargos.getByRole('checkbox', { checked: true })).toHaveCount(0);

  // Marca "Veteranos" e salva; o POST da Server Action é atrasado para o "Salvando…" aparecer.
  await page.route('**/admin/papeis/insignias', async (rota) => {
    if (rota.request().headers()['next-action']) await new Promise((r) => setTimeout(r, 800));
    await rota.continue();
  });
  await page.getByRole('checkbox', { name: 'Mostrar Veteranos como insígnia' }).check();
  const salvar = page.getByRole('button', { name: /^Salvar insígnias|^Salvando/ });
  await salvar.click();
  await expect(salvar).toHaveText('Salvando…');
  await expect(
    page.getByText('Insígnias salvas. Os perfis já mostram a escolha nova.'),
  ).toBeVisible();
  await page.unroute('**/admin/papeis/insignias');

  // O visitante abre o perfil do membro e vê a escolha (AUTH-06).
  await page.context().clearCookies();
  await page.goto('/membros/@marcos');
  const insignias = page.getByTestId('perfil-insignias');
  await expect(insignias.getByText('Veteranos')).toBeVisible();
  await expect(insignias.getByText('Membros')).toHaveCount(0);
});
