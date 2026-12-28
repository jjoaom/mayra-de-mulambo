import sharp from 'sharp';
import fs from 'fs';

const src = 'public/logo-oficial.png';
const bg = { r: 12, g: 7, b: 6, alpha: 1 }; // #0C0706

async function make(size, out, {background=null, padding=0.12}={}) {
  const inner = Math.round(size * (1 - padding*2));
  const logo = await sharp(src).resize(inner, inner, { fit: 'contain', background: {r:0,g:0,b:0,alpha:0} }).png().toBuffer();
  let base = sharp({ create: { width: size, height: size, channels: 4, background: background || {r:0,g:0,b:0,alpha:0} } });
  await base.composite([{ input: logo, gravity: 'centre' }]).png().toFile(out);
  console.log(out, size);
}

await make(16, 'public/favicon-16x16.png', {padding:0.1});
await make(32, 'public/favicon-32x32.png', {padding:0.1});
await make(48, 'public/favicon.png', {padding:0.1});
await make(180, 'public/apple-touch-icon.png', {background: bg, padding:0.14});
await make(192, 'public/icon-192.png', {background: bg, padding:0.14});
await make(512, 'public/icon-512.png', {background: bg, padding:0.14});

// also a .ico-like png at 32 as favicon.ico fallback (browsers accept png)
await make(32, 'public/favicon.ico', {padding:0.1});
