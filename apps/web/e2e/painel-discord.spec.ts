import { expect, test, type Page } from '@playwright/test';
import { comTema, expectNoAxeViolations, TEMAS } from './helpers';
import {
  criarHistorico,
  criarPessoas,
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
  type CargoDoServidor,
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
    { timeout: 20_000 },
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

// ── Plano 03-25: backstops E12 (muitos cargos) e E14 (320px), estado vazio (D-15) e axe das duas abas ──────

// 13 cargos de 100 caracteres: os pares são uma palavra só (o pior caso, sem ponto de quebra) e os ímpares
// têm espaços. O 13º é o cargo que dá "membro", para a marca aparecer no meio da lista.
function nomeDeCargo(i: number): string {
  if (i % 2 === 0) return `Cargo${i}`.padEnd(100, 'W');
  return `Cargo ${i} de nome longo para o servidor do clã `.padEnd(100, 'abcdefghi ').slice(0, 100);
}

const IDS_CARGOS = Array.from({ length: 13 }, (_, i) =>
  i === 12 ? CARGO_MEMBRO_ID : `6000000000000003${String(i).padStart(2, '0')}`,
);

function cargosLongosNoDiscord(): CargoDoServidor[] {
  return IDS_CARGOS.map((id, i) => ({
    id,
    name: nomeDeCargo(i),
    colors: { primary_color: i % 3 === 0 ? 0xf1c40f : 0x5865f2 },
    position: 40 - i,
    managed: false,
  }));
}

function cargosLongosNoBanco() {
  return IDS_CARGOS.map((id, i) => ({
    id,
    nome: nomeDeCargo(i),
    cor: i % 3 === 0 ? 0xf1c40f : 0x5865f2,
    posicao: 40 - i,
    visivel: false,
  }));
}

function navegacao(page: Page) {
  return page.getByRole('navigation', { name: 'Seções do painel' });
}

test('@e2e Com 13 cargos de nome longo o botão do topo salva o mesmo formulário que o de baixo (E12)', async ({
  page,
}) => {
  await definirCargosDoServidor(cargosLongosNoDiscord());
  await entrarComo(page, admin(), { next: '/admin/papeis' });
  await page.getByTestId('ressincronizar').click();
  await expect(page.getByText(/^Pronto: .* 13 cargos conferidos com o Discord\.$/)).toBeVisible();

  await navegacao(page).getByRole('link', { name: 'Insígnias' }).click();
  const lista = page.getByTestId('lista-insignias');
  await expect(lista.getByRole('listitem')).toHaveCount(13);
  // Os 100 caracteres do nome chegam inteiros à tela (texto, nunca HTML).
  await expect(lista).toContainText(nomeDeCargo(0));

  // Com dois botões a frase de resultado também sai nos dois lugares (uma cópia só é lida pelo leitor de tela).
  const salvou = page
    .getByRole('status')
    .filter({ hasText: 'Insígnias salvas. Os perfis já mostram a escolha nova.' });

  // Dois botões: o de cima antes da lista e o de baixo depois dela.
  const salvar = page.getByRole('button', { name: 'Salvar insígnias' });
  await expect(salvar).toHaveCount(2);
  const [caixaTopo, caixaLista, caixaFim] = await Promise.all([
    salvar.first().boundingBox(),
    lista.boundingBox(),
    salvar.last().boundingBox(),
  ]);
  expect(caixaTopo!.y + caixaTopo!.height).toBeLessThanOrEqual(caixaLista!.y);
  expect(caixaFim!.y).toBeGreaterThanOrEqual(caixaLista!.y + caixaLista!.height);

  // Marca dois cargos e salva pelo botão do topo, sem rolar até o fim da lista.
  await page.getByRole('checkbox', { name: `Mostrar ${nomeDeCargo(2)} como insígnia` }).check();
  await page.getByRole('checkbox', { name: `Mostrar ${nomeDeCargo(11)} como insígnia` }).check();
  await salvar.first().click();
  await expect(salvou).toBeVisible();
  await page.reload();
  await expect(lista.getByRole('checkbox', { checked: true })).toHaveCount(2);

  // O botão de baixo envia o mesmo formulário: mais uma caixa, salva por ele, e ficam as três gravadas.
  await page.getByRole('checkbox', { name: `Mostrar ${nomeDeCargo(5)} como insígnia` }).check();
  await page.getByRole('button', { name: 'Salvar insígnias' }).last().click();
  await expect(salvou).toBeVisible();
  await page.reload();
  await expect(lista.getByRole('checkbox', { checked: true })).toHaveCount(3);
});

// O que passa da área do conteúdo do card fica cortado (o Card tem overflow-hidden): além da rolagem da
// página, mede o lado direito de cada elemento do painel contra o limite do conteúdo do card.
async function medirPainel(page: Page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Seções do painel"]') as HTMLElement;
    const conteudo = nav.parentElement as HTMLElement;
    const estilo = getComputedStyle(conteudo);
    const limite = conteudo.getBoundingClientRect().right - parseFloat(estilo.paddingRight) + 0.5;
    let maior = 0;
    for (const el of conteudo.querySelectorAll('*')) {
      const caixa = el.getBoundingClientRect();
      if (caixa.width > 0 && caixa.height > 0) maior = Math.max(maior, caixa.right);
    }
    const pilulas = [...nav.querySelectorAll('a')].map((a) => {
      const caixa = a.getBoundingClientRect();
      return { texto: a.textContent, topo: Math.round(caixa.top), direita: caixa.right };
    });
    return {
      maior,
      limite,
      pilulas,
      rolagemDaPagina: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

// Um login só: o limite de `POST /me/sessao` é 20 por minuto e o admin é sempre o mesmo `sub`.
test('@e2e Backstop E14: em 320px as três pílulas e as três abas cabem sem rolagem lateral nos dois temas', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const ana = admin();
  await entrarComo(page, ana, { next: '/admin/papeis' });
  await gravarCargosNoBanco(cargosLongosNoBanco());
  await criarHistorico(ana.id, 5);
  await criarPessoas(2, { prefixo: 'zeta' });
  await page.setViewportSize({ width: 320, height: 640 });

  for (const tema of TEMAS) {
    await comTema(page, tema);
    for (const [href, rotulo] of [
      ['/admin/papeis', 'Pessoas'],
      ['/admin/papeis/insignias', 'Insígnias'],
      ['/admin/papeis/historico', 'Histórico'],
    ] as const) {
      await page.goto(href);
      await expect(navegacao(page).getByRole('link', { name: rotulo })).toHaveAttribute(
        'aria-current',
        'page',
      );
      const medida = await medirPainel(page);
      expect(medida.pilulas.map((p) => p.texto)).toEqual(['Pessoas', 'Insígnias', 'Histórico']);
      for (const pilula of medida.pilulas) {
        expect(pilula.direita, `${pilula.texto} em ${href} (${tema})`).toBeLessThanOrEqual(
          medida.limite,
        );
      }
      expect(medida.maior, `${href} (${tema})`).toBeLessThanOrEqual(medida.limite);
      // Em 320px as pílulas não cabem numa linha só: quebram para a linha de baixo, sem rolagem lateral.
      expect(new Set(medida.pilulas.map((p) => p.topo)).size, `${href} (${tema})`).toBeGreaterThan(
        1,
      );
      expect(medida.rolagemDaPagina, `${href} (${tema})`).toBeLessThanOrEqual(0);
    }
  }
});

test('@e2e Sem cargo lido a aba Insígnias diz "Nenhum cargo ainda"; com cargos, Insígnias e Histórico passam no axe nos dois temas em 1280px e 390px', async ({
  page,
}) => {
  // 12 passadas do axe (2 temas, 2 larguras, 3 telas), cerca de 1,5 s cada, mais as navegações.
  test.setTimeout(150_000);
  const ana = admin();
  await entrarComo(page, ana, { next: '/admin/papeis' });
  await criarHistorico(ana.id, 5);

  // Estado vazio (D-15): sem formulário e com o caminho para Ressincronizar.
  await page.goto('/admin/papeis/insignias');
  await expect(page.getByRole('heading', { level: 3, name: 'Nenhum cargo ainda' })).toBeVisible();
  await expect(
    page.getByText(
      'O bot ainda não leu os cargos do servidor. Use Ressincronizar para buscar agora.',
    ),
  ).toBeVisible();
  await expect(page.getByTestId('lista-insignias')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Salvar insígnias' })).toHaveCount(0);
  await expect(page.getByTestId('ressincronizar')).toBeVisible();

  async function passarAxe(rota: string, pronta: () => ReturnType<Page['locator']>) {
    for (const tema of TEMAS) {
      await comTema(page, tema);
      for (const largura of [1280, 390]) {
        await page.setViewportSize({ width: largura, height: 844 });
        await page.goto(rota);
        await expect(pronta()).toBeVisible();
        await expectNoAxeViolations(page);
      }
    }
  }
  await passarAxe('/admin/papeis/insignias', () =>
    page.getByRole('heading', { level: 3, name: 'Nenhum cargo ainda' }),
  );

  // Com 13 cargos (dois botões "Salvar insígnias", nomes de 100 caracteres) e com o histórico.
  await gravarCargosNoBanco(cargosLongosNoBanco());
  await passarAxe('/admin/papeis/insignias', () => page.getByTestId('lista-insignias'));
  await passarAxe('/admin/papeis/historico', () => page.getByTestId('historico-papeis'));
});
