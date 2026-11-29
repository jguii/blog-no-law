// Testes das imagens da marca (VIS-02, D-01, D-04): Open Graph, emblema recortado e banner da capa.
// Rodam a partir da raiz do repositório, sem rede. Os arquivos versionados são conferidos pelo
// cabeçalho (IHDR do PNG, SOF do JPEG), sem o `sharp`; o `sharp` só entra para rodar o gerador e
// olhar os pixels e os metadados da saída. A exceção é o teste das pontas vermelhas das nuvens: ele
// decodifica o emblema versionado com o `sharp`, porque o que se confere são os pixels, e o
// cabeçalho não basta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const generator = 'scripts/brand/images.mjs';
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const OG_ALT = 'No Law: emblema dos dragões e o slogan “Uma nova face, uma nova história.”';
const OG_MAX_BYTES = 500 * 1024;

// Zonas polares do emblema (600x600). Convenção: centro em (300, 300); ângulo em graus de 0 a 360
// com 0 = direita e 90 = baixo (o y cresce para baixo); raio até 300 (a borda do círculo).
// Os números foram medidos no emblema do commit bebecfe, que tinha 1244 pixels vermelhos na zona
// da direita e 1100 na da esquerda: o logo desenha duas nuvens vermelhas na frente do anel, e as
// pontas delas apareciam na borda de baixo do recorte (gap da UAT da fase 2, teste 3).
const CLOUD_TIP_ZONES = [
  { lado: 'direita', from: 40, to: 64, minRadius: 276 },
  { lado: 'esquerda', from: 116, to: 142, minRadius: 280 },
];
// Controle: o corpo do dragão vermelho, à direita, precisa continuar vermelho. Sem ele, qualquer
// "conserto" que apagasse o vermelho do emblema inteiro passaria no teste das pontas.
const DRAGON_BODY_ZONES = [
  { from: 330, to: 360, minRadius: 254, maxRadius: 284 },
  { from: 0, to: 30, minRadius: 254, maxRadius: 284 },
];

// Mesma resolução do gerador: o pnpm não põe o `sharp` na raiz, então parte do `@blog/web`.
function loadSharp() {
  return createRequire(path.join(repoRoot, 'apps/web/package.json'))('sharp');
}

function isStronglyRed(r, g, b, a) {
  return a >= 128 && r > 110 && r > 2 * g && r > 2 * b;
}

// Conta os pixels fortemente vermelhos dentro de uma zona polar (raio em [minRadius, maxRadius)).
function countRedInZone({ data, info }, { from, to, minRadius, maxRadius = 300 }) {
  let count = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const dx = x + 0.5 - info.width / 2;
      const dy = y + 0.5 - info.height / 2;
      const radius = Math.hypot(dx, dy);
      if (radius < minRadius || radius >= maxRadius) continue;
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      if (angle < from || angle > to) continue;
      const i = (y * info.width + x) * info.channels;
      if (isStronglyRed(data[i], data[i + 1], data[i + 2], data[i + 3])) count += 1;
    }
  }
  return count;
}

function readRaw(buffer) {
  return loadSharp()(buffer).raw().toBuffer({ resolveWithObject: true });
}

// Largura e altura do chunk IHDR (bytes 16 a 23) e o tipo de cor (byte 25; 6 = RGBA).
function readPngHeader(buffer) {
  assert.ok(buffer.subarray(0, 8).equals(PNG_SIGNATURE), 'assinatura PNG');
  assert.equal(buffer.toString('ascii', 12, 16), 'IHDR', 'primeiro chunk é o IHDR');
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    colorType: buffer.readUInt8(25),
  };
}

// Largura e altura do primeiro marcador SOF (início de quadro) de um JPEG.
function readJpegSize(buffer) {
  assert.equal(buffer.readUInt16BE(0), 0xffd8, 'assinatura JPEG');
  let at = 2;
  while (at + 9 < buffer.length) {
    assert.equal(buffer[at], 0xff, 'marcador JPEG');
    const marker = buffer[at + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { width: buffer.readUInt16BE(at + 7), height: buffer.readUInt16BE(at + 5) };
    at += 2 + buffer.readUInt16BE(at + 2);
  }
  assert.fail('JPEG sem marcador SOF');
}

function readFile(relativePath) {
  const full = path.join(repoRoot, relativePath);
  assert.ok(fs.existsSync(full), `${relativePath} precisa existir`);
  return fs.readFileSync(full);
}

// Arquivo escrito pelo gerador no diretório temporário; falha na asserção se não foi escrito.
function readOutput(dir, relativePath) {
  const full = path.join(dir, relativePath);
  assert.ok(fs.existsSync(full), `o gerador precisa escrever ${relativePath}`);
  return fs.readFileSync(full);
}

async function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-images-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function runGenerator(out) {
  return spawnSync(process.execPath, [generator, '--out', out], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: 60000,
  });
}

test('gerador: escreve o Open Graph 1200x630 sem EXIF e o alt exato, e imprime BRAND_IMAGES_OK', async () => {
  const sharp = loadSharp();
  await withTempDir(async (tmp) => {
    const result = runGenerator(tmp);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.ok(result.stdout.includes('BRAND_IMAGES_OK'), result.stdout);

    const og = fs.readFileSync(path.join(tmp, 'app/opengraph-image.jpg'));
    const metadata = await sharp(og).metadata();
    assert.equal(metadata.format, 'jpeg');
    assert.deepEqual([metadata.width, metadata.height], [1200, 630]);
    assert.equal(metadata.exif, undefined, 'o Open Graph não pode carregar EXIF');

    const alt = fs.readFileSync(path.join(tmp, 'app/opengraph-image.alt.txt'), 'utf8');
    assert.equal(alt, OG_ALT, 'alt exato da UI-SPEC, sem quebra de linha final');
  });
});

test('arquivos versionados: o Open Graph é JPEG 1200x630 com menos de 500 KB e o alt é o exato', () => {
  const og = readFile('apps/web/app/opengraph-image.jpg');
  assert.deepEqual(readJpegSize(og), { width: 1200, height: 630 });
  assert.ok(
    og.length < OG_MAX_BYTES,
    `o Open Graph pesa ${og.length} bytes (limite ${OG_MAX_BYTES})`,
  );

  const alt = readFile('apps/web/app/opengraph-image.alt.txt').toString('utf8');
  assert.equal(alt, OG_ALT);
});

test('o leitor de cabeçalho do PNG devolve dimensões e tipo de cor', async () => {
  const sharp = loadSharp();
  const base = { create: { width: 40, height: 24, channels: 4, background: '#ac020f' } };
  const png = await sharp(base).png().toBuffer();
  assert.deepEqual(readPngHeader(png), { width: 40, height: 24, colorType: 6 });
});

test('gerador: escreve o emblema 600x600 com 4 canais e o banner 1500x500, sem EXIF', async () => {
  const sharp = loadSharp();
  await withTempDir(async (tmp) => {
    const result = runGenerator(tmp);
    assert.equal(result.status, 0, result.stdout + result.stderr);

    const emblema = readOutput(tmp, 'public/brand/emblema.png');
    const emblemaMeta = await sharp(emblema).metadata();
    assert.equal(emblemaMeta.format, 'png');
    assert.deepEqual([emblemaMeta.width, emblemaMeta.height], [600, 600]);
    assert.equal(emblemaMeta.channels, 4, 'o emblema precisa de canal alfa');
    assert.equal(emblemaMeta.exif, undefined, 'o emblema não pode carregar EXIF');

    const banner = readOutput(tmp, 'public/brand/banner.jpg');
    const bannerMeta = await sharp(banner).metadata();
    assert.equal(bannerMeta.format, 'jpeg');
    assert.deepEqual([bannerMeta.width, bannerMeta.height], [1500, 500]);
    assert.equal(bannerMeta.exif, undefined, 'o banner não pode carregar EXIF');
  });
});

test('gerador: o emblema é um círculo opaco sobre transparência (cantos sem pixel)', async () => {
  const sharp = loadSharp();
  await withTempDir(async (tmp) => {
    const result = runGenerator(tmp);
    assert.equal(result.status, 0, result.stdout + result.stderr);

    const { data, info } = await sharp(readOutput(tmp, 'public/brand/emblema.png'))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const alpha = (x, y) => data[(y * info.width + x) * info.channels + 3];
    for (const [x, y] of [
      [0, 0],
      [599, 0],
      [0, 599],
      [599, 599],
    ]) {
      assert.equal(alpha(x, y), 0, `canto ${x},${y} é transparente`);
    }
    assert.equal(alpha(300, 300), 255, 'o centro é opaco');
    assert.equal(alpha(300, 5), 255, 'a borda de cima do círculo é opaca');
    assert.equal(alpha(5, 300), 255, 'a borda da esquerda do círculo é opaca');
  });
});

test('gerador: o emblema não tem as pontas vermelhas das nuvens na borda de baixo e mantém o dragão vermelho', async () => {
  await withTempDir(async (tmp) => {
    const result = runGenerator(tmp);
    assert.equal(result.status, 0, result.stdout + result.stderr);

    const raw = await readRaw(readOutput(tmp, 'public/brand/emblema.png'));
    for (const zone of CLOUD_TIP_ZONES) {
      const count = countRedInZone(raw, zone);
      assert.equal(count, 0, `zona ${zone.lado}: ${count} pixels vermelhos de ponta de nuvem`);
    }
    const dragon = DRAGON_BODY_ZONES.reduce((sum, zone) => sum + countRedInZone(raw, zone), 0);
    assert.ok(dragon >= 5000, `o dragão vermelho perdeu o vermelho (${dragon} pixels)`);

    const alpha = (x, y) => raw.data[(y * raw.info.width + x) * raw.info.channels + 3];
    assert.equal(alpha(478, 528), 255, 'a borda de baixo continua opaca, sem entalhe (direita)');
    assert.equal(alpha(121, 528), 255, 'a borda de baixo continua opaca, sem entalhe (esquerda)');
  });
});

test('arquivos versionados: o emblema da capa não tem as pontas vermelhas das nuvens', async () => {
  const raw = await readRaw(readFile('apps/web/public/brand/emblema.png'));
  for (const zone of CLOUD_TIP_ZONES) {
    const count = countRedInZone(raw, zone);
    assert.equal(count, 0, `zona ${zone.lado}: ${count} pixels vermelhos de ponta de nuvem`);
  }
});

test('arquivos versionados: o emblema é PNG 600x600 com alfa e o banner é JPEG 1500x500', () => {
  const emblema = readPngHeader(readFile('apps/web/public/brand/emblema.png'));
  assert.deepEqual(emblema, { width: 600, height: 600, colorType: 6 });
  const banner = readJpegSize(readFile('apps/web/public/brand/banner.jpg'));
  assert.deepEqual(banner, { width: 1500, height: 500 });
});
