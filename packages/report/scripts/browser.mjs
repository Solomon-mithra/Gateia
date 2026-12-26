// Exercise the running report with a fresh local Chrome profile.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const snapshot = JSON.parse(readFileSync(new URL('../src/snapshot.json',import.meta.url)));
const baseURL = process.env.REPORT_URL || 'http://127.0.0.1:4321/';
const browser = await chromium.launch({channel:'chrome'});
const errors = [];
try {
  const page = await browser.newPage({baseURL, reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {if(r.status()>=400) errors.push(r.url());});
  const count = snapshot.models.length;
  const visit = async route => {
    const response = await page.goto(route,{waitUntil:'networkidle'});
    assert.equal(response.status(),200,route);
    await page.evaluate(()=>document.fonts.ready);
  };
  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth<=innerWidth &&
    [...document.images].every(i=>i.loading==='lazy'||i.naturalWidth>0)
  ), 'Overflow or broken image on '+ page.url());
  await visit('/');
  const theme = await page.locator('meta[name="theme-color"]').getAttribute('content');
  assert.equal(theme, '#1b2cc1');
  assert.equal(await page.locator('.track span').first().evaluate(el=>getComputedStyle(el).backgroundColor), 'rgb(27, 44, 193)');
  const manifest = await (await page.request.get('/site.webmanifest')).json();
  assert.equal(manifest.theme_color, theme);
  for (const icon of manifest.icons) assert.ok((await page.request.get(icon.src)).ok());
  const dimensions = await page.evaluate(async () => {
    const img = new Image();
    img.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
    await img.decode();
    return [img.naturalWidth,img.naturalHeight];
  });
  assert.deepEqual(dimensions,[1200,630]);
  assert.equal(await page.locator('.result').count(),3*count);
  await page.getByRole('button',{name:'Points'}).click();
  assert.deepEqual(await page.locator('.chart h3 a').allTextContents(), ['Decisions','System design','Execution']);
  assert.deepEqual((await page.locator('thead button').allTextContents()).slice(1,4).map(s=>s.trim()), ['Decisions','Design','Execution']);
  for (const [index, metric, total] of [[0,'decisions',26],[1,'design',44],[2,'execution',23]]) {
    for (const m of snapshot.models) {
      const row = page.locator('.chart').nth(index).locator('[data-model="'+m.id+'"] strong');
      assert.equal(await row.innerText(),m[metric]===null?'Pending':m[metric]+'/'+total);
    }
  }
  await page.locator('.filters summary').click();
  await page.locator('.filters input').first().uncheck();
  assert.equal(await page.locator('.result:visible').count(),3*(count-1));
  assert.equal(await page.locator('tbody tr:visible').count(),count-1);
  await page.locator('#all').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('tbody tr:visible').count(),count);
  await page.getByRole('button',{name:'Speed'}).click();
  assert.equal(Number(await page.locator('tbody tr:first-child td[data-label="Speed"]').getAttribute('data-sort')),Math.max(...snapshot.models.map(m=>m.speed)));
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('.download').click()]);
  assert.equal(readFileSync(await download.path(),'utf8').trim().split(/\r?\n/).length,1+count*60);
  assert.deepEqual(await (await page.request.get('/results.json')).json(),snapshot);
  await page.locator('.chart').last().locator('[data-model="qwen"]').click();
  await page.waitForSelector('[data-choice="qwen"][aria-current="true"]');
  await page.selectOption('#category','repair');
  assert.equal(await page.locator('.task:visible').count(),4);
  await page.locator('#tenant_export summary').click();
  assert.equal(await page.locator('#tenant_export article:visible').count(),1);
  assert.match(await page.locator('#tenant_export article:visible').innerText(),/23\/23 checks passed/);
  await page.locator('[data-choice=""]').click();
  assert.equal(await page.locator('#tenant_export article:visible').count(),count);
  await page.goBack();
  await page.waitForSelector('[data-choice="qwen"][aria-current="true"]');
  const routes = ['/','/about/','/methodology/','/benchmarks/execution/#unbilled',
      '/benchmarks/decisions/','/benchmarks/design/',...snapshot.models.map(m=>'/models/'+m.id+'/')];
  const titles = new Set(), descriptions = new Set();
  for (const route of routes) {
    await visit(route);
    const canonical = 'https://gateia.co' + route.split('#')[0];
    const meta = await page.locator('head meta').evaluateAll(tags=>Object.fromEntries(
      tags.map(tag=>[tag.name || tag.getAttribute('property'),tag.content])
    ));
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),canonical);
    assert.equal(meta['og:url'],canonical);
    assert.equal(meta['theme-color'],theme);
    assert.equal(meta['twitter:card'],'summary_large_image');
    assert.ok(meta.description && !meta.robots.includes('noindex'));
    for(const prefix of ['og','twitter']) {
      assert.equal(meta[prefix+':title'],await page.title());
      assert.equal(meta[prefix+':description'],meta.description);
      assert.equal(meta[prefix+':image'],'https://gateia.co/gateia-benchmarks.jpg');
    }
    const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    assert.equal(schema.url,canonical);
    if(route==='/') assert.equal(schema.mainEntity['@type'],'Dataset');
    titles.add(await page.title());
    descriptions.add(meta.description);
    if (route.startsWith('/models/')) {
      assert.deepEqual(await page.locator('p.scoreLine').evaluateAll(rows=>rows.map(row=>row.firstChild.textContent.trim())),
        ['Algorithms','Security repairs','SQL','Git']);
    }
    if(route.includes('/benchmarks/')) {
      if(route.includes('#')) assert.ok(await page.locator('#unbilled').evaluate(t=>t.open));
      else await page.locator('.task summary').first().click();
    }
    for (const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:880});
      await fits();
      if(process.env.REPORT_SHOTS && [390,1440].includes(width)) {
        const name=route.split('#')[0].replaceAll('/','-');
        await page.screenshot({path:process.env.REPORT_SHOTS+'/'+name+width+'.jpg'});
      }
    }
  }
  assert.equal(titles.size,routes.length);
  assert.equal(descriptions.size,routes.length);
  await visit('/');
  await page.selectOption("#sort","6");
  const speed = () => page.locator("tbody tr:first-child td[data-label=Speed]").getAttribute("data-sort");
  assert.equal(Number(await speed()),Math.max(...snapshot.models.map(m=>m.speed)));
  await page.locator("#direction").click();
  assert.equal(Number(await speed()),Math.min(...snapshot.models.map(m=>m.speed)));
  await page.locator('.mobileMenu').click();
  await page.locator('nav summary').click();
  await page.getByRole('link',{name:'Decisions',exact:true}).first().click();
  await page.waitForURL('**/benchmarks/decisions/');
  assert.equal(await page.locator('.task').count(),26);
  assert.deepEqual(errors,[]);
  console.log('Passed browser checks for',count,'models, 3 benchmarks, 5 widths, model filters, sorting, history, navigation and downloads.');
} finally {
  await browser.close();
}
