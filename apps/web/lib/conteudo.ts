// Textos das páginas institucionais (Sobre o clã, Regras, Política de Privacidade).
// Ficam num lugar só para o autor revisar com calma. São strings puras: as páginas
// (plano 02-06) renderizam como texto pelo JSX, nunca como HTML, então aqui não entra
// marcação, link, menção, convite do Discord nem contato pessoal (o teste vigia isso).
// O Sobre é o texto que o autor escreveu (substitui o provisório da D-12); a história
// completa do clã continua podendo crescer depois.

export type Secao = {
  titulo: string;
  itens?: readonly string[];
  paragrafos?: readonly string[];
};

export type GrupoDeRegras = {
  titulo: string;
  regras: readonly string[];
};

export const SOBRE: { titulo: 'Sobre o clã'; paragrafos: readonly string[] } = {
  titulo: 'Sobre o clã',
  paragrafos: [
    'A No Law nasceu em 2017, no GTA San Andreas Multiplayer (SA-MP) no servidor Cidade Vida Real (CVR).',
    'Em nossa jornada tivemos alguns fins de ciclos e reinícios e até hoje o clã resiste.',
  ],
};

// Regras do clã no Discord, adaptadas ao blog e ao tom da D-13/D-11: agrupadas por tema
// (cada título vira um h2) e uma regra por item (vira um item da lista numerada).
// Se um dia ficar sem grupos, a página volta à versão provisória (REGRAS_PROVISORIAS).
export const REGRAS: {
  titulo: 'Regras';
  introducao: readonly string[];
  grupos: readonly GrupoDeRegras[];
} = {
  titulo: 'Regras',
  introducao: [
    'A ideia da No Law é simples: reunir o pessoal, fazer amizades e zoar.',
    'Pra isso funcionar, o respeito entre todos é o que mais importa, e valeu a quem ajuda a manter o clã bacana.',
  ],
  grupos: [
    {
      titulo: 'Respeito vem primeiro',
      regras: ['Respeite todo mundo: o respeito entre todos é o que mais importa aqui.'],
    },
    {
      titulo: 'Preconceito e piadas',
      regras: [
        'Não aceitamos nenhum tipo de preconceito, como racismo, homofobia ou xenofobia.',
        'Também não toleramos piadas de cunho sexual.',
        'Não importa se a intenção era fazer uma “brincadeira”: esse tipo de atitude não tem lugar aqui.',
        'Quem fizer isso é banido do clã e do nosso Discord.',
      ],
    },
    {
      titulo: 'Desentendimentos e brigas',
      regras: [
        'Se tiver algum problema ou desentendimento com alguém, resolvam na conversa e com calma.',
        'Não permitimos brigas no chat: mensagens desse tipo serão apagadas.',
        'Lembrem-se: é apenas SA-MP. Vamos manter o ambiente amigável para todo mundo jogar de boa!',
      ],
    },
  ],
};

// Verdadeiro enquanto não há grupo de regras: a página mostra a versão mínima.
export const REGRAS_PROVISORIAS: boolean = REGRAS.grupos.length === 0;

// O que o site guarda e por quê, no texto aprovado pelo autor (D-28). Não afirma "não coleta"
// nem "não compartilha": a hospedagem registra endereço de acesso e há serviços de terceiros.
// O e-mail da conta do Discord existe no serviço de login (D-27), então o texto diz onde ele fica.
// O item dos avisos de erro só vale enquanto o Sentry seguir sem dados do usuário
// (guarda em scripts/privacidade-guard.test.mjs).
export const PRIVACIDADE: {
  titulo: 'Política de Privacidade';
  abertura: string;
  secoes: readonly Secao[];
  fecho: readonly string[];
} = {
  titulo: 'Política de Privacidade',
  abertura:
    'Este site é o espaço do clã No Law para guardar e mostrar a nossa história. Para ler, não precisa entrar. Para entrar, o site usa a sua conta do Discord.',
  secoes: [
    {
      titulo: 'O que o site guarda',
      itens: [
        'A sua escolha de tema (claro ou escuro), salva no seu próprio navegador para a próxima visita.',
        'Se você entrar, a sua sessão, salva no seu navegador para você não precisar entrar de novo a cada visita. Ela vale até você sair.',
        'Se você entrar, estes dados do seu Discord: o ID da conta, o seu @, o nome que aparece no servidor do clã, o seu avatar e os cargos que você tem lá.',
        'Registros técnicos da hospedagem, como data, hora e endereço de acesso, usados para manter o site no ar e investigar problemas.',
        'Avisos automáticos de erro, sem dados pessoais, para a gente corrigir o que quebrar.',
      ],
    },
    {
      titulo: 'Para que serve o login',
      itens: [
        'Mostrar quem você é no blog: nome, avatar e as insígnias dos seus cargos.',
        'Saber se você é do clã. Um bot do clã confere os seus cargos no servidor quando você entra e uma vez por dia. Só quem tem o cargo do clã publica.',
        'Guardar quem mudou o papel de quem no blog, para os admins acompanharem.',
      ],
    },
    {
      titulo: 'O que fica público',
      paragrafos: [
        'Membros, moderadores e admins têm um perfil no blog com nome, avatar, @, as insígnias escolhidas pelos admins e desde quando estão no blog. Quem entrou, mas não é do clã, não tem página pública.',
      ],
    },
    {
      titulo: 'O que o site não faz',
      paragrafos: [
        'Não vende os seus dados e não usa nada disso para propaganda. Não lê as suas mensagens nem vê de quais outros servidores você participa. O e-mail da sua conta do Discord, quando existe, fica só no serviço de login: não aparece no blog e não é usado para nada. Os serviços que o site usa (hospedagem, login e aviso de erros) recebem só o necessário para funcionar.',
      ],
    },
    {
      titulo: 'Seus dados, sua escolha',
      paragrafos: [
        'Você pode sair quando quiser pelo menu da sua conta. Para apagar os seus dados do blog, peça a um admin do clã.',
      ],
    },
  ],
  fecho: ['Dúvidas sobre os seus dados? Fale com um admin do clã.'],
};
