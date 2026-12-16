// Carregando a aba (E12, E13). O card, o título e a navegação são do layout, que já está na tela quando esta
// casca aparece ao trocar de aba: aqui vai só o aviso, sem um segundo card (mesmo padrão do `loading.tsx` do painel).
export default function CarregandoAba() {
  return (
    <div role="status" className="text-body text-muted-foreground">
      Carregando…
    </div>
  );
}
