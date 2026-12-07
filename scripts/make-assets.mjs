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

const css = `
@font-face{font-family:Archivo;src:url(${await font('@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${await font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')});font-weight:100 900}
*{margin:0;box-sizing:border-box}body{background:#060709}`;

const og = `<html><head><style>${css}
.card{width:1200px;height:630px;position:relative;overflow:hidden;font-family:Inter;color:#e9edf2;
 background:radial-gradient(ellipse 60% 70% at 85% 10%,rgba(34,84,128,.75),transparent 70%),radial-gradient(ellipse 50% 60% at 0% 100%,rgba(16,40,64,.7),transparent 70%),#070a0e}
.bar{position:absolute;left:-10%;right:-10%;border-radius:50%;filter:blur(16px)}
.b1{top:90px;height:30px;transform:rotate(-9deg);background:linear-gradient(90deg,transparent 40%,rgba(220,240,255,.35) 70%,rgba(255,255,255,.6) 82%,transparent 96%)}
.b2{top:150px;height:10px;filter:blur(5px);transform:rotate(-9deg);background:linear-gradient(90deg,transparent 50%,rgba(255,255,255,.45) 78%,transparent 94%)}
.wrap{position:absolute;inset:0;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between}
.logo{display:flex;align-items:center;gap:18px}.logo svg{width:64px;height:64px}
.name{font-family:Archivo;font-stretch:125%;font-weight:800;font-size:30px;letter-spacing:.02em;text-transform:uppercase}
.sub{font-size:13px;letter-spacing:.32em;color:#8d97a7;text-transform:uppercase;margin-top:6px;font-weight:600}
h1{font-family:Archivo;font-stretch:125%;font-weight:850;font-size:84px;line-height:.92;letter-spacing:-.035em;text-transform:uppercase;
 background:linear-gradient(100deg,#fff 0%,#c9d3df 30%,#fff 50%,#8a96a8 70%,#fff 100%);-webkit-background-clip:text;color:transparent}
h2{font-family:Archivo;font-stretch:120%;font-weight:800;font-size:40px;text-transform:uppercase;letter-spacing:-.02em;margin-top:14px;
 background:linear-gradient(95deg,#8fe0ff,#3ec6ff 45%,#4f8dff);-webkit-background-clip:text;color:transparent}
.foot{display:flex;justify-content:space-between;align-items:flex-end;font-size:24px;color:#cfd6df}
.pill{background:linear-gradient(180deg,#7ad9ff,#3ec6ff 55%,#12a8f0);color:#03131d;font-weight:700;padding:16px 30px;border-radius:999px;font-size:24px}
</style></head><body><div class="card"><div class="bar b1"></div><div class="bar b2"></div><div class="wrap">
<div class="logo">${svg}<div><div class="name">Anderson</div><div class="sub">Auto Detailing</div></div></div>
<div><h1>Ogden’s Trusted<br/>Auto Detailing</h1><h2>Done right, every time.</h2></div>
<div class="foot"><div>Packages from $110 · Upfront pricing by vehicle size</div><div class="pill">andersondetail.com</div></div>
</div></div></body></html>`;

const icon = (size) => `<html><head><style>${css} svg{width:${size}px;height:${size}px;display:block}</style></head><body>${svg}</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await Promise.all([document.fonts.load('800 40px Archivo'), document.fonts.load('500 20px Inter')]);
    await document.fonts.ready;
  });
  const missing = await page.evaluate(() => !document.fonts.check('800 40px Archivo'));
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
