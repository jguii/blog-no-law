import { describe, expect, it } from 'vitest';
import { PRIVACIDADE, REGRAS, REGRAS_PROVISORIAS, SOBRE } from './conteudo';

// Reúne toda string de um export (títulos, parágrafos, itens), para a varredura
// não esquecer nenhum campo que o autor venha a acrescentar.
function coletarTextos(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor];
  if (Array.isArray(valor)) return valor.flatMap(coletarTextos);
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(coletarTextos);
  return [];
}

// Lista de textos numa linha só: a mensagem de falha do relatório fica de uma linha.
function umaLinha(textos: readonly string[] | undefined): string {
  return (textos ?? []).join(' | ');
}

const TODOS = [...coletarTextos(SOBRE), ...coletarTextos(REGRAS), ...coletarTextos(PRIVACIDADE)];

const PROIBIDOS: ReadonlyArray<readonly [string, RegExp]> = [
  ['sigla da lei de dados', /lgpd/i],
  ['a palavra "lei"', /\blei\b/i],
  ['a palavra "cookie"', /cookie/i],
  ['afirmação "não coleta"', /não coleta/i],
  ['afirmação "não compartilha"', /não compartilha/i],
  ['marcação HTML', /</],
  ['link http', /http/i],
  ['link www.', /www\./i],
  ['convite do Discord', /discord\.gg/i],
  ['menção (@algo)', /@\p{L}/u],
  ['e-mail', /[^\s@]+@[^\s@]+\.[^\s@]+/],
  ['telefone (8 ou mais dígitos)', /(?:\d[\s().-]*){8,}/],
];

describe('textos das páginas institucionais', () => {
  it('Sobre: os parágrafos são exatamente o texto do autor (sem "chega em breve")', () => {
    expect(SOBRE.titulo).toBe('Sobre o clã');
    expect(SOBRE.paragrafos.join(' ')).toBe(
      'A No Law nasceu em 2017, no GTA San Andreas Multiplayer (SA-MP) no servidor Cidade Vida Real (CVR). Em nossa jornada tivemos alguns fins de ciclos e reinícios e até hoje o clã resiste.',
    );
    expect(SOBRE.paragrafos.join(' ')).not.toContain('chega em breve');
  });

  it('Sobre: cita 2017 e SA-MP', () => {
    const texto = SOBRE.paragrafos.join(' ');
    expect(texto).toContain('2017');
    expect(texto).toContain('SA-MP');
  });

  it('Regras: a adaptação do Discord tem 3 grupos e 8 regras e deixa de ser provisória', () => {
    expect(REGRAS.titulo).toBe('Regras');
    expect(REGRAS.grupos.map((g) => g.regras.length).join(',')).toBe('1,4,3');
    expect(REGRAS_PROVISORIAS).toBe(false);
  });

  it('Regras: a introdução tem uma ou duas frases', () => {
    expect(REGRAS.introducao.length).toBeGreaterThanOrEqual(1);
    expect(REGRAS.introducao.length).toBeLessThanOrEqual(2);
  });

  it('Regras: todo grupo tem título e toda regra tem texto', () => {
    const vazios = REGRAS.grupos.flatMap((g) => [g.titulo, ...g.regras]).filter((t) => !t.trim());
    expect(vazios).toHaveLength(0);
  });

  it('Regras: o sentido das regras do Discord se mantém (D-13)', () => {
    const texto = coletarTextos(REGRAS).join(' ').toLowerCase();
    const ideias = [
      'respeito',
      'preconceito',
      'racismo',
      'homofobia',
      'xenofobia',
      'sexual',
      'brincadeira',
      'banido',
      'discord',
      'conversa',
      'calma',
      'brigas',
      'apagadas',
      'sa-mp',
    ];
    expect(ideias.filter((ideia) => !texto.includes(ideia)).join(',')).toBe('');
  });

  it('Regras: sem grupos, a página cai na versão provisória', () => {
    expect(REGRAS_PROVISORIAS).toBe(REGRAS.grupos.length === 0);
  });

  it('Privacidade: abertura e fecho são os aprovados pelo autor (D-28)', () => {
    expect(PRIVACIDADE.titulo).toBe('Política de Privacidade');
    expect(PRIVACIDADE.abertura).toBe(
      'Este site é o espaço do clã No Law para guardar e mostrar a nossa história. Para ler, não precisa entrar. Para entrar, o site usa a sua conta do Discord.',
    );
    expect(PRIVACIDADE.fecho).toEqual(['Dúvidas sobre os seus dados? Fale com um admin do clã.']);
  });

  it('Privacidade: as cinco seções vêm na ordem aprovada', () => {
    expect(PRIVACIDADE.secoes.map((s) => s.titulo)).toEqual([
      'O que o site guarda',
      'Para que serve o login',
      'O que fica público',
      'O que o site não faz',
      'Seus dados, sua escolha',
    ]);
  });

  it('Privacidade: "O que o site guarda" lista cinco itens', () => {
    const guarda = PRIVACIDADE.secoes.find((s) => s.titulo === 'O que o site guarda');
    expect(umaLinha(guarda?.itens)).toBe(
      umaLinha([
        'A sua escolha de tema (claro ou escuro), salva no seu próprio navegador para a próxima visita.',
        'Se você entrar, a sua sessão, salva no seu navegador para você não precisar entrar de novo a cada visita. Ela vale até você sair.',
        'Se você entrar, estes dados do seu Discord: o ID da conta, o seu @, o nome que aparece no servidor do clã, o seu avatar e os cargos que você tem lá.',
        'Registros técnicos da hospedagem, como data, hora e endereço de acesso, usados para manter o site no ar e investigar problemas.',
        'Avisos automáticos de erro, sem dados pessoais, para a gente corrigir o que quebrar.',
      ]),
    );
  });

  it('Privacidade: "Para que serve o login" lista três itens', () => {
    const login = PRIVACIDADE.secoes.find((s) => s.titulo === 'Para que serve o login');
    expect(umaLinha(login?.itens)).toBe(
      umaLinha([
        'Mostrar quem você é no blog: nome, avatar e as insígnias dos seus cargos.',
        'Saber se você é do clã. Um bot do clã confere os seus cargos no servidor quando você entra e uma vez por dia. Só quem tem o cargo do clã publica.',
        'Guardar quem mudou o papel de quem no blog, para os admins acompanharem.',
      ]),
    );
  });

  it('Privacidade: "O que fica público" diz quem tem página pública', () => {
    const publico = PRIVACIDADE.secoes.find((s) => s.titulo === 'O que fica público');
    expect(umaLinha(publico?.paragrafos)).toBe(
      'Membros, moderadores e admins têm um perfil no blog com nome, avatar, @, as insígnias escolhidas pelos admins e desde quando estão no blog. Quem entrou, mas não é do clã, não tem página pública.',
    );
  });

  it('Privacidade: "O que o site não faz" diz onde o e-mail fica (D-27)', () => {
    const naoFaz = PRIVACIDADE.secoes.find((s) => s.titulo === 'O que o site não faz');
    expect(umaLinha(naoFaz?.paragrafos)).toBe(
      'Não vende os seus dados e não usa nada disso para propaganda. Não lê as suas mensagens nem vê de quais outros servidores você participa. O e-mail da sua conta do Discord, quando existe, fica só no serviço de login: não aparece no blog e não é usado para nada. Os serviços que o site usa (hospedagem, login e aviso de erros) recebem só o necessário para funcionar.',
    );
  });

  it('Privacidade: "Seus dados, sua escolha" manda pedir a remoção a um admin', () => {
    const escolha = PRIVACIDADE.secoes.find((s) => s.titulo === 'Seus dados, sua escolha');
    expect(umaLinha(escolha?.paragrafos)).toBe(
      'Você pode sair quando quiser pelo menu da sua conta. Para apagar os seus dados do blog, peça a um admin do clã.',
    );
  });

  it('Privacidade: cita o que o login usa do Discord', () => {
    const texto = coletarTextos(PRIVACIDADE).join(' ').toLowerCase();
    for (const palavra of ['discord', 'id', 'avatar', 'cargos', 'admin']) {
      expect(texto).toContain(palavra);
    }
  });

  it('Privacidade: sai o texto da Fase 2', () => {
    const texto = coletarTextos(PRIVACIDADE).join(' ');
    expect(texto).not.toContain('Por enquanto ele não pede cadastro');
    expect(texto).not.toContain('Quando o login com o Discord chegar');
  });

  it('Privacidade: menciona navegador, hospedagem e erro', () => {
    const texto = coletarTextos(PRIVACIDADE).join(' ').toLowerCase();
    expect(texto).toContain('navegador');
    expect(texto).toContain('hospedagem');
    expect(texto).toContain('erro');
  });

  it('a varredura enxerga texto (não passa por vazio)', () => {
    expect(TODOS.length).toBeGreaterThan(10);
  });

  it.each(PROIBIDOS)('nenhum texto contém %s', (_nome, padrao) => {
    const achado = TODOS.find((texto) => padrao.test(texto));
    expect(achado).toBeUndefined();
  });
});
