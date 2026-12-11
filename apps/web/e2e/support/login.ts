import type { Page } from '@playwright/test';
import { proximoLogin, registrarUsuario, type UsuarioFalso } from './discord';

// Entra como o usuário do Discord falso (03-09): registra o usuário, marca-o como próximo login, abre
// `/entrar?next=…`, clica em "Entrar com Discord" e espera a volta ao destino.
export async function entrarComo(
  page: Page,
  usuario: UsuarioFalso,
  opcoes: { next?: string } = {},
): Promise<void> {
  const next = opcoes.next ?? '/';
  await registrarUsuario(usuario);
  await proximoLogin(usuario.id);
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  // O header também tem um "Entrar com Discord": o da página fica no <main>.
  await page.getByRole('main').getByRole('link', { name: 'Entrar com Discord' }).click();
  await page.waitForURL((url) => url.pathname === next);
}
