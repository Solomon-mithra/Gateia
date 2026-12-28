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
  assert.equal(await page.locator('.hero h1').textContent(), 'Small models on real engineering tasks');
  const examples = await page.locator('.hero a').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
  assert.deepEqual(examples, ['/benchmarks/execution/#rebase_rollback','/benchmarks/design/#migration']);
  for (const example of examples) {
    await visit(example);
    assert.ok(await page.locator('#'+example.split('#')[1]).evaluate(task=>task.open));
  }
  await visit('/');
  const theme = await page.locator('meta[name="theme-color"]').getAttribute('content');
  assert.equal(theme, '#1b2cc1');
  if(count) assert.equal(await page.locator('.track span').first().evaluate(el=>getComputedStyle(el).backgroundColor), 'rgb(27, 44, 193)');
  const manifest = await (await page.request.get('/site.webmanifest')).json();
  assert.equal(manifest.theme_color, theme);
  assert.equal(manifest.name,'Small Models Benchmark');
  assert.equal(await page.locator('header .brand').textContent(), manifest.name);
  if (count) {
    await page.keyboard.press('/');
    assert.ok(await page.locator('#find-model').evaluate(el=>document.activeElement===el));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#matches').isVisible(),false);
  }
  for (const icon of manifest.icons) assert.ok((await page.request.get(icon.src)).ok());
  const dimensions = await page.evaluate(async () => {
    const img = new Image();
    img.src = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
    await img.decode();
    return [img.naturalWidth,img.naturalHeight];
  });
  assert.deepEqual(dimensions,[1200,630]);
  assert.equal(await page.locator('.result').count(),4*count);
  if (count) {
    const firstChart = page.locator('.chart').first();
    assert.equal(await page.locator('.result:visible').count(),4*Math.min(5,count));
    assert.equal(await page.locator('tbody tr:visible').count(),Math.min(count,10));
    if (count>5) {
      await firstChart.locator('.expand').click();
      assert.equal(await firstChart.locator('.result:visible').count(),Math.min(count,10));
      assert.equal(await page.locator('.chart').last().locator('.result:visible').count(),5);
    }
    if (count>10) {
      await page.locator('#more-models').click();
      assert.equal(await page.locator('tbody tr:visible').count(),Math.min(count,20));
    }
    await page.getByRole('button',{name:'Recent'}).click();
    const recent = await firstChart.locator('.result:visible').evaluateAll(rows=>rows.map(el=>Date.parse(el.dataset.started)));
    assert.deepEqual(recent, snapshot.models.map(m=>Date.parse(m.started)).sort((a,b)=>b-a).slice(0,5));
    await page.getByRole('button',{name:'Top',exact:true}).click();
    await page.getByRole('button',{name:'Points'}).click();
    assert.deepEqual(await page.locator('.chart h3 a').allTextContents(), ['Decisions','System design','Execution','Code review']);
    for (const [index, metric, total] of [[0,'decisions',26],[1,'design',44],[2,'execution',23],[3,'review',16]]) {
      const data = await page.locator('.chart').nth(index).locator('.result').evaluateAll(rows=>rows.map(row=>[row.dataset.model,row.querySelector('.points').textContent]));
      const values = data.map(([id,points])=>{
        const value = snapshot.models.find(m=>m.id===id)[metric];
        assert.equal(points, value+'/'+total);
        return value;
      });
      assert.deepEqual(values, [...values].sort((a,b)=>b-a));
    }
    if(count>1){
      await page.locator('.filters summary').click();
      await page.locator('.filters input').first().uncheck();
      assert.equal(await page.locator('.result:visible').count(),4*Math.min(count-1,5));
      assert.equal(await page.locator('tbody tr:visible').count(),Math.min(count-1,10));
      await page.locator('#all').click();
      await page.keyboard.press('Escape');
    }
    const search=page.locator('#compare-models');
    await search.fill('nonexistent-model-000');
    assert.equal(await page.locator('tbody tr:visible').count(),0);
    const target=snapshot.models[0];
    await search.fill(target.tag);
    assert.equal(await page.locator('tbody tr:visible').count(),1);
    await search.fill('');
    await page.getByRole('button',{name:'Speed'}).click();
    assert.equal(Number(await page.locator('tbody tr:first-child td[data-label="Speed"]').getAttribute('data-sort')),Math.max(...snapshot.models.map(m=>m.speed)));
    const jump=page.locator('#find-model');
    await jump.fill(target.tag);
    await jump.press('ArrowDown');
    await jump.press('Enter');
    await page.waitForURL('**/models/'+target.id+'/');
    await visit('/');
    const result=page.locator('.chart').last().locator('.result:visible').first();
    const id=await result.getAttribute('data-model');
    await result.click();
    await page.waitForSelector('[data-choice="'+id+'"][aria-current="true"]');
    assert.equal(await page.locator('.task:visible').count(),4);
    await page.locator('#tenant_export summary').click();
    assert.equal(await page.locator('#tenant_export article:visible').count(),1);
    assert.match(await page.locator('#tenant_export article:visible').innerText(),/Code review/);
    await page.locator('[data-choice=""]').click();
    assert.equal(await page.locator('#tenant_export article:visible').count(),count);
    await page.goBack();
    await page.waitForSelector('[data-choice="'+id+'"][aria-current="true"]');
    await visit('/');
  } else {
    assert.ok(await page.getByText('New evaluations in progress').isVisible());
  }
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('.download').click()]);
  assert.equal(readFileSync(await download.path(),'utf8').trim().split(/\r?\n/).length,1+count*60);
  assert.deepEqual(await (await page.request.get('/results.json')).json(),snapshot);
  const routes = ['/','/about/','/methodology/','/benchmarks/execution/#unbilled',
      '/benchmarks/decisions/','/benchmarks/design/','/benchmarks/review/',...snapshot.models.map(m=>'/models/'+m.id+'/')];
  const titles = new Set(), descriptions = new Set();
  for (const route of routes) {
    await visit(route);
    const canonical = 'https://smallmodelsbenchmark.com' + route.split('#')[0];
    const meta = await page.locator('head meta').evaluateAll(tags=>Object.fromEntries(
      tags.map(tag=>[tag.name || tag.getAttribute('property'),tag.content])
    ));
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),canonical);
    assert.equal(meta['og:url'],canonical);
    assert.equal(meta['og:site_name'], manifest.name);
    assert.ok((await page.title()).includes(manifest.name));
    assert.equal(meta['theme-color'],theme);
    assert.equal(meta['twitter:card'],'summary_large_image');
    assert.ok(meta.description && !meta.robots.includes('noindex'));
    for(const prefix of ['og','twitter']) {
      assert.equal(meta[prefix+':title'],await page.title());
      assert.equal(meta[prefix+':description'],meta.description);
      assert.equal(meta[prefix+':image'],'https://smallmodelsbenchmark.com/benchmark-preview.jpg');
    }
    const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    assert.equal(schema.url,canonical);
    if(route==='/') assert.equal(schema.mainEntity['@type'],'Dataset');
    titles.add(await page.title());
    descriptions.add(meta.description);
    if (route.startsWith('/models/')) {
      assert.deepEqual(await page.locator('p.scoreLine').evaluateAll(rows=>rows.map(row=>row.firstChild.textContent.trim())),
        ['Algorithms','Security repairs','SQL','Git','Final answers','Median speed','Peak GPU memory']);
      assert.equal(await page.locator('time[datetime]').count(),1);
      assert.doesNotMatch(await page.locator('main').innerText(), /manifest digest|[a-f0-9]{64}/);
    }
    if(route==='/methodology/') {
      const text = await page.locator('main').innerText();
      assert.ok(text.split(/\s+/).length < 170);
      assert.doesNotMatch(text,/WSL|temperature|seed 731|llama[.]cpp|Ollama/);
      assert.equal(await page.locator('a.scoring').count(),4);
    }
    if(route.includes('/benchmarks/')) {
      assert.doesNotMatch((await page.locator('.prompt pre').allTextContents()).join(' '), /You are editing |public-tests.txt|--- TASK.md/);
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
  if (count) {
  await page.selectOption("#sort","6");
  const speed = () => page.locator("tbody tr:first-child td[data-label=Speed]").getAttribute("data-sort");
  assert.equal(Number(await speed()),Math.max(...snapshot.models.map(m=>m.speed)));
  await page.locator("#direction").click();
  assert.equal(Number(await speed()),Math.min(...snapshot.models.map(m=>m.speed)));
  }
  for (const width of [1440, 961, 900, 390, 320]) {
    await page.setViewportSize({width,height:810});
    const header = page.locator('header.mast');
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('header.mast')).backgroundColor==='rgba(0, 0, 0, 0)');
    assert.equal(await header.evaluate(h=>h.getBoundingClientRect().top),0);
    assert.equal(await page.locator('.hero').evaluate(h=>h.getBoundingClientRect().top),0);
    await page.evaluate(()=>window.scrollTo(0,350));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('header.mast')).backgroundColor==='rgb(255, 255, 255)');
    assert.equal(await header.evaluate(h=>h.getBoundingClientRect().top),0);
    await page.evaluate(()=>window.scrollTo(0,0));
    if(width<=960) await page.locator('.mobileMenu').click();
    await page.locator('nav summary').click();
    await fits();
    assert.equal(await page.locator('nav .categories a:visible').count(), 4);
    if(process.env.REPORT_SHOTS && [390,1440].includes(width)) {
      await page.screenshot({path:process.env.REPORT_SHOTS+'/menu-'+width+'.jpg'});
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('nav .categories').isVisible(),false);
    if(width<=960) {
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('nav').isVisible(),false);
    }
    if(count) {
      await page.locator('.modelJump').click();
      const field = page.locator('#quick-model');
      assert.equal(await field.evaluate(el=>el===document.activeElement),true);
      assert.equal(await page.locator('#quick-matches a:visible').count(),count);
      if(process.env.REPORT_SHOTS && [390,1440].includes(width)) {
        await page.screenshot({path:process.env.REPORT_SHOTS+'/find-'+width+'.jpg'});
      }
      await field.fill('zzz-no-match');
      assert.ok(await page.locator('#quick-matches p').isVisible());
      await page.getByRole('button',{name:'Close model search'}).click();
      assert.equal(await page.locator('dialog').isVisible(),false);
    }
  }
  if(count) {
    await visit('/methodology/');
    assert.equal(await page.locator('header.mast').evaluate(h=>getComputedStyle(h).backgroundColor),'rgb(255, 255, 255)');
    await page.keyboard.press('Control+k');
    const input=page.locator('#quick-model');
    await input.fill(snapshot.models[0].tag);
    await input.press('ArrowDown');
    await input.press('Enter');
    await page.waitForURL('**/models/'+snapshot.models[0].id+'/');
    await page.locator('.mobileMenu').click();
    await page.locator('nav .compare').click();
    await page.waitForURL('**/#models');
    assert.ok(await page.locator('#models').evaluate(el=>el.getBoundingClientRect().top>=65 && el.getBoundingClientRect().top<window.innerHeight));
    await visit('/');
  }
  await page.locator('.mobileMenu').click();
  await page.locator('nav summary').click();
  await page.getByRole('link',{name:'Decisions',exact:true}).first().click();
  await page.waitForURL('**/benchmarks/decisions/');
  assert.equal(await page.locator('.task').count(),26);
  assert.deepEqual(errors,[]);
  console.log('Passed browser checks for',count,'models, 4 benchmarks, 5 widths, model filters, sorting, history, navigation and downloads.');
} finally {
  await browser.close();
}
