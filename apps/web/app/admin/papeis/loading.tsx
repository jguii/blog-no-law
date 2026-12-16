// Carregando o painel (E9). O card, o título e a navegação são do layout, que já está na tela quando
// esta casca aparece (troca de aba ou de página da lista): aqui vai só o aviso, sem um segundo card.
export default function CarregandoPainel() {
  return (
    <div role="status" className="text-body text-muted-foreground">
      Carregando o painel…
    </div>
  );
}
