import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TIPOS_AVISO } from '@/lib/aviso';
import { AvisoSessao, textoDoAviso } from './aviso-sessao';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const CONVITE = 'https://discord.gg/convite-e2e';

describe('textoDoAviso: copy da UI-SPEC (S3)', () => {
  it('membro no primeiro login', () => {
    expect(textoDoAviso({ tipo: 'membro', convite: null }, null)).toEqual({
      texto: 'Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!',
      link: null,
      alerta: false,
    });
  });

  it('admin ganha a dica do painel de Papéis; moderador não', () => {
    expect(textoDoAviso({ tipo: 'papel-admin', convite: null }, null)?.texto).toBe(
      'Pronto, você entrou como admin do blog. O painel de Papéis fica no menu da sua conta.',
    );
    expect(textoDoAviso({ tipo: 'papel-moderador', convite: null }, null)?.texto).toBe(
      'Pronto, você entrou como moderador do blog.',
    );
  });

  it('não-membro com convite traz o link para o servidor do clã', () => {
    const r = textoDoAviso({ tipo: 'nao-membro', convite: CONVITE }, null);
    expect(r?.texto).toBe(
      'Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo no Discord.',
    );
    expect(r?.link).toEqual({ href: CONVITE, rotulo: 'Abrir o servidor do clã no Discord' });
    expect(r?.alerta).toBe(false);
  });

  it('não-membro sem convite manda pedir o cargo a um admin, sem link', () => {
    const r = textoDoAviso({ tipo: 'nao-membro', convite: null }, null);
    expect(r?.texto).toBe(
      'Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo a um admin no Discord.',
    );
    expect(r?.link).toBeNull();
  });

  it('Discord fora é o único alerta', () => {
    const r = textoDoAviso({ tipo: 'discord-fora', convite: null }, null);
    expect(r?.texto).toBe(
      'Você entrou, mas o Discord não respondeu e não deu para conferir os seus cargos agora. Por enquanto você pode ler tudo; a gente confere de novo no próximo login e uma vez por dia.',
    );
    expect(r?.alerta).toBe(true);
    const alertas = TIPOS_AVISO.filter(
      (tipo) => textoDoAviso({ tipo, convite: null }, null)?.alerta,
    );
    expect(alertas).toEqual(['discord-fora']);
  });

  it('saiu e rebaixou', () => {
    expect(textoDoAviso({ tipo: 'saiu', convite: null }, null)?.texto).toBe(
      'Você saiu deste aparelho. Até a próxima!',
    );
    expect(textoDoAviso({ tipo: 'rebaixou', convite: null }, null)?.texto).toBe(
      'Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel.',
    );
  });

  it('todo tipo da lista fechada tem texto', () => {
    for (const tipo of TIPOS_AVISO) {
      expect(textoDoAviso({ tipo, convite: null }, null), tipo).not.toBeNull();
    }
  });
});

describe('AvisoSessao', () => {
  it('não renderiza nada enquanto a sessão não chegou (o layout é estático)', () => {
    expect(renderToStaticMarkup(<AvisoSessao />)).toBe('');
  });
});
