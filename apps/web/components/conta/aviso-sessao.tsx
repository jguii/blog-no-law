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

// Frases da UI-SPEC (Copywriting, "Avisos de sessão"). O tipo do aviso é dito pelo texto, sem cor nova.
export function textoDoAviso(aviso: AvisoWeb, sessao: SessaoWeb | null): TextoDoAviso | null {
  void sessao;
  if (aviso.tipo === 'membro') {
    return {
      texto: 'Pronto, você entrou e foi reconhecido como membro do clã. Boas-vindas ao blog!',
      link: null,
      alerta: false,
    };
  }
  return null;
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
