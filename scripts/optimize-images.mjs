/**
 * Gera as imagens otimizadas (WebP) do site a partir da pasta `images/`.
 * Uso: npm run images
 *
 * Os arquivos originais em `images/` não são alterados.
 */
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'images');
const outDir = path.join(root, 'public', 'images');

/** @type {{ input: string, output: string, width: number, trim?: boolean, opaque?: boolean, quality?: number }[]} */
const jobs = [
  // Selo circular com o nome da marca
  { input: 'mmname.png', output: 'logo-selo.webp', width: 960, trim: true },
  // Sigilo principal
  { input: 'sigilmm.png', output: 'sigilo.webp', width: 900, trim: true },
  // Variações do sigilo
  { input: 'mmrw.png', output: 'sigilo-rubro.webp', width: 800, trim: true },
  { input: 'mmstyle.png', output: 'sigilo-espada.webp', width: 800, trim: true },
  { input: 'mmsgl.png', output: 'sigilo-astral.webp', width: 800, trim: true },
  { input: 'mmsigilpencil.png', output: 'sigilo-lapis.webp', width: 800, trim: true },
  { input: 'mmfire.png', output: 'sigilo-fogo.webp', width: 760, trim: true },
  // Ornamentos
  { input: 'mm6.png', output: 'tridente.webp', width: 720, trim: true },
  { input: 'mm1.png', output: 'velas.webp', width: 1200, trim: true },
  { input: 'mm3.png', output: 'caldeirao.webp', width: 1000, trim: true },
  { input: 'mm4.png', output: 'moldura-gotica.webp', width: 900, trim: true },
  { input: 'mm5.jpeg', output: 'fumaca.webp', width: 1400, quality: 74 },
  // Artes de divulgação
  { input: 'mm2.png', output: 'poster-catalogo.webp', width: 1000, trim: true },
  { input: 'titulomm.png', output: 'titulo-marca.webp', width: 1400, trim: true },
  { input: 'catalogomm.png', output: 'titulo-catalogo.webp', width: 1400, trim: true },
  { input: 'colagem', output: 'colagem.webp', width: 1500, trim: true },
];

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} kB`;

async function run() {
  await mkdir(outDir, { recursive: true });
  const originals = await (await import('node:fs/promises')).readdir(srcDir);
  let totalBefore = 0;
  let totalAfter = 0;

  for (const job of jobs) {
    // O nome do arquivo original pode ter acentos; localiza por prefixo quando necessário.
    let inputName = job.input;
    if (!originals.includes(inputName)) {
      const slug = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const found = originals.find((name) => slug(name).startsWith(slug(job.input).slice(0, 7)));
      if (!found) {
        console.warn(`! Original não encontrado para ${job.output}: ${job.input}`);
        continue;
      }
      inputName = found;
    }

    const srcPath = path.join(srcDir, inputName);
    const outPath = path.join(outDir, job.output);

    let pipeline = sharp(srcPath).rotate();
    if (job.trim) {
      pipeline = pipeline.trim({ threshold: 8 });
    }
    pipeline = pipeline.resize({ width: job.width, withoutEnlargement: true });
    if (job.opaque) {
      pipeline = pipeline.flatten({ background: '#0C0706' });
    }
    pipeline = pipeline.webp({ quality: job.quality ?? 82, effort: 6, alphaQuality: 90 });

    const info = await pipeline.toFile(outPath);
    const before = (await stat(srcPath)).size;
    const after = (await stat(outPath)).size;
    totalBefore += before;
    totalAfter += after;
    console.log(`${job.output.padEnd(24)} ${String(info.width).padStart(4)}x${String(info.height).padEnd(4)}  ${kb(before)} -> ${kb(after)}`);
  }

  // Sigilo de fogo da cena 3D da Encruzilhada Viva: derivado do original em public/
  const fireLogoPath = path.join(root, 'public', 'logo-fogo.png');
  const fireLogoOut = path.join(outDir, 'logo-fogo.webp');
  try {
    const info = await sharp(fireLogoPath)
      .resize({ width: 1024, withoutEnlargement: true })
      .webp({ quality: 80, effort: 6, alphaQuality: 88 })
      .toFile(fireLogoOut);
    const before = (await stat(fireLogoPath)).size;
    const after = (await stat(fireLogoOut)).size;
    console.log(`logo-fogo.webp           ${String(info.width).padStart(4)}x${String(info.height).padEnd(4)}  ${kb(before)} -> ${kb(after)}`);
  } catch {
    console.warn('! Original não encontrado para logo-fogo.webp: public/logo-fogo.png');
  }

  const brandLogoPath = path.join(root, 'public', 'logo-oficial.png');
  const brandLogoOut = path.join(outDir, 'logo-oficial.webp');
  const brandLogoInfo = await sharp(brandLogoPath)
    .resize({ width: 900, withoutEnlargement: true })
    .webp({ quality: 82, effort: 6, alphaQuality: 90 })
    .toFile(brandLogoOut);
  const brandLogoBefore = (await stat(brandLogoPath)).size;
  const brandLogoAfter = (await stat(brandLogoOut)).size;
  console.log(
    `logo-oficial.webp         ${String(brandLogoInfo.width).padStart(4)}x${String(brandLogoInfo.height).padEnd(4)}  ${kb(brandLogoBefore)} -> ${kb(brandLogoAfter)}`,
  );

  // Favicon e ícone para iOS a partir do sigilo
  const sigil = path.join(srcDir, 'sigilmm.png');
  await sharp(sigil).trim({ threshold: 8 }).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(root, 'public', 'favicon.png'));
  await sharp(sigil)
    .trim({ threshold: 8 })
    .resize(150, 150, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 30, bottom: 30, left: 30, right: 30, background: '#0C0706' })
    .flatten({ background: '#0C0706' })
    .resize(180, 180)
    .png()
    .toFile(path.join(root, 'public', 'apple-touch-icon.png'));
  console.log('favicon.png e apple-touch-icon.png gerados');
  console.log(`Total: ${(totalBefore / 1024 / 1024).toFixed(1)} MB -> ${(totalAfter / 1024 / 1024).toFixed(2)} MB`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
