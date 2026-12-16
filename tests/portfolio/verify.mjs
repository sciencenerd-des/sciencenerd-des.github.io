import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(process.env.PORTFOLIO_ROOT || fileURLToPath(new URL('../../',import.meta.url)));
const evidence = resolve(process.env.PORTFOLIO_EVIDENCE || fileURLToPath(new URL('./evidence/',import.meta.url)));
await mkdir(evidence,{recursive:true});
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.xml':'application/xml','.ico':'image/x-icon'};
const server = createServer(async (req,res)=>{
  try {
    const requestPath=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    let disk=resolve(root,'.'+requestPath);
    if(disk!==root&&!disk.startsWith(root+sep)) {res.writeHead(403).end();return;}
    if((await stat(disk)).isDirectory()) disk=resolve(disk,'index.html');
    const b=await readFile(disk);
    res.writeHead(200,{'Content-Type':types[extname(disk)]||'application/octet-stream'}).end(b);
  } catch {res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
const result={origin,root,passed:[],failed:[],skipped:[]};
const definitions=[
 ['Olist','/dashboards/ecommerce.html', /Olist|e-commerce/i],
 ['Airbnb','/dashboards/airbnb.html', /Airbnb|Seattle/i],
 ['Video games','/dashboards/videogames.html', /Video game/i]
];
const settle = async(page, text, scope='body')=>page.locator(scope).filter({hasText:text}).first().waitFor({timeout:6500});
async function check(label,fn){
  if(process.env.QA_FILTER && !new RegExp(process.env.QA_FILTER,"i").test(label)) return;
  try{await fn();result.passed.push(label);console.log('PASS',label);}
  catch(err){result.failed.push({label,error:err.stack});console.log('FAIL',label,err.message.split('\n')[0]);}
}
async function withPage(width,height,fn) {
  const context=await browser.newContext({viewport:{width,height},acceptDownloads:true, reducedMotion:'reduce'});
  const page=await context.newPage();const errors=[];const failedRequests=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{if(m.type()==='error' && !m.text().includes('favicon.ico'))errors.push(m.text());});
  page.on('response', response=>{if(response.url().startsWith(origin)&&response.status()>=400&&!response.url().endsWith('/favicon.ico')) failedRequests.push(response.status()+' '+response.url());});
  try{await fn(page, errors, failedRequests);}
  finally{await context.close();}
}
async function goto(page,path){
  const response=await page.goto(origin+path,{waitUntil:'load',timeout:12000});
  assert.equal(response.status(),200);
}
function reset(page){return page.getByRole('button',{name:/reset|clear filters/i}).first();}
function kpis(page){return page.locator('[data-kpis],#dashboard-kpis,#kpis').first();}
async function kpiText(page){return (await kpis(page).count())?(await kpis(page).innerText()):await page.locator('main').innerText();}
const contains=(page,text)=>settle(page,text,'[data-kpis],#dashboard-kpis,#kpis');
async function filterSelect(page,re){
  const locator=page.getByRole('combobox',{name:re}); 
  return locator.count().then(n=>n?locator.first():null);
}
async function chooseMatching(select,re){
  const options=await select.locator('option').evaluateAll(ops=>ops.map(o=>({label:o.textContent.trim(),value:o.value})));
  const opt=options.find(x=>re.test(x.label)||re.test(x.value));
  assert.ok(opt,'Expected option '+re+'; got '+JSON.stringify(options));
  await select.selectOption(opt.value);
}
async function accessibility(page,label){
  if(process.env.RUN_AXE==='0')return;
  let file;try{file=require.resolve('axe-core/axe.min.js');}catch{return;}
  await page.addScriptTag({path:file});
  const findings=await page.evaluate(async()=> (await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.slice(0,4).map(n=>({where:n.target,reason:n.failureSummary}))})));
  if(findings.length){result.accessibility??={};result.accessibility[label]=findings;result.failed.push({label:label+' automated accessibility',error:findings.map(v=>v.id+' ('+v.impact+')').join(', ')});}
}
async function assertNoOverflow(page){
  const dimensions=await page.evaluate(()=>({width:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
  assert.ok(Math.max(dimensions.root,dimensions.body)<=dimensions.width+1,JSON.stringify(dimensions));
}
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH, headless:true});
  await check('Homepage: navigation, contact, dashboards, keyboard access',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/');
    assert.ok(await page.getByRole('heading',{level:1}).count());
    const links=page.locator('a[href]');
    for(const [,path] of definitions) {
      const target=new URL(path,origin).href;
      assert.ok(await links.evaluateAll((links,url)=>links.some(link=>link.href===url),target),path+' missing homepage link');
    }
    assert.ok(await page.locator('a[href^="mailto:"]').count(),'No contact mailto link');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.activeElement.tagName==='A'||document.activeElement.tagName==='BUTTON'),'Keyboard cannot reach an interactive element');
    await page.evaluate(()=>document.activeElement.blur());
    await assertNoOverflow(page);
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    await accessibility(page,'Homepage');
    await page.screenshot({path:evidence+'/homepage-desktop.jpg',type:'jpeg',quality:90});
  }));
  await check('Dashboard index: all three routes present',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/dashboards/');
    for(const [,path] of definitions) {
      const target=new URL(path,origin).href;
      assert.ok(await page.locator('a[href]').evaluateAll((links,url)=>links.some(link=>link.href===url),target),'Index missing '+path);
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    await accessibility(page,'Dashboard index');
    await page.screenshot({path:evidence+'/dashboard-index-desktop.jpg',type:'jpeg',quality:90});
  }));
  for(const [name,path,heading] of definitions) {
    await check(name+': load, filters, data provenance, console',()=>withPage(1440,960,async(page,errors,requests)=>{
      await goto(page,path);
      await page.getByRole('heading',{name:heading,level:1}).waitFor({timeout:6500});
      await page.locator('main select').first().waitFor({timeout:6500});
      assert.ok(await page.locator('main').getByText(/dataset|source|methodology/i).count(),'No methodology/source visible in main');
      const slug=name==='Video games'?'games':name.toLowerCase();
      await page.screenshot({path:evidence+'/'+slug+'-desktop.jpg',type:'jpeg',quality:90});
      const charts=page.locator('[data-charts]');
      if(await charts.count()){
        await charts.evaluate(node=>node.scrollIntoView({block:'start'}));
        await page.screenshot({path:evidence+'/'+slug+'-charts-desktop.jpg',type:'jpeg',quality:90});
        await page.evaluate(()=>scrollTo(0,0));
      }
      await accessibility(page,name);
      let initial=await kpiText(page);
      const selects=page.locator('main select');
      if(name==='Olist'){
        await contains(page,/99,441/);
        const year=await filterSelect(page,/year/i), state=await filterSelect(page,/state/i);
        assert.ok(year&&state,'Missing year/state selector');
        await chooseMatching(year,/^2017$/); await contains(page,/45,101/);
        await chooseMatching(state,/^SP$|São Paulo/); await contains(page,/17,760/);
        const retention=page.locator('[data-retention]');
        assert.match(await retention.innerText(),/\b3(?:\.0+)?\s*%/,'No full-dataset 3% retention seen');
        const query = new URL(page.url()).searchParams;
        assert.equal(query.get('state'),'SP'); assert.equal(query.get('year'),'2017');
        await page.reload(); await contains(page,/17,760/);
        assert.equal(await page.getByRole('combobox',{name:/state/i}).inputValue(),'SP');
        const pareto=page.getByRole('article').filter({hasText:/pareto|Merchandise value by state/i}).first();
        if(await pareto.count()) {
          assert.ok(await pareto.locator('.bar-row').count()>1,'Selecting SP removed the other chart states');
          assert.match(await pareto.locator('.bar-row.is-highlighted').innerText(),/SP|São Paulo/i);
          const highlighted=pareto.getByRole('button',{name:'SP',exact:true});
          assert.equal(await highlighted.getAttribute('aria-pressed'),'true');
          await highlighted.press('Enter'); await contains(page,/45,101/);
          assert.equal(await page.getByRole('combobox',{name:/state/i}).inputValue(),'all');
          await highlighted.click(); await contains(page,/17,760/);
          assert.equal(await highlighted.getAttribute('aria-pressed'),'true');
          assert.ok(await page.getByRole('columnheader',{name:'Cumulative share'}).count());
          assert.ok(!/-\d/.test(await page.getByRole('article').filter({hasText:'Market size vs. basket value'}).first().locator('svg').textContent()),'Positive-only axes render negative ticks');
        }
      } else if(name==='Airbnb'){
        await contains(page,/3,818/);await contains(page,/127\.98/);
        await chooseMatching(await filterSelect(page,/room type/i),/Entire home/);
        await contains(page,/2,541/);await contains(page,/155\.84/);
      } else {
        await contains(page,/16,598/);await contains(page,/8,920\.44/);
        await chooseMatching(await filterSelect(page,/market/i),/North America/);
        await contains(page,/4,392\.95/);
        await chooseMatching(await filterSelect(page,/genre/i),/^Action$/);
        assert.notEqual(await kpiText(page),initial,'Filtering does not affect the KPIs');
      }
      assert.ok(await reset(page).count(),'Reset control missing');
      await reset(page).click();
      if(name==='Olist') {
        await contains(page,/99,441/);
        assert.equal(new URL(page.url()).search,'');
        assert.equal(await page.getByRole('combobox',{name:/year/i}).inputValue(),'all');
      }
      else assert.equal(await kpiText(page),initial,'Reset did not restore initial KPIs');
      const dataToggle=page.locator('summary').filter({hasText:/data|table/i}).first();
      if(await dataToggle.count()){
        await dataToggle.click();
        assert.ok(await page.locator('details[open] table').count(),'Open data disclosure contains no table');
      } else result.skipped.push(name+': no chart data disclosure found');
      const csv=page.getByRole('button',{name:/csv|download/i}).or(page.getByRole('link',{name:/csv|download/i})).first();
      if(await csv.count()){
        const [download]=await Promise.all([page.waitForEvent('download',{timeout:5000}),csv.click()]);
        assert.match(download.suggestedFilename(),/\.csv$/i);
        const content=await readFile(await download.path(),'utf8');assert.ok(content.includes(',')&&content.split(/\r?\n/).length>2,'CSV does not contain a header and rows');
      } else result.skipped.push(name+': no CSV control found');
      await assertNoOverflow(page);
      assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    }));
  }
  await check('Game dashboard: inverted range and recovery',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/dashboards/videogames.html?from=2020&to=1980');
    await page.getByRole('combobox',{name:/Release year from/i}).waitFor();
    const dashboard=page.locator('main');
    assert.match(await dashboard.innerText(),/no observations|no releases|no matches|invalid|no rows|no data|before|choose/i);
    await reset(page).click();
    await contains(page,/16,598/);assert.equal(new URL(page.url()).search,'');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  }));
  for(const width of [320,390]) for(const [label,path] of [['Homepage','/'],['Dashboards index','/dashboards/'],...definitions]){
    await check(label+' '+width+'px: no page overflow',()=>withPage(width,844,async(page,errors,requests)=>{
      await goto(page,path);
      if(definitions.some(x=>x[1]===path)) await page.locator('main select').first().waitFor({timeout:6500});
      await assertNoOverflow(page);
      if(width===390) await page.screenshot({path:evidence+'/'+label.toLowerCase().replace(/\s/g,'-')+'-mobile.jpg',type:'jpeg',quality:90});
      assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    }));
  }
} finally {
  await browser?.close();
  await new Promise(r=>server.close(r));
  await writeFile(evidence+'/results.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({passes:result.passed.length,failures:result.failed.length,skips:result.skipped, accessibility:result.accessibility},null,2));
}
if(result.failed.length) process.exitCode=1;
