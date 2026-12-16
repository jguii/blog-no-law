import { expect, test, type Page } from '@playwright/test';
import { fecharBanco, historicoDe, resetIdentidade } from './support/db';
import {
  BOOTSTRAP_ID,
  CARGO_MEMBRO_ID,
  novoUsuario,
  resetDiscordFalso,
  type UsuarioFalso,
} from './support/discord';
import { entrarComo } from './support/login';

// @e2e de docs/bdd/papeis.feature.md (seção "Tela do painel de papéis"). GoTrue real e Discord falso
// (03-03). O admin é o do bootstrap (BOOTSTRAP_ADMIN_DISCORD_IDS); os specs entram em sequência no mesmo
// navegador, limpando os cookies entre uma pessoa e outra, como o `perfil.spec.ts`.

const NOME_ADMIN = 'Ana Admin';
const NOME_MEMBRO = 'Marcos Membro';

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

function membro(): UsuarioFalso {
  return novoUsuario({
    username: 'marcos',
    globalName: NOME_MEMBRO,
    membro: { cargos: [CARGO_MEMBRO_ID] },
  });
}

// O membro precisa existir no banco antes de o admin abrir o painel: entra, sai (cookies) e o admin entra.
async function prepararAdminEMembro(page: Page, quemEntra: UsuarioFalso, quemAdmin: UsuarioFalso) {
  await entrarComo(page, quemEntra);
  await page.context().clearCookies();
  await entrarComo(page, quemAdmin);
}

async function tornarModeradorPeloPainel(page: Page, nome: string) {
  await page.goto('/admin/papeis');
  await page.getByRole('button', { name: `Gerenciar ${nome}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await page.getByTestId('confirmar-mudanca').click();
  await expect(dialogo).toBeHidden();
}

test('@e2e Admin torna um membro moderador com confirmação', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());

  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Seções do painel' });
  await expect(nav.getByRole('link', { name: 'Pessoas' })).toHaveAttribute('aria-current', 'page');
  const lista = page.getByTestId('painel-pessoas');
  await expect(lista.getByTestId('linha-pessoa')).toHaveCount(2);
  await expect(lista.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO })).toBeVisible();

  await page.getByRole('button', { name: `Gerenciar ${NOME_MEMBRO}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('group', { name: 'Papel no blog' })).toBeVisible();
  // "Membro" nunca é opção (D-07): só três radios e nenhum começa por "Membro".
  await expect(dialogo.getByRole('radio')).toHaveCount(3);
  await expect(dialogo.getByRole('radio', { name: /^Membro/ })).toHaveCount(0);
  await expect(dialogo.getByRole('radio', { name: /^Sem papel extra/ })).toBeVisible();
  await expect(dialogo.getByRole('radio', { name: /^Admin/ })).toBeVisible();

  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(
    dialogo.getByRole('heading', { name: `Tornar ${NOME_MEMBRO} moderador?` }),
  ).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Voltar' })).toBeFocused();
  const confirmar = page.getByTestId('confirmar-mudanca');
  await expect(confirmar).toHaveText('Sim, tornar moderador');
  await confirmar.click();

  await expect(dialogo).toBeHidden();
  const linha = page.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO });
  await expect(linha.getByText('Moderador', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'agora é moderador' })).toHaveText(
    `${NOME_MEMBRO} agora é moderador.`,
  );

  const historico = await historicoDe(quemEntra.id);
  expect(historico).toContainEqual(
    expect.objectContaining({ kind: 'role', from_value: 'none', to_value: 'moderator' }),
  );
});

test('@e2e Quem não é admin recebe a página não encontrada', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());

  // Contraprova: o admin vê o painel. Promove o membro a moderador para a terceira parte do cenário.
  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
  await tornarModeradorPeloPainel(page, NOME_MEMBRO);

  const naoEncontrada = async () => {
    const resposta = await page.goto('/admin/papeis');
    expect(resposta?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
    ).toBeVisible();
    const html = await resposta!.text();
    expect(html).not.toContain('Seções do painel');
    expect(html).not.toMatch(/Papéis/);
  };

  // Visitante.
  await page.context().clearCookies();
  await naoEncontrada();

  // Moderador recém-promovido (entra de novo, já com o papel).
  await entrarComo(page, quemEntra);
  await naoEncontrada();
  await expect(page.getByRole('navigation', { name: 'Seções do painel' })).toHaveCount(0);
});

test('@e2e Membro comum também recebe a página não encontrada', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();

  await page.context().clearCookies();
  await entrarComo(page, quemEntra);
  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Página não encontrada' }),
  ).toBeVisible();
  expect(await resposta!.text()).not.toMatch(/Papéis|Seções do painel/);
});
