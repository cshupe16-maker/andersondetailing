/**
 * Renders the PNG brand assets (social share card, icons) with the site's own
 * fonts using the pre-installed Playwright Chromium.
 *   node scripts/make-assets.mjs
 * Re-run after changing the logo, headline or accent colour.
 */
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Playwright is pre-installed globally in the dev container (not a project dependency).
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('..', import.meta.url);
const pub = (f) => fileURLToPath(new URL(`public/${f}`, root));
// Inline fonts as data: URLs (a page made with setContent can't load file:// URLs).
const font = async (p) =>
  `data:font/woff2;base64,${(await readFile(new URL(`node_modules/${p}`, root))).toString('base64')}`;
const svg = await readFile(new URL('public/favicon.svg', root), 'utf8');

const heroPhoto = `data:image/png;base64,${(await readFile(new URL('src/assets/hero/wasatch-dawn-truck.png', root))).toString('base64')}`;

const css = `
@font-face{font-family:Archivo;src:url(${await font('@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')});font-weight:100 900;font-stretch:62% 125%}
*{margin:0;box-sizing:border-box}body{background:#0b0d14}`;

// Social card: the hero scene, headline on the calm sky. Same ink ramp and amber accent as the site.
const og = `<html><head><style>${css}
.card{width:1200px;height:630px;position:relative;overflow:hidden;font-family:Archivo;color:#eef0f5;background:#0b0d14 url(${heroPhoto}) 0% 50%/cover no-repeat}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,13,20,.9) 0%,rgba(11,13,20,.7) 40%,rgba(11,13,20,0) 60%),linear-gradient(180deg,rgba(11,13,20,.5) 0%,rgba(11,13,20,0) 25%,rgba(11,13,20,0) 70%,rgba(11,13,20,.85) 100%)}
.wrap{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between}
.logo{display:flex;align-items:center;gap:16px}.logo svg{width:56px;height:56px}
.name{font-stretch:110%;font-weight:600;font-size:28px}
.sub{font-size:17px;color:#7a8296;margin-top:4px}
h1{font-stretch:112%;font-weight:500;font-size:58px;line-height:1.06;letter-spacing:-.03em;max-width:480px}
h1 span{display:block;color:#a3a9b8}
.foot{display:flex;justify-content:space-between;align-items:flex-end;font-size:22px;color:#a3a9b8}
.url{color:#e8a43c}
</style></head><body><div class="card"><div class="shade"></div><div class="wrap">
<div class="logo">${svg}<div><div class="name">Anderson</div><div class="sub">Auto Detailing</div></div></div>
<h1>Ogden’s trusted auto detailing<span>Done right, every time</span></h1>
<div class="foot"><div>Packages from $110 · Upfront pricing by vehicle size</div><div class="url">andersondetail.com</div></div>
</div></div></body></html>`;

const icon = (size) => `<html><head><style>${css} svg{width:${size}px;height:${size}px;display:block}</style></head><body>${svg}</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.load('500 40px Archivo');
    await document.fonts.ready;
  });
  const missing = await page.evaluate(() => !document.fonts.check('500 40px Archivo'));
  if (missing) throw new Error('Archivo font failed to load');
  await page.screenshot({ path: pub(file), omitBackground: false });
  console.log('wrote public/' + file);
}
await shot(og, 1200, 630, 'og-image.png');
await shot(icon(512), 512, 512, 'logo.png');
await shot(icon(192), 192, 192, 'icon-192.png');
await shot(icon(180), 180, 180, 'apple-touch-icon.png');
await shot(icon(32), 32, 32, 'favicon-32.png');
await browser.close();
