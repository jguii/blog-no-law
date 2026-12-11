import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const pasta = fileURLToPath(new URL('.', import.meta.url));
const modulos = readdirSync(pasta).filter(
  (nome) => nome.endsWith('.ts') && !nome.endsWith('.test.ts') && nome !== 'zod.ts',
);

// O Zod 4 testa `new Function` para decidir se compila validadores. Mesmo com o erro capturado, a
// CSP rígida do site (sem 'unsafe-eval') registra uma violação `script-src eval` no navegador,
// e o E2E de identidade exige zero violações. O modo jitless pula esse teste.
describe('zod sem eval', () => {
  it('ligar o modo jitless ao importar o pacote', async () => {
    await import('./auth.js');
    expect(z.config().jitless).toBe(true);
  });

  it.each(modulos)('%s importa o z de ./zod.js, nunca direto do zod', (nome) => {
    const fonte = readFileSync(`${pasta}${nome}`, 'utf8');
    expect(fonte).not.toMatch(/from 'zod'/);
  });
});
