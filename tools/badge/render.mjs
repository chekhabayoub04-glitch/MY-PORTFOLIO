// Renders the badge textures from badge.html into public/hero/ (WebP).
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const out = fileURLToPath(new URL('../../public/hero/', import.meta.url));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
page.on('console', m => console.log('page:', m.text()));
page.on('pageerror', e => console.log('error:', e.message));
await page.goto('file://' + here + 'badge.html');
await page.evaluate(() => window.draw('portrait.png'));
for (const id of ['front', 'back', 'strap']) {
  const data = await page.evaluate(id => document.getElementById(id).toDataURL('image/png'), id);
  const png = Buffer.from(data.split(',')[1], 'base64');
  const name = id === 'strap' ? 'strap' : `badge-${id}`;
  await sharp(png).webp({ quality: id === 'front' ? 90 : 86, alphaQuality: 100, effort: 6 }).toFile(`${out}${name}.webp`);
  if (id !== 'strap') await sharp(png).resize({ width: 512 }).webp({ quality: id === 'front' ? 88 : 84, alphaQuality: 100, effort: 6 }).toFile(`${out}${name}-512.webp`);
  console.log(name, (await sharp(`${out}${name}.webp`).metadata()).size);
}
await browser.close();
