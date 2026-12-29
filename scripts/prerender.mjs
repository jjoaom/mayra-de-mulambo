import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const prerenderDir = resolve(root, '.prerender');

const { render } = await import(
  pathToFileURL(resolve(prerenderDir, 'server', 'entry-server.js')).href
);
const [template, app] = await Promise.all([
  readFile(resolve(root, 'dist', 'index.html'), 'utf8'),
  render(),
]);
const rootMarkup = '<div id="root"></div>';

if (!template.includes(rootMarkup)) {
  throw new Error('Não foi possível localizar o elemento raiz no HTML de produção.');
}

await writeFile(
  resolve(root, 'dist', 'index.html'),
  template.replace(rootMarkup, `<div id="root">${app}</div>`),
  'utf8',
);
