import { describe, expect, it } from 'vitest';
import {
  ERRO_GENERICO,
  confirmacaoDe,
  estadoDaPublicacao,
  formatarData,
  formatarDataHora,
  hrefPessoas,
  lerFiltros,
  linhaDoCargo,
  mensagemErro,
  mensagemResultado,
  mensagemSincronizacao,
  nomeDoPapel,
  origemPermitida,
  rotuloCargoDoCla,
  rotuloPapel,
  rotuloPublicacao,
  textoBloqueioIndisponivel,
  textoContagem,
  textoUltimaConferencia,
  textoUnicoAdmin,
} from './admin';

const NOME = 'Zeca da Silva';

describe('rótulos da lista (UI-SPEC "Valores")', () => {
  it('rotuloPapel: selo para admin e moderador, texto para o resto', () => {
    expect(rotuloPapel({ papel: 'admin', membro: true })).toBe('Admin');
    expect(rotuloPapel({ papel: 'moderator', membro: false })).toBe('Moderador');
    expect(rotuloPapel({ papel: 'none', membro: true })).toBe('Membro');
    expect(rotuloPapel({ papel: 'none', membro: false })).toBe('Usuário comum');
  });

  it('nomeDoPapel: minúsculas, para o meio da frase', () => {
    expect(nomeDoPapel('admin')).toBe('admin');
    expect(nomeDoPapel('moderator')).toBe('moderador');
  });

  it('rotuloCargoDoCla: Tem, Não tem e Ainda não conferido', () => {
    expect(rotuloCargoDoCla({ conferido: true, membro: true })).toBe('Tem');
    expect(rotuloCargoDoCla({ conferido: true, membro: false })).toBe('Não tem');
    expect(rotuloCargoDoCla({ conferido: false, membro: false })).toBe('Ainda não conferido');
  });

  it('rotuloPublicacao: Liberada, Bloqueada e Sem permissão', () => {
    expect(rotuloPublicacao('liberada')).toBe('Liberada');
    expect(rotuloPublicacao('bloqueada')).toBe('Bloqueada');
    expect(rotuloPublicacao('sem_permissao')).toBe('Sem permissão');
  });

  it('textoContagem: uma pessoa, várias e com filtro', () => {
    expect(textoContagem(1, 1)).toBe('1 pessoa');
    expect(textoContagem(7, 7)).toBe('7 pessoas');
    expect(textoContagem(3, 12)).toBe('3 de 12 pessoas');
    expect(textoContagem(0, 5)).toBe('0 de 5 pessoas');
  });

  it('textoUltimaConferencia: "Nunca" sem data e a data curta no fuso do clã', () => {
    expect(textoUltimaConferencia(null)).toBe('Nunca');
    expect(textoUltimaConferencia('2026-12-04T18:42:00.000Z')).toBe('4 dez. 2026, 15:42');
  });
});

describe('datas (America/Sao_Paulo)', () => {
  it('formatarDataHora usa o fuso do clã e 24 horas', () => {
    expect(formatarDataHora('2026-12-04T18:42:00.000Z')).toBe('4 dez. 2026, 15:42');
    expect(formatarDataHora('2026-12-04T02:05:00.000Z')).toBe('3 dez. 2026, 23:05');
  });

  it('formatarData: só o dia', () => {
    expect(formatarData('2026-12-04T18:42:00.000Z')).toBe('4 dez. 2026');
  });
});

describe('textos do diálogo Gerenciar', () => {
  it('linhaDoCargo: tem, não tem e ainda não conferido', () => {
    const quando = '2026-12-04T18:42:00.000Z';
    expect(linhaDoCargo({ conferido: true, membro: true, ultimaConferencia: quando })).toBe(
      'Tem o cargo do clã · conferido em 4 dez. 2026',
    );
    expect(linhaDoCargo({ conferido: true, membro: false, ultimaConferencia: quando })).toBe(
      'Não tem o cargo do clã · conferido em 4 dez. 2026',
    );
    expect(linhaDoCargo({ conferido: false, membro: false, ultimaConferencia: null })).toBe(
      'Cargo do clã ainda não conferido',
    );
  });

  it('estadoDaPublicacao: as quatro frases de estado', () => {
    expect(estadoDaPublicacao({ papel: 'none', publicacao: 'liberada' })).toBe(
      'Liberada pelo cargo do clã',
    );
    expect(estadoDaPublicacao({ papel: 'moderator', publicacao: 'liberada' })).toBe(
      'Liberada pelo papel de moderador',
    );
    expect(estadoDaPublicacao({ papel: 'admin', publicacao: 'liberada' })).toBe(
      'Liberada pelo papel de admin',
    );
    expect(estadoDaPublicacao({ papel: 'none', publicacao: 'bloqueada' })).toBe(
      'Bloqueada pelo admin',
    );
    expect(estadoDaPublicacao({ papel: 'none', publicacao: 'sem_permissao' })).toBe(
      'Sem permissão: não tem o cargo do clã',
    );
  });

  it('textoBloqueioIndisponivel (D-08)', () => {
    expect(textoBloqueioIndisponivel('moderator')).toBe(
      'Para bloquear a publicação, primeiro tire o papel de moderador.',
    );
    expect(textoBloqueioIndisponivel('admin')).toBe(
      'Para bloquear a publicação, primeiro tire o papel de admin.',
    );
  });

  it('textoUnicoAdmin: outra pessoa e você (D-10)', () => {
    expect(textoUnicoAdmin(NOME, false)).toBe(
      `${NOME} é o único admin. Torne outra pessoa admin antes de tirar este papel.`,
    );
    expect(textoUnicoAdmin(NOME, true)).toBe(
      'Você é o único admin. Torne outra pessoa admin antes de deixar o papel.',
    );
  });
});

describe('confirmacaoDe: as linhas da tabela "Destructive confirmation"', () => {
  const comum = { nome: NOME, papel: 'none', membro: true } as const;

  it('tornar moderador', () => {
    expect(confirmacaoDe({ tipo: 'papel', para: 'moderator' }, comum, { souEu: false })).toEqual({
      titulo: `Tornar ${NOME} moderador?`,
      texto: `${NOME} vai poder publicar mesmo sem o cargo do clã e recebe as ferramentas de moderação quando elas chegarem.`,
      botao: 'Sim, tornar moderador',
      estilo: 'primary',
    });
  });

  it('tornar admin (de comum ou de moderador)', () => {
    const esperado = {
      titulo: `Tornar ${NOME} admin?`,
      texto: 'Admin muda o papel de qualquer pessoa, inclusive o seu, e escolhe as insígnias.',
      botao: 'Sim, tornar admin',
      estilo: 'primary',
    };
    expect(confirmacaoDe({ tipo: 'papel', para: 'admin' }, comum, { souEu: false })).toEqual(
      esperado,
    );
    expect(
      confirmacaoDe(
        { tipo: 'papel', para: 'admin' },
        { nome: NOME, papel: 'moderator', membro: false },
        { souEu: false },
      ),
    ).toEqual(esperado);
  });

  it('admin para moderador (outra pessoa)', () => {
    expect(
      confirmacaoDe(
        { tipo: 'papel', para: 'moderator' },
        { nome: NOME, papel: 'admin', membro: true },
        { souEu: false },
      ),
    ).toEqual({
      titulo: `Trocar ${NOME} de admin para moderador?`,
      texto: `${NOME} perde o acesso a este painel e continua podendo publicar.`,
      botao: 'Sim, trocar para moderador',
      estilo: 'destructive',
    });
  });

  it('tirar o papel de quem tem o cargo do clã', () => {
    expect(
      confirmacaoDe(
        { tipo: 'papel', para: 'none' },
        { nome: NOME, papel: 'moderator', membro: true },
        { souEu: false },
      ),
    ).toEqual({
      titulo: `Tirar o papel de moderador de ${NOME}?`,
      texto: `${NOME} volta a ser membro e continua publicando pelo cargo do clã.`,
      botao: 'Sim, tirar o papel',
      estilo: 'destructive',
    });
  });

  it('tirar o papel de quem não tem o cargo do clã', () => {
    expect(
      confirmacaoDe(
        { tipo: 'papel', para: 'none' },
        { nome: NOME, papel: 'admin', membro: false },
        { souEu: false },
      ),
    ).toEqual({
      titulo: `Tirar o papel de admin de ${NOME}?`,
      texto: `${NOME} não tem o cargo do clã e volta a ser usuário comum: lê o blog, mas não publica.`,
      botao: 'Sim, tirar o papel',
      estilo: 'destructive',
    });
  });

  it('rebaixar a si mesmo (D-10)', () => {
    const esperado = {
      titulo: 'Deixar de ser admin?',
      texto:
        'Você perde o acesso a este painel assim que confirmar. Só outro admin consegue devolver o papel.',
      botao: 'Sim, deixar de ser admin',
      estilo: 'destructive',
    };
    const eu = { nome: NOME, papel: 'admin', membro: true } as const;
    expect(confirmacaoDe({ tipo: 'papel', para: 'none' }, eu, { souEu: true })).toEqual(esperado);
    expect(confirmacaoDe({ tipo: 'papel', para: 'moderator' }, eu, { souEu: true })).toEqual(
      esperado,
    );
  });

  it('bloquear e desbloquear a publicação (D-08)', () => {
    expect(confirmacaoDe({ tipo: 'publicacao', bloquear: true }, comum, { souEu: false })).toEqual({
      titulo: `Bloquear a publicação de ${NOME}?`,
      texto: `${NOME} continua entrando e lendo o blog, mas não publica até você desbloquear, mesmo com o cargo do clã. A mudança fica no histórico.`,
      botao: 'Sim, bloquear',
      estilo: 'destructive',
    });
    expect(confirmacaoDe({ tipo: 'publicacao', bloquear: false }, comum, { souEu: false })).toEqual(
      {
        titulo: `Desbloquear a publicação de ${NOME}?`,
        texto: `${NOME} volta a publicar se tiver o cargo do clã.`,
        botao: 'Sim, desbloquear',
        estilo: 'primary',
      },
    );
  });
});

describe('mensagemResultado: as 6 frases de resultado', () => {
  it('papel', () => {
    expect(
      mensagemResultado({ tipo: 'papel', para: 'moderator' }, { nome: NOME, papel: 'none' }),
    ).toBe(`${NOME} agora é moderador.`);
    expect(mensagemResultado({ tipo: 'papel', para: 'admin' }, { nome: NOME, papel: 'none' })).toBe(
      `${NOME} agora é admin.`,
    );
    expect(
      mensagemResultado({ tipo: 'papel', para: 'moderator' }, { nome: NOME, papel: 'admin' }),
    ).toBe(`${NOME} agora é moderador, não mais admin.`);
    expect(
      mensagemResultado({ tipo: 'papel', para: 'none' }, { nome: NOME, papel: 'moderator' }),
    ).toBe(`${NOME} não tem mais o papel de moderador.`);
    expect(mensagemResultado({ tipo: 'papel', para: 'none' }, { nome: NOME, papel: 'admin' })).toBe(
      `${NOME} não tem mais o papel de admin.`,
    );
  });

  it('publicação', () => {
    expect(
      mensagemResultado({ tipo: 'publicacao', bloquear: true }, { nome: NOME, papel: 'none' }),
    ).toBe(`A publicação de ${NOME} foi bloqueada.`);
    expect(
      mensagemResultado({ tipo: 'publicacao', bloquear: false }, { nome: NOME, papel: 'none' }),
    ).toBe(`A publicação de ${NOME} foi desbloqueada.`);
  });
});

describe('mensagemErro', () => {
  const GENERICA =
    'Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando (leva até um minuto).';

  it('último admin (409, corrida) cita a pessoa', () => {
    expect(mensagemErro(409, 'ultimo_admin', NOME)).toBe(
      `Não deu: ${NOME} é o único admin agora. Torne outra pessoa admin antes.`,
    );
  });

  it('qualquer outro erro é a falha genérica', () => {
    expect(mensagemErro(409, 'bloqueio_indisponivel', NOME)).toBe(GENERICA);
    expect(mensagemErro(500, undefined, NOME)).toBe(GENERICA);
    expect(mensagemErro(undefined, undefined, NOME)).toBe(GENERICA);
    expect(mensagemErro(409, undefined, NOME)).toBe(GENERICA);
  });
});

describe('origemPermitida (T-03-48)', () => {
  const site = new URL('https://blog.example');

  it('aceita só a origem do SITE_URL', () => {
    expect(origemPermitida('https://blog.example', site)).toBe(true);
    expect(origemPermitida('https://evil.example', site)).toBe(false);
    expect(origemPermitida('http://blog.example', site)).toBe(false);
    expect(origemPermitida(null, site)).toBe(false);
  });
});

describe('lerFiltros: q, papel e página da URL, sempre válidos antes de chamar a API (T-03-72)', () => {
  it('sem parâmetros: busca vazia, todos os papéis, página 1', () => {
    expect(lerFiltros({})).toEqual({ q: '', papel: 'todos', pagina: 1 });
  });

  it('lê q, papel e página e apara os espaços da busca', () => {
    expect(lerFiltros({ q: '  zeca ', papel: 'moderator', pagina: '3' })).toEqual({
      q: 'zeca',
      papel: 'moderator',
      pagina: 3,
    });
  });

  it('papel fora do enum volta para todos', () => {
    expect(lerFiltros({ papel: 'root' }).papel).toBe('todos');
    expect(lerFiltros({ papel: '' }).papel).toBe('todos');
  });

  it.each(['0', '-2', 'abc', '1.5', ''])('página inválida (%s) volta para 1', (pagina) => {
    expect(lerFiltros({ pagina }).pagina).toBe(1);
  });

  it('página absurda é limitada, para a API nunca receber um deslocamento gigante', () => {
    expect(lerFiltros({ pagina: '99999999999' }).pagina).toBeLessThanOrEqual(100_000);
  });

  it('busca com mais de 64 caracteres é cortada em 64', () => {
    expect(lerFiltros({ q: 'a'.repeat(200) }).q).toHaveLength(64);
  });

  it('parâmetro repetido vale o primeiro', () => {
    expect(
      lerFiltros({ q: ['ana', 'bia'], papel: ['admin', 'comum'], pagina: ['2', '5'] }),
    ).toEqual({ q: 'ana', papel: 'admin', pagina: 2 });
  });
});

describe('hrefPessoas: o endereço de uma página da lista mantendo os filtros', () => {
  it('sem filtro nem página extra, é só a rota do painel', () => {
    expect(hrefPessoas({ q: '', papel: 'todos', pagina: 1 })).toBe('/admin/papeis');
  });

  it('página 2 mantém q e papel', () => {
    expect(hrefPessoas({ q: 'zeta', papel: 'comum', pagina: 1 }, 2)).toBe(
      '/admin/papeis?q=zeta&papel=comum&pagina=2',
    );
  });

  it('a página 1 não aparece na URL', () => {
    expect(hrefPessoas({ q: 'zeta', papel: 'todos', pagina: 4 }, 1)).toBe('/admin/papeis?q=zeta');
  });

  it('escapa o que a pessoa digitou (espaço, & e @)', () => {
    expect(hrefPessoas({ q: 'a b&c@', papel: 'todos', pagina: 1 }, 2)).toBe(
      '/admin/papeis?q=a+b%26c%40&pagina=2',
    );
  });

  it('sem a página pedida, usa a dos filtros', () => {
    expect(hrefPessoas({ q: '', papel: 'admin', pagina: 3 })).toBe(
      '/admin/papeis?papel=admin&pagina=3',
    );
  });
});

describe('mensagemSincronizacao: as respostas do Ressincronizar (D-02, D-04)', () => {
  const ok = { status: 'ok', total: 2, conferidos: 2, falhas: 0, cargos: 2 } as const;

  it('ok: quantos perfis e cargos foram conferidos', () => {
    expect(mensagemSincronizacao({ ok: true, resultado: ok })).toEqual({
      texto: 'Pronto: 2 perfis e 2 cargos conferidos com o Discord.',
      alerta: false,
    });
  });

  it('ok no singular não diz "1 perfis" nem "1 cargos"', () => {
    const resultado = { ...ok, total: 1, conferidos: 1, cargos: 1 };
    expect(mensagemSincronizacao({ ok: true, resultado }).texto).toBe(
      'Pronto: 1 perfil e 1 cargo conferidos com o Discord.',
    );
  });

  it('ok sem cargo nenhum lido continua dizendo a verdade', () => {
    const resultado = { ...ok, cargos: 0 };
    expect(mensagemSincronizacao({ ok: true, resultado }).texto).toBe(
      'Pronto: 2 perfis e 0 cargos conferidos com o Discord.',
    );
  });

  it('parcial: quantos foram conferidos, quantos não responderam e que ficaram como estavam', () => {
    const resultado = { status: 'parcial', total: 5, conferidos: 3, falhas: 2, cargos: 4 } as const;
    expect(mensagemSincronizacao({ ok: true, resultado })).toEqual({
      texto:
        'Conferidos 3 de 5 perfis. O Discord não respondeu para 2; essas pessoas ficaram como estavam.',
      alerta: false,
    });
  });

  it('falhou: ninguém ganhou nem perdeu permissão, como alerta', () => {
    const resultado = { status: 'falhou', total: 5, conferidos: 0, falhas: 5, cargos: 0 } as const;
    expect(mensagemSincronizacao({ ok: true, resultado })).toEqual({
      texto:
        'O Discord não respondeu. Ninguém ganhou nem perdeu permissão. Tente de novo em alguns minutos.',
      alerta: true,
    });
  });

  it('409 sincronizacao_recente pede para esperar um minuto, sem ser alerta', () => {
    expect(
      mensagemSincronizacao({ ok: false, status: 409, codigo: 'sincronizacao_recente' }),
    ).toEqual({
      texto: 'Uma ressincronização acabou de rodar. Espere um minuto para pedir outra.',
      alerta: false,
    });
  });

  it('prazo esgotado, rede, 429 e 5xx viram a falha genérica da confirmação, como alerta', () => {
    for (const entrada of [
      { ok: false },
      { ok: false, status: 429 },
      { ok: false, status: 500 },
      { ok: false, status: 409, codigo: 'ultimo_admin' },
    ] as const) {
      expect(mensagemSincronizacao(entrada)).toEqual({ texto: ERRO_GENERICO, alerta: true });
    }
  });
});
