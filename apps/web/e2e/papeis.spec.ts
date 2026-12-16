import { expect, test, type Page } from '@playwright/test';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
import { definirPapel, fecharBanco, historicoDe, resetIdentidade } from './support/db';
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

const DEGRADADO = 'http://127.0.0.1:3202';

// Abre o "Gerenciar" de uma pessoa e devolve o diálogo.
async function abrirGerenciar(page: Page, nome: string) {
  await page.getByRole('button', { name: `Gerenciar ${nome}` }).click();
  const dialogo = page.getByTestId('dialogo-gerenciar');
  await expect(dialogo).toBeVisible();
  return dialogo;
}

test('@e2e Admin bloqueia e desbloqueia a publicação de um membro', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');
  const linha = page.getByTestId('linha-pessoa').filter({ hasText: NOME_MEMBRO });
  await expect(linha.getByText('Liberada', { exact: true })).toBeVisible();

  let dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByText('Liberada pelo cargo do clã')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Bloquear publicação' }).click();
  await expect(
    dialogo.getByRole('heading', { name: `Bloquear a publicação de ${NOME_MEMBRO}?` }),
  ).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Voltar' })).toBeFocused();
  const confirmar = page.getByTestId('confirmar-mudanca');
  await expect(confirmar).toHaveText('Sim, bloquear');
  // Estilo destructive: contorno na cor de alerta.
  await expect(confirmar).toHaveClass(/border-destructive/);
  await confirmar.click();

  await expect(dialogo).toBeHidden();
  await expect(linha.getByText('Bloqueada', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'foi bloqueada' })).toHaveText(
    `A publicação de ${NOME_MEMBRO} foi bloqueada.`,
  );
  await expect(page.getByRole('button', { name: `Gerenciar ${NOME_MEMBRO}` })).toBeFocused();

  dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByText('Bloqueada pelo admin')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Desbloquear publicação' }).click();
  await expect(page.getByTestId('confirmar-mudanca')).toHaveText('Sim, desbloquear');
  await page.getByTestId('confirmar-mudanca').click();

  await expect(dialogo).toBeHidden();
  await expect(linha.getByText('Liberada', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'foi desbloqueada' })).toHaveText(
    `A publicação de ${NOME_MEMBRO} foi desbloqueada.`,
  );

  const bloqueios = (await historicoDe(quemEntra.id)).filter((h) => h.kind === 'publish_block');
  expect(bloqueios.map((h) => h.to_value)).toHaveLength(2);
});

test('@e2e Bloqueio indisponível para moderador', async ({ page }) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await definirPapel(quemEntra.id, 'moderator');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await expect(dialogo.getByRole('button', { name: 'Bloquear publicação' })).toBeDisabled();
  await expect(
    dialogo.getByText('Para bloquear a publicação, primeiro tire o papel de moderador.'),
  ).toBeVisible();
});

test('@e2e Único admin não consegue se rebaixar', async ({ page }) => {
  await entrarComo(page, admin());
  await page.goto('/admin/papeis');
  await expect(page.getByTestId('linha-pessoa')).toHaveCount(1);
  await expect(page.getByTestId('linha-pessoa')).toContainText('(você)');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await expect(dialogo.getByRole('radio', { name: /^Sem papel extra/ })).toBeDisabled();
  await expect(dialogo.getByRole('radio', { name: /^Moderador/ })).toBeDisabled();
  await expect(dialogo.getByRole('radio', { name: /^Admin/ })).toBeEnabled();
  await expect(dialogo.getByRole('note')).toContainText(
    'Você é o único admin. Torne outra pessoa admin antes de deixar o papel.',
  );
  await expect(dialogo.getByRole('button', { name: 'Mudar papel' })).toBeDisabled();
});

test('@e2e Admin rebaixa a si mesmo e sai do painel', async ({ page }) => {
  const outro = membro();
  await prepararAdminEMembro(page, outro, admin());
  await definirPapel(outro.id, 'admin');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await dialogo.getByRole('radio', { name: /^Sem papel extra/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();
  await expect(page.getByTestId('confirmar-mudanca')).toHaveText('Sim, deixar de ser admin');
  await page.getByTestId('confirmar-mudanca').click();

  await page.waitForURL((url) => url.pathname === '/');
  await expect(
    page.getByText(
      'Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel.',
    ),
  ).toBeVisible();

  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(404);
});

test('@e2e Corrida do último admin mostra o erro e mantém o admin', async ({ page }) => {
  const outro = membro();
  await prepararAdminEMembro(page, outro, admin());
  await definirPapel(outro.id, 'admin');
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_ADMIN);
  await dialogo.getByRole('radio', { name: /^Sem papel extra/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();

  // Antes de A confirmar, B perde o papel direto no banco: A passa a ser o único admin.
  await definirPapel(outro.id, 'none');
  await page.getByTestId('confirmar-mudanca').click();

  await expect(
    dialogo
      .getByRole('alert')
      .filter({
        hasText: `Não deu: ${NOME_ADMIN} é o único admin agora. Torne outra pessoa admin antes.`,
      }),
  ).toBeVisible();
  await expect(dialogo.getByRole('heading', { name: 'Deixar de ser admin?' })).toBeVisible();
  const resposta = await page.goto('/admin/papeis');
  expect(resposta?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toBeVisible();
});

test('@e2e Sessão expirada leva para Entrar e a mudança não acontece', async ({
  page,
  context,
}) => {
  const quemEntra = membro();
  await prepararAdminEMembro(page, quemEntra, admin());
  await page.goto('/admin/papeis');

  const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await expect(page.getByTestId('confirmar-mudanca')).toBeVisible();

  await context.clearCookies();
  await page.getByTestId('confirmar-mudanca').click();

  await page.waitForURL((url) => url.pathname === '/entrar');
  expect(new URL(page.url()).searchParams.get('erro')).toBe('sessao');
  expect(new URL(page.url()).searchParams.get('next')).toBe('/admin/papeis');
  await expect(page.getByText('A sua sessão expirou.')).toBeVisible();
  expect((await historicoDe(quemEntra.id)).filter((h) => h.kind === 'role')).toHaveLength(0);
});

test('@e2e Com a API fora o admin vê o erro do painel e nunca o conteúdo', async ({ page }) => {
  await entrarComo(page, admin());

  // Os cookies valem nas duas portas do 127.0.0.1; o web em 3202 aponta para uma API fechada.
  await page.goto(`${DEGRADADO}/admin/papeis`);
  await expect(
    page.getByText(
      'Não deu para carregar o painel agora. A API pode estar acordando; recarregue em um minuto.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Recarregar' })).toBeVisible();
  await expect(page.getByTestId('painel-pessoas')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Seções do painel' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Papéis' })).toHaveCount(0);
});

for (const tema of TEMAS) {
  test(`@e2e Painel e diálogo sem violação do axe no tema ${tema}`, async ({ page }) => {
    await comTema(page, tema);
    const quemEntra = membro();
    await prepararAdminEMembro(page, quemEntra, admin());
    await page.goto('/admin/papeis');
    await expect(page.getByTestId('painel-pessoas')).toBeVisible();
    await expectNoAxeViolations(page);

    const dialogo = await abrirGerenciar(page, NOME_MEMBRO);
    await expectNoAxeViolations(page);
    await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
    await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
    await expect(page.getByTestId('confirmar-mudanca')).toBeVisible();
    await expectNoAxeViolations(page);
  });
}
