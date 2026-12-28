// Render a static social preview using the same fonts, mark and hero artwork as the site.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(new URL('../package.json',import.meta.url).href);
  const fonts = new URL('../../../node_modules/@fontsource-variable/', import.meta.url);
  const assets = new URL('../public/', import.meta.url);
  await page.setContent(`<!doctype html><html><head><style>
    @font-face {font-family:Bricolage;src:url("${fonts}bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2");font-weight:200 800}
    @font-face {font-family:Geist;src:url("${fonts}geist/files/geist-latin-wght-normal.woff2");font-weight:100 900}
    body {margin:0;background:#eef5ff;color:#091540;text-align:center}
    .scene {position:absolute;inset:auto 0 0;height:411px;width:100%;object-fit:cover;object-position:50% 73%;
      mask-image:linear-gradient(transparent,#000 35%)}
    header {display:flex;justify-content:center;align-items:center;padding-top:65px}
    .mark {width:69px}
    h1 {font:800 76px/1 Bricolage;letter-spacing:-.044em;margin:0 0 0 17px}
    b {color:#1b2cc1;font-weight:inherit}
    p {font:510 36px/1.2 Geist;color:#3d518c;letter-spacing:-.025em;margin:25px 0 0}
  </style></head><body>
    <img class="scene" src="${assets}array-blue.webp">
    <header><img class="mark" src="${assets}mark.svg"><h1>Small Models <b>Benchmark</b></h1></header>
    <p>60 engineering tasks on a 6 GB laptop GPU</p>
  </body></html>`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>img.decode()));
    if (document.querySelector('h1').offsetHeight > 80) throw new Error('Title wrapped');
  });
  await page.screenshot({ path: fileURLToPath(new URL('benchmark-preview.jpg',assets)), quality:94 });
} finally {
  await browser.close();
}
