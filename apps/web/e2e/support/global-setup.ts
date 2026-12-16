// Falha cedo e com mensagem clara quando o harness de auth (03-03, D-29) não está no ar.
const VERIFICACOES = [
  'http://127.0.0.1:9876/__control/saude',
  'http://127.0.0.1:54321/auth/v1/health',
];

async function responde(url: string): Promise<boolean> {
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    return resposta.ok;
  } catch {
    return false;
  }
}

export default async function globalSetup(): Promise<void> {
  const resultados = await Promise.all(VERIFICACOES.map(responde));
  if (resultados.some((ok) => !ok)) {
    throw new Error('Harness de auth fora do ar: rode apps/web/e2e/support/gotrue.sh up');
  }
}
