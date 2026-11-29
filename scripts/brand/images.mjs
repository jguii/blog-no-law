#!/usr/bin/env node
// Gerador manual das imagens da marca (VIS-02, D-01, D-04). As fontes são os JPG do clã versionados
// em assets/brand/; as saídas são versionadas e este script NÃO roda no build da Vercel nem na CI
// (só o teste dele, num diretório temporário).
//
// Uso: node scripts/brand/images.mjs [--out DIR]   (padrão: apps/web; relativo à raiz do repositório)
// Escreve em DIR:
//   app/opengraph-image.jpg       1200x630, recorte do banner com emblema e slogan inteiros (D-04)
//   app/opengraph-image.alt.txt   o `alt` do Open Graph, sem quebra de linha final
//   public/brand/emblema.png      600x600 RGBA, recorte circular do emblema do logo, sem as pontas
//                                 vermelhas das nuvens na borda de baixo (D-01)
//   public/brand/banner.jpg       1500x500, o banner reencodado (D-01)
// Saídas: `BRAND_IMAGES_OK` e uma linha por arquivo com dimensões e peso.
// O `sharp` não fica na raiz do pnpm: é resolvido a partir de apps/web/package.json. Ele remove os
// metadados por padrão (inclusive EXIF e GPS), e este script nunca pede o contrário (T-02-09).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BANNER = path.join(repoRoot, 'assets/brand/Banner No Law.jpg');
const LOGO = path.join(repoRoot, 'assets/brand/Logo No Law.jpg');

const OG_ALT = 'No Law: emblema dos dragões e o slogan “Uma nova face, uma nova história.”';

// Banner 1500x500 levado a 630px de altura vira 1890x630; o recorte de 1200px de largura começa em
// OG_LEFT. A 348, a janela (348 a 1547) fica entre as duas nuvens: a do canto esquerdo termina em 345 e a do
// canto direito começa em 1548. O emblema (centro perto de 920) e o slogan (529 a 1348) ficam inteiros.
const OG = { width: 1200, height: 630, scaledWidth: 1890, left: 348, quality: 82 };

// Emblema: o logo (1024x1024, centro do círculo perto de (512, 470)) recortado em 600x600, sem as
// pontas das nuvens na borda de baixo, e passado por uma máscara circular; fora do círculo fica
// transparente, sem o pergaminho do fundo.
const EMBLEM = { size: 600, left: 212, top: 170, radius: 300 };

// O logo desenha duas nuvens vermelhas na frente do anel, e as pontas delas aparecem na borda de
// baixo do recorte. Perto dali o anel é concêntrico ao recorte (traço preto, faixa bege e aro preto
// no mesmo raio em qualquer ângulo). Por isso, em cada setor (graus, 0 = direita e 90 = baixo) e a
// partir de innerRadius, o pixel é trocado pelo pixel do mesmo raio girado de shift graus, onde o
// anel está limpo. As pontas do setor se misturam em PATCH_FEATHER_DEGREES graus para não deixar
// emenda (gap da UAT da fase 2, teste 3).
const CLOUD_TIP_PATCHES = [
  { from: 36, to: 66, shift: 30, innerRadius: 272 },
  { from: 114, to: 144, shift: -30, innerRadius: 276 },
];
const PATCH_FEATHER_DEGREES = 3;

// Banner da capa: o próprio banner (1500x500), só reencodado em JPEG.
const BANNER_JPEG = { quality: 82 };

function parseArgs(argv) {
  const options = { out: 'apps/web' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') {
      const value = argv[i + 1];
      if (!value) {
        console.error('faltou o valor de --out');
        process.exit(2);
      }
      options.out = value;
      i += 1;
    } else {
      console.error(`argumento desconhecido: ${arg}`);
      process.exit(2);
    }
  }
  return options;
}

function loadSharp() {
  try {
    return createRequire(path.join(repoRoot, 'apps/web/package.json'))('sharp');
  } catch (error) {
    console.error(`o sharp não foi encontrado em apps/web (rode pnpm install): ${error.message}`);
    process.exit(1);
  }
}

const options = parseArgs(process.argv.slice(2));
const outDir = path.resolve(repoRoot, options.out);
const sharp = loadSharp();

function write(relativePath, buffer) {
  const target = path.join(outDir, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buffer);
}

// Banner na altura do Open Graph e recorte da janela escolhida.
async function renderOpenGraph() {
  const scaled = await sharp(BANNER).resize(OG.scaledWidth, OG.height, { fit: 'fill' }).toBuffer();
  return sharp(scaled)
    .extract({ left: OG.left, top: 0, width: OG.width, height: OG.height })
    .jpeg({ quality: OG.quality })
    .toBuffer();
}

// Interpolação bilinear de um ponto (x, y) fracionário, nos 4 canais, com os índices presos à imagem.
function sampleBilinear(source, size, x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const result = [0, 0, 0, 0];
  const taps = [
    [0, 0, (1 - fx) * (1 - fy)],
    [1, 0, fx * (1 - fy)],
    [0, 1, (1 - fx) * fy],
    [1, 1, fx * fy],
  ];
  for (const [ox, oy, weight] of taps) {
    const xi = Math.min(size - 1, Math.max(0, x0 + ox));
    const yi = Math.min(size - 1, Math.max(0, y0 + oy));
    const at = (yi * size + xi) * 4;
    for (let c = 0; c < 4; c += 1) result[c] += weight * source[at + c];
  }
  return result;
}

// Remenda as pontas das nuvens no buffer RGBA cru (size x size), no lugar. Lê só de uma cópia
// intacta, para um setor nunca ler pixel já remendado.
function patchCloudTips(data, size) {
  const source = Buffer.from(data);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const radius = Math.hypot(dx, dy);
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      for (const patch of CLOUD_TIP_PATCHES) {
        if (radius < patch.innerRadius || angle < patch.from || angle > patch.to) continue;
        const weight = Math.min(
          1,
          (angle - patch.from) / PATCH_FEATHER_DEGREES,
          (patch.to - angle) / PATCH_FEATHER_DEGREES,
        );
        const theta = ((angle + patch.shift) * Math.PI) / 180;
        const sampled = sampleBilinear(
          source,
          size,
          center - 0.5 + radius * Math.cos(theta),
          center - 0.5 + radius * Math.sin(theta),
        );
        const at = (y * size + x) * 4;
        for (let c = 0; c < 4; c += 1) {
          data[at + c] = Math.round(source[at + c] * (1 - weight) + sampled[c] * weight);
        }
      }
    }
  }
  return data;
}

// Recorte circular do emblema: `dest-in` mantém os pixels só onde a máscara é opaca. O caminho cru
// (sem metadados) descarta tudo o que o logo carregava (T-02-09).
async function renderEmblem() {
  const { size, left, top, radius } = EMBLEM;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="#fff"/></svg>`,
  );
  const { data, info } = await sharp(LOGO)
    .extract({ left, top, width: size, height: size })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) {
    throw new Error(`o emblema precisa de 4 canais para o remendo, veio com ${info.channels}`);
  }
  patchCloudTips(data, size);
  return sharp(data, { raw: { width: size, height: size, channels: 4 } })
    .composite([{ input: mask, blend: 'dest-in' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function renderBanner() {
  return sharp(BANNER).jpeg({ quality: BANNER_JPEG.quality }).toBuffer();
}

const files = [
  {
    file: 'app/opengraph-image.jpg',
    dimensions: `${OG.width}x${OG.height}`,
    buffer: await renderOpenGraph(),
  },
  { file: 'app/opengraph-image.alt.txt', dimensions: 'texto', buffer: Buffer.from(OG_ALT, 'utf8') },
  {
    file: 'public/brand/emblema.png',
    dimensions: `${EMBLEM.size}x${EMBLEM.size}`,
    buffer: await renderEmblem(),
  },
  { file: 'public/brand/banner.jpg', dimensions: '1500x500', buffer: await renderBanner() },
];

for (const { file, buffer } of files) write(file, buffer);

console.log('BRAND_IMAGES_OK');
for (const { file, dimensions, buffer } of files) {
  console.log(`${file} ${dimensions} ${buffer.length} bytes`);
}
