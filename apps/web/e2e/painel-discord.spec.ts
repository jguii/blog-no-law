import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers';
import {
  criarHistorico,
  fecharBanco,
  gravarCargosNoBanco,
  historicoDe,
  perfilPorDiscordId,
  limparHistorico,
  resetIdentidade,
} from './support/db';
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

// ── Task 2: histórico em frases, respostas do Ressincronizar e as marcas das insígnias ───────────────────

const ERRO_AO_SALVAR =
  'Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando (leva até um minuto).';

function membro(username: string, nome: string): UsuarioFalso {
  return novoUsuario({ username, globalName: nome, membro: { cargos: [CARGO_MEMBRO_ID] } });
}

async function abrirGerenciar(page: Page, nome: string) {
  await page.getByRole('button', { name: `Gerenciar ${nome}` }).click();
  return page.getByTestId('dialogo-gerenciar');
}

test('@e2e Histórico conta cada mudança, do mais novo ao mais velho, só para leitura', async ({
  page,
}) => {
  const paulo = membro('paulo', 'Paulo Promovido');
  const bia = membro('bia', 'Bia Bloqueada');
  const saulo = membro('saulo', 'Saulo Saiu');
  for (const pessoa of [paulo, bia, saulo]) {
    await entrarComo(page, pessoa);
    await page.context().clearCookies();
  }
  await entrarComo(page, admin(), { next: '/admin/papeis' });

  // O admin promove o Paulo e bloqueia a Bia pelo painel (03-14).
  let dialogo = await abrirGerenciar(page, 'Paulo Promovido');
  await dialogo.getByRole('radio', { name: /^Moderador/ }).check();
  await dialogo.getByRole('button', { name: 'Mudar papel' }).click();
  await page.getByTestId('confirmar-mudanca').click();
  await expect(dialogo).toBeHidden();
  dialogo = await abrirGerenciar(page, 'Bia Bloqueada');
  await dialogo.getByRole('button', { name: 'Bloquear publicação' }).click();
  await page.getByTestId('confirmar-mudanca').click();
  await expect(dialogo).toBeHidden();

  // O Saulo sai do servidor e o admin ressincroniza (AUTH-03).
  await registrarUsuario({ ...saulo, membro: undefined });
  await page.getByTestId('ressincronizar').click();
  await expect(page.getByText(/^Pronto: 4 perfis e 0 cargos conferidos/)).toBeVisible();
  expect((await perfilPorDiscordId(saulo.id))?.clan_member).toBe(false);

  await page
    .getByRole('navigation', { name: 'Seções do painel' })
    .getByRole('link', { name: 'Histórico' })
    .click();
  await expect(page).toHaveURL(/\/admin\/papeis\/historico$/);
  await expect(
    page.getByRole('navigation', { name: 'Seções do painel' }).getByRole('link', {
      name: 'Histórico',
    }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 2, name: 'Histórico de papéis' })).toBeVisible();

  const lista = page.getByTestId('historico-papeis');
  const itens = lista.getByRole('listitem');
  await expect(itens.first()).toBeVisible();
  const textos = await itens.allInnerTexts();
  const frases = [
    'Saulo Saiu deixou de ser membro (Conferência com o Discord).',
    'Ana Admin bloqueou a publicação de Bia Bloqueada.',
    'Ana Admin tornou Paulo Promovido moderador.',
    'Configuração inicial tornou Ana Admin admin.',
  ];
  const posicoes = frases.map((frase) => textos.findIndex((texto) => texto.includes(frase)));
  expect(posicoes, `frases ausentes em: ${textos.join(' | ')}`).not.toContain(-1);
  // Do mais novo ao mais velho: as posições crescem na ordem em que as frases estão escritas acima.
  expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
  // Quem entrou no clã também aparece, pela Conferência com o Discord.
  expect(textos.some((t) => t.includes('Paulo Promovido passou a ser membro'))).toBe(true);

  // A data fica numa linha própria, em `<time datetime>`, no fuso do clã; o avatar de 32px é de quem mudou.
  const hora = itens.first().locator('time');
  await expect(hora).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
  await expect(hora).toHaveText(/^\d{1,2} [a-zç]+\.? \d{4}, \d{2}:\d{2}$/);
  await expect(itens.first().locator('.size-8')).toHaveCount(1);

  // Só leitura (D-11): nenhum formulário, botão ou campo na seção.
  const secao = page.getByRole('region', { name: 'Histórico de papéis' });
  await expect(secao.locator('form, button, input, select, textarea')).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test('@e2e Discord fora não muda ninguém e a segunda ressincronização manda esperar', async ({
  page,
}) => {
  // Com o Discord fora o cliente do bot tenta de novo antes de desistir de cada perfil (03-18).
  test.setTimeout(120_000);
  const marcos = membro('marcos', NOME_MEMBRO);
  await entrarComo(page, marcos);
  await page.context().clearCookies();
  const ana = admin();
  await entrarComo(page, ana, { next: '/admin/papeis' });

  // Ninguém no Discord responde (D-04).
  await registrarUsuario({ ...ana, modo: 'fora' });
  await registrarUsuario({ ...marcos, modo: 'fora' });
  await page.getByTestId('ressincronizar').click();
  const alerta = page.getByRole('alert').filter({ hasText: 'O Discord não respondeu.' });
  await expect(alerta).toHaveText(
    'O Discord não respondeu. Ninguém ganhou nem perdeu permissão. Tente de novo em alguns minutos.',
    { timeout: 60_000 },
  );
  expect((await perfilPorDiscordId(marcos.id))?.clan_member).toBe(true);
  await expect(page.getByText('Ainda não houve conferência geral.')).toBeVisible();

  // Logo depois, outro pedido: a API manda esperar um minuto.
  await page.getByTestId('ressincronizar').click();
  await expect(
    page.getByText('Uma ressincronização acabou de rodar. Espere um minuto para pedir outra.'),
  ).toBeVisible();
  await expect(alerta).toHaveCount(0);
});

test('@e2e Histórico com mais de 50 mudanças mostra 50 e o "Ver mais antigas"', async ({
  page,
}) => {
  const ana = admin();
  await entrarComo(page, ana, { next: '/admin/papeis' });
  const antes = (await historicoDe(ana.id)).length;
  await criarHistorico(ana.id, 60);

  await page.goto('/admin/papeis/historico');
  const itens = page.getByTestId('historico-papeis').getByRole('listitem');
  await expect(itens).toHaveCount(50);
  await page.getByRole('link', { name: 'Ver mais antigas' }).click();
  await expect(page).toHaveURL(/\/admin\/papeis\/historico\?pagina=2$/);
  await expect(itens).toHaveCount(antes + 60 - 50);
  await expect(page.getByRole('link', { name: 'Ver mais antigas' })).toHaveCount(0);
});

test('@e2e Sem mudanças o histórico diz que nada mudou; marcas das insígnias e falha ao salvar', async ({
  page,
}) => {
  const AMARELOS = '600000000000000021';
  const AZUIS = '600000000000000022';
  const BOT = '600000000000000023';
  await gravarCargosNoBanco([
    { id: AMARELOS, nome: 'Amarelos', cor: 0xf1c40f, posicao: 9, visivel: false },
    { id: AZUIS, nome: 'Azuis', cor: 0x5865f2, posicao: 7, visivel: false },
    { id: BOT, nome: 'Bot Musical', cor: 0x2ecc71, posicao: 5, visivel: true, gerenciado: true },
    { id: CARGO_MEMBRO_ID, nome: 'Membros', cor: 0x3498db, posicao: 3, visivel: false },
  ]);
  // Admin que não está no servidor. O login grava a linha "Configuração inicial"; apagada, o histórico fica vazio.
  await entrarComo(
    page,
    novoUsuario({ id: BOOTSTRAP_ID, username: 'ana', globalName: NOME_ADMIN }),
    {
      next: '/admin/papeis',
    },
  );
  await limparHistorico();
  await page.goto('/admin/papeis/historico');

  await expect(page.getByRole('heading', { name: 'Nenhuma mudança ainda' })).toBeVisible();
  await expect(
    page.getByText('Quando alguém for promovido, rebaixado ou bloqueado, aparece aqui.'),
  ).toBeVisible();
  await expect(page.getByTestId('historico-papeis')).toHaveCount(0);

  // Insígnias: sem o cargo gerenciado, com as marcas só onde valem (D-15, D-16).
  await page.goto('/admin/papeis/insignias');
  const cargos = page.getByTestId('lista-insignias').getByRole('listitem');
  await expect(cargos).toHaveCount(3);
  await expect(page.getByText('Bot Musical')).toHaveCount(0);
  await expect(cargos.filter({ hasText: 'Amarelos' })).toContainText('Cor ajustada para leitura');
  await expect(cargos.filter({ hasText: 'Azuis' })).not.toContainText('Cor ajustada');
  await expect(cargos.filter({ hasText: 'Membros' })).toContainText('Dá o papel de membro');
  await expectNoAxeViolations(page);

  // Falha ao salvar: a frase genérica como alerta e a caixa continua marcada.
  const amarelos = page.getByRole('checkbox', { name: 'Mostrar Amarelos como insígnia' });
  await amarelos.check();
  await page.route('**/admin/papeis/insignias', async (rota) => {
    if (rota.request().headers()['next-action']) await rota.abort();
    else await rota.continue();
  });
  await page.getByRole('button', { name: 'Salvar insígnias' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Não deu para salvar' })).toHaveText(
    ERRO_AO_SALVAR,
  );
  await expect(amarelos).toBeChecked();
  await page.unroute('**/admin/papeis/insignias');

  // Tentar de novo funciona e a escolha fica gravada.
  await page.getByRole('button', { name: 'Salvar insígnias' }).click();
  await expect(
    page.getByText('Insígnias salvas. Os perfis já mostram a escolha nova.'),
  ).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'Não deu para salvar' })).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole('checkbox', { name: 'Mostrar Amarelos como insígnia' }),
  ).toBeChecked();
});
