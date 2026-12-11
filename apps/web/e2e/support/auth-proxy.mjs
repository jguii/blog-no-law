// Proxy de prefixo do E2E de auth (D-29, 03-03): o supabase-js sempre fala com `<SUPABASE_URL>/auth/v1`,
// mas o GoTrue puro serve na raiz. Este proxy troca só o prefixo `/auth/v1` e encaminha em streaming;
// método, corpo, query e cabeçalhos passam iguais e o `Location` da resposta volta sem reescrita.
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const PREFIXO = '/auth/v1';

export async function criarProxyAuth({ port = 54321, host = '127.0.0.1', alvo }) {
  const destino = new URL(alvo);

  const servidor = http.createServer((req, res) => {
    if (req.url === '/__proxy/saude') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
      return;
    }
    if (!req.url.startsWith(PREFIXO)) {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"erro":"fora do prefixo /auth/v1"}');
      return;
    }
    const caminho = req.url.slice(PREFIXO.length) || '/';
    const saida = http.request(
      {
        host: destino.hostname,
        port: destino.port,
        method: req.method,
        path: caminho.startsWith('/') ? caminho : `/${caminho}`,
        headers: { ...req.headers, host: destino.host },
      },
      (resposta) => {
        res.writeHead(resposta.statusCode ?? 502, resposta.headers);
        resposta.pipe(res);
      },
    );
    saida.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
      res.end('{"erro":"GoTrue indisponível"}');
    });
    req.pipe(saida);
  });

  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(port, host, resolve);
  });
  const { port: portaReal } = servidor.address();

  return {
    url: `http://${host}:${portaReal}`,
    fechar: () =>
      new Promise((resolve) => {
        servidor.closeAllConnections?.();
        servidor.close(() => resolve());
      }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const proxy = await criarProxyAuth({
    port: Number(process.env.PORT ?? 54321),
    host: process.env.HOST ?? '127.0.0.1',
    alvo: process.env.ALVO ?? 'http://127.0.0.1:9999',
  });
  console.log(`Proxy /auth/v1 em ${proxy.url}`);
  const encerrar = () => proxy.fechar().then(() => process.exit(0));
  process.on('SIGTERM', encerrar);
  process.on('SIGINT', encerrar);
}
