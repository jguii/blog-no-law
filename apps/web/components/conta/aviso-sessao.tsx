'use client';

import { useState } from 'react';
import { useSessao } from '@/components/conta/menu-conta';
import { CloseIcon } from '@/components/icons';
import { Card } from '@/components/ui/card';
import type { AvisoWeb, SessaoWeb } from '@/lib/sessao';

export type TextoDoAviso = {
  texto: string;
  // Link do convite (D-24); só existe no aviso de não-membro com convite configurado.
  link: { href: string; rotulo: string } | null;
  // Aviso de falha (`role="alert"`); os demais são `role="status"`.
  alerta: boolean;
};

const NAO_MEMBRO =
  'Você entrou, mas ainda não é reconhecido como membro do clã. Se é do clã, peça o cargo';

const PAPEL_ADMIN = 'Pronto, você entrou como admin do blog.';

function simples(texto: string): TextoDoAviso {
  return { texto, link: null, alerta: false };
}

// Frases da UI-SPEC (Copywriting, "Avisos de sessão"). O tipo do aviso é dito pelo texto, sem cor nova.
// O texto vem sempre do código: o cookie só escolhe o tipo (T-03-39).
export function textoDoAviso(aviso: AvisoWeb, sessao: SessaoWeb | null): TextoDoAviso | null {
  void sessao;
  switch (aviso.tipo) {
    case 'membro':
      return simples(
        'Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!',
      );
    case 'papel-admin':
      return simples(`${PAPEL_ADMIN} O painel de Papéis fica no menu da sua conta.`);
    case 'papel-moderador':
      return simples('Pronto, você entrou como moderador do blog.');
    case 'nao-membro':
      return aviso.convite
        ? {
            texto: `${NAO_MEMBRO} no Discord.`,
            link: { href: aviso.convite, rotulo: 'Abrir o servidor do clã no Discord' },
            alerta: false,
          }
        : simples(`${NAO_MEMBRO} a um admin no Discord.`);
    case 'discord-fora':
      return {
        texto:
          'Você entrou, mas o Discord não respondeu e não deu para conferir os seus cargos agora. Por enquanto você pode ler tudo; a gente confere de novo no próximo login e uma vez por dia.',
        link: null,
        alerta: true,
      };
    case 'saiu':
      return simples('Você saiu deste aparelho. Até a próxima!');
    case 'rebaixou':
      return simples(
        'Você não é mais admin. Se foi engano, peça a outro admin para devolver o papel.',
      );
  }
}

// Aviso de uso único sob o header (S3). Lê o mesmo `useSessao()` do header (uma chamada por página); o
// cookie já foi apagado pelo servidor, então fechar só esconde no estado local.
export function AvisoSessao() {
  const sessao = useSessao();
  const [fechado, setFechado] = useState(false);
  const conteudo = sessao?.aviso ? textoDoAviso(sessao.aviso, sessao) : null;
  if (!conteudo || fechado) return null;

  return (
    <Card
      role={conteudo.alerta ? 'alert' : 'status'}
      data-testid="aviso-sessao"
      className="mx-auto mt-4 flex w-[calc(100%-2rem)] max-w-[760px] items-start gap-4 p-4 md:p-6"
    >
      <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {conteudo.texto}
        {conteudo.link ? (
          <>
            {' '}
            <a
              href={conteudo.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold underline"
            >
              {conteudo.link.rotulo}
            </a>
          </>
        ) : null}
      </p>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => setFechado(true)}
        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-accent"
      >
        <CloseIcon />
      </button>
    </Card>
  );
}
