import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sessaoVerificada = vi.fn();
const redirect = vi.fn((destino: string) => {
  throw new Error(`REDIRECT:${destino}`);
});

vi.mock('next/navigation', () => ({ usePathname: () => '/entrar', redirect }));
vi.mock('@/lib/supabase/server', () => ({ sessaoVerificada }));

const { default: EntrarPage, metadata } = await import('./page');

async function render(params: { erro?: string; next?: string } = {}) {
  return renderToStaticMarkup(await EntrarPage({ searchParams: Promise.resolve(params) }));
}

const FRASES = {
  cancelado: 'Você cancelou a entrada no Discord. Quando quiser, é só tentar de novo.',
  falha:
    'Não deu para entrar agora: o Discord ou o nosso servidor não respondeu. Tente de novo em alguns minutos.',
  sessao: 'A sua sessão expirou. Entre de novo para continuar de onde parou.',
  limite: 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.',
} as const;

beforeEach(() => {
  sessaoVerificada.mockReset();
  sessaoVerificada.mockResolvedValue(null);
  redirect.mockClear();
});

describe('página /entrar', () => {
  it('tem um h1 "Entrar" e o parágrafo da UI-SPEC', async () => {
    const html = await render();
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Entrar<\/h1>/);
    expect(html).toContain(
      'Para ler o blog não precisa entrar. A conta serve para o clã publicar e, em breve, para todo mundo comentar e reagir.',
    );
  });

  it('tem o botão da variante pagina com o next recebido', async () => {
    const html = await render({ next: '/sobre' });
    expect(html).toContain('data-testid="botao-entrar"');
    expect(html).toContain('href="/entrar/iniciar?next=%2Fsobre"');
    expect(html).toContain('Entrar com Discord');
  });

  it('tem a nota de privacidade com link para /privacidade', async () => {
    const html = await render();
    expect(html).toContain(
      'O blog usa do Discord só o seu ID, o @, o apelido, o avatar e os cargos no servidor do clã. Saiba mais na ',
    );
    expect(html).toMatch(/<a[^>]*href="\/privacidade"[^>]*>Privacidade<\/a>\./);
  });

  it('não é indexada', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toBe('Entrar');
  });

  it.each(Object.entries(FRASES))(
    '?erro=%s mostra o alerta com a frase exata',
    async (erro, frase) => {
      const html = await render({ erro });
      expect(html).toMatch(/<div[^>]*role="alert"[^>]*>/);
      expect(html).toContain(frase);
      expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('data-testid="botao-entrar"'));
    },
  );

  it('?erro desconhecido ou ausente não mostra bloco', async () => {
    expect(await render({ erro: 'xyz' })).not.toContain('role="alert"');
    expect(await render()).not.toContain('role="alert"');
  });

  it('com sessão válida redireciona para o next seguro ou para /', async () => {
    sessaoVerificada.mockResolvedValue({ sub: 'u', token: 't' });
    await expect(render({ next: '/sobre' })).rejects.toThrow('REDIRECT:/sobre');
    await expect(render({ next: '//outro.site' })).rejects.toThrow('REDIRECT:/');
    await expect(render()).rejects.toThrow('REDIRECT:/');
  });
});
