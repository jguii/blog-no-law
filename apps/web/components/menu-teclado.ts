// Esc só vale quando o foco está dentro do contêiner do menu (faixa): com o foco em outro ponto
// da página, ele não fecha o painel nem leva o foco de volta ao botão (IN-02). Módulo próprio para o
// `mobile-menu` e o `menu-conta` não dependerem um do outro (importação circular).
export function escapeClosesMenu(key: string, root: Element | null, active: Node | null): boolean {
  return key === 'Escape' && root !== null && active !== null && root.contains(active);
}
