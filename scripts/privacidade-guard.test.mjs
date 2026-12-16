// Guarda da promessa de privacidade (T-03-16): o item "Avisos automáticos de erro,
// sem dados pessoais" só é verdadeiro enquanto nenhum app manda dado de usuário ao Sentry.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const IGNORADAS = new Set(['node_modules', '.next', 'dist', 'coverage', 'e2e']);
const EXTENSOES = /\.(ts|tsx|mjs)$/;
const TESTE = /\.(test|spec)\.(ts|tsx|mjs)$/;

function arquivos(dir) {
  const achados = [];
  for (const nome of readdirSync(dir)) {
    if (IGNORADAS.has(nome)) continue;
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) achados.push(...arquivos(caminho));
    else if (EXTENSOES.test(nome) && !TESTE.test(nome)) achados.push(caminho);
  }
  return achados;
}

function ocorrencias(padrao) {
  const base = [join(raiz, 'apps/web'), join(raiz, 'apps/api/src')];
  return base
    .flatMap(arquivos)
    .filter((arquivo) => padrao.test(readFileSync(arquivo, 'utf8')))
    .map((arquivo) => relative(raiz, arquivo));
}

test('a varredura enxerga os arquivos dos dois apps', () => {
  assert.ok(arquivos(join(raiz, 'apps/web')).length > 10);
  assert.ok(arquivos(join(raiz, 'apps/api/src')).length > 10);
});

test('nenhum app chama setUser do Sentry', () => {
  assert.deepEqual(ocorrencias(/\bsetUser\s*\(/), []);
});

test('nenhum app liga sendDefaultPii', () => {
  assert.deepEqual(ocorrencias(/sendDefaultPii\s*:\s*true/), []);
});
