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
const live = process.env.PORTFOLIO_URL ? new URL(process.env.PORTFOLIO_URL) : null;
if(live&&(live.protocol!=='https:'||live.pathname!=='/'||live.username||live.password||live.search||live.hash)){
  throw new Error('PORTFOLIO_URL must be the HTTPS origin of the public portfolio');
}
// Model the catch-all static headers for local CSP regression checks only.
const staticHeaders = {};
if(!live){
  let catchAll=false;
  for(const line of (await readFile(resolve(root,'_headers'),'utf8').catch(()=>'' )).split(/\r?\n/)){
    if(line.trim()&&!/^\s/.test(line)&&!line.startsWith('#'))catchAll=line.trim()==='/*';
    else if(catchAll){
      const rule=line.match(/^\s+([a-z-]+):\s*(.*)$/i);
      if(rule)staticHeaders[rule[1]]=rule[2];
    }
  }
}
const server = !live && createServer(async (req,res)=>{
  try {
    const requestPath=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    let disk=resolve(root,'.'+requestPath);
    if(disk!==root&&!disk.startsWith(root+sep)) {res.writeHead(403).end();return;}
    if((await stat(disk)).isDirectory()) disk=resolve(disk,'index.html');
    const b=await readFile(disk);
    res.writeHead(200,{...staticHeaders,'Content-Type':types[extname(disk)]||'application/octet-stream'}).end(b);
  } catch {
    const errorPage=await readFile(resolve(root,'404.html')).catch(()=>null);
    res.writeHead(404,{...staticHeaders,'Content-Type':errorPage?'text/html':'text/plain'}).end(errorPage||'Not found');
  }
});
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=live?.origin||'http://127.0.0.1:'+server.address().port;
const expectPagesHeaders=process.env.REQUIRE_PAGES_HEADERS==='1';
if(expectPagesHeaders&&!live)throw new Error('REQUIRE_PAGES_HEADERS needs PORTFOLIO_URL');
async function waitForRevision(){
  const expected=process.env.EXPECT_DEPLOYMENT_SHA;
  if(!expected)return;
  if(!live||!(/^[a-f0-9]{40}$/i).test(expected))throw new Error('Expected a full deployed commit SHA and PORTFOLIO_URL');
  const deadline=Date.now()+180000;
  do {
    const marker=new URL('/deployment.json',origin);
    marker.searchParams.set('verify',expected+'-'+Date.now());
    try {
      const response=await fetch(marker,{cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'});
      if(response.ok&&(await response.json()).commit===expected)return;
    }catch{/* Deployment may still be pending. */}
    await new Promise(r=>setTimeout(r,6000));
  } while(Date.now()<deadline);
  throw new Error('Cloudflare has not exposed deployment.json for '+expected);
}
let browser;
const result={origin,root,passed:[],failed:[],skipped:[],viewportObservations:[]};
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
  page.on('response', response=>{if(new URL(response.url()).origin===origin&&response.status()>=400&&!response.url().endsWith('/favicon.ico')&&response.request().resourceType()!=='document') failedRequests.push(response.status()+' '+response.url());});
  page.on('requestfailed', request=>{
    const failure=request.failure()?.errorText;
    if(new URL(request.url()).origin===origin&&failure!=='net::ERR_ABORTED'){
      failedRequests.push(failure+' '+request.url());
    }
  });
  try{await fn(page, errors, failedRequests);}
  finally{await context.close();}
}
async function goto(page,path){
  const response=await page.goto(origin+path,{waitUntil:'load',timeout:12000});
  assert.equal(response.status(),200);
  assert.equal(new URL(response.url()).origin,origin,'Unexpected host redirect');
  if(expectPagesHeaders){
    const headers=response.headers();
    assert.equal(headers['x-content-type-options'],'nosniff');
    assert.match(headers['content-security-policy']||'', /(?:^|;) *object-src 'none'/);
    assert.match(headers['cache-control']||'', /no-cache|no-store|max-age=0/);
  }
}
function chart(page,name){return page.getByRole('article').filter({has:page.getByRole('heading',{name,exact:true})});}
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
  // CDP evaluation avoids adding an inline script to the site's CSP.
  await page.evaluate((await readFile(require.resolve('axe-core/axe.min.js'),'utf8'))+'\n;void 0;');
  const findings=await page.evaluate(async()=> (await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.slice(0,4).map(n=>({where:n.target,reason:n.failureSummary}))})));
  if(findings.length){result.accessibility??={};result.accessibility[label]=findings;result.failed.push({label:label+' automated accessibility',error:findings.map(v=>v.id+' ('+v.impact+')').join(', ')});}
}
async function assertNoOverflow(page){
  const dimensions=await page.evaluate(()=>({width:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
  assert.ok(Math.max(dimensions.root,dimensions.body)<=dimensions.width+1,JSON.stringify(dimensions));
}
try {
  await waitForRevision();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH, headless:true});
  await check('Homepage: navigation, contact, dashboards, keyboard access',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/');
    assert.ok(await page.getByRole('heading',{level:1}).count());
    const links=page.locator('a[href]');
    for(const [,path] of definitions) {
      const target=new URL(path,origin).href;
      assert.ok(await links.evaluateAll((links,url)=>links.some(link=>link.href===url),target),path+' missing homepage link');
    }
    assert.deepEqual(await page.locator('#prices li').evaluateAll(cards=>cards.map(card=>[
      card.querySelector('h3').textContent,card.querySelector('.price').textContent
    ])), [
      ['Repeat purchase diagnostic','From ₹15,000 per project'],
      ['KPI dashboard starter','From ₹20,000 per project'],
      ['Reconciliation workbook','From ₹12,500 per project']
    ]);
    assert.equal(await page.locator('.site-nav').getByRole('link',{name:'Prices'}).getAttribute('href'),'/#prices');
    assert.equal(await page.getByRole('link',{name:'Request a quote'}).getAttribute('href'),'#contact');
    assert.equal(await page.getByRole('link',{name:'See the cohort example'}).getAttribute('href'),'/dashboards/ecommerce.html#retention');
    assert.ok(await page.locator('a[href^="mailto:"]').count(),'No contact mailto link');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.activeElement.tagName==='A'||document.activeElement.tagName==='BUTTON'),'Keyboard cannot reach an interactive element');
    await page.evaluate(()=>document.activeElement.blur());
    await assertNoOverflow(page);
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    await accessibility(page,'Homepage');
    await page.screenshot({path:evidence+'/homepage-desktop.jpg',type:'jpeg',quality:90});
  }));
  await check('Dashboard index: original routes present',()=>withPage(1440,960,async(page,errors,requests)=>{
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
        await page.locator('[data-charts]').evaluate(node=>node.scrollIntoView());
      await page.screenshot({path:evidence+'/'+name+'-comparisons.jpg'});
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
  await check('Olist: aligned amounts, responsive hourly grid and cohort contrast',()=>withPage(1120,960,async page=>{
    await goto(page,'/dashboards/ecommerce.html');
    const amounts=kpis(page).locator('.metric-value');
    await amounts.first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await amounts.allTextContents(),['99,441','R$13.22M','R$137.04','93.23%','4.09/5']);
    assert.equal(await kpis(page).locator('.precise').innerText(),'R$13,221,498.11');
    const heat=chart(page,'Order timing by weekday').locator('.timing');
    for(const width of [1120,931,768,390,320]){
      await page.setViewportSize({width,height:900});
      const positions=await amounts.evaluateAll(nodes=>nodes.map(el=>({
        row:el.closest('.metric').offsetTop,y:el.getBoundingClientRect().top,overflow:el.scrollWidth-el.clientWidth
      })));
      for(const {row,y,overflow} of positions){
        assert.ok(overflow<=1,'Amount overflows at '+width);
        assert.equal(positions.find(pos=>pos.row===row).y,y,'Amounts do not align at '+width);
      }
      assert.ok(await heat.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const cells=heat.locator('table:visible td');
      assert.equal(await cells.count(),168);
      assert.equal(await cells.evaluateAll(nodes=>nodes.reduce((n,el)=>n+Number(el.textContent),0)),99441);
      assert.ok(await cells.evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)));
    }
    assert.match(await page.locator('.retention-summary').innerText(),/2,801 of 93,358/);
    assert.equal(await page.locator('.cohort .baseline').count(),20);
    assert.ok(await page.locator('.cohort td[data-tip]').evaluateAll(nodes=>new Set(nodes.map(el=>el.style.backgroundColor)).size)>=8);
  }));
  for(const [slug,title,peer] of [
    ['himalaya','Peak exposure and loss','Climbers by peak'],
    ['cfpb-complaints','Recurring issues','Untimely responses and monetary relief'],
    ['hospital-readmissions','Admission source','Admission source volume']
  ]){
    await check('Ranked comparisons: '+title,()=>withPage(1120,920,async page=>{
      await goto(page,'/dashboards/'+slug+'.html');
      const main=chart(page,title),other=chart(page,peer);
      await main.waitFor();
      const labels=article=>article.locator('.bar-row > :first-child').allTextContents();
      const first=await labels(main);
      assert.deepEqual(first,await labels(other));
      if(slug==='himalaya'){
        const widths=await main.locator('.bar-track i').evaluateAll(nodes=>nodes.map(n=>parseFloat(n.style.width)));
        assert.equal(Math.max(...widths),100);
        assert.ok(widths[0]>32&&widths[0]<35);
      }
      const total=await main.locator('details tbody tr').count();
      for(const action of ['Next','Last','First']){
        await page.setViewportSize({width:action==='Last'?320:1120,height:920});
        await main.getByRole('button',{name:action+' page'}).click();
        const names=await labels(main);
        assert.deepEqual(names,await labels(other));
        assert.equal(names[0]===first[0],action==='First');
        for(const item of [main,other]){
          assert.ok(await item.locator('.bar-list,.bar-row,.bar-value').evaluateAll(nodes=>nodes.every(el=>
            el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1)));
        }
        assert.equal(await main.locator('details tbody tr').count(),total);
        await assertNoOverflow(page);
      }
      await main.locator('summary').click();
      const [download]=await Promise.all([page.waitForEvent('download'),main.locator('[data-csv]').click()]);
      assert.equal((await readFile(await download.path(),'utf8')).split(/\r?\n/).length,total+1);
    }));
  }
  await check('Olist: year changes market data, state highlights, retention stays fixed',()=>withPage(1440,960,async page=>{
    await goto(page,'/dashboards/ecommerce.html');
    const orders=page.getByRole('region',{name:'Order metrics'});
    const retention=page.getByRole('region',{name:'Retention across all customers'});
    await retention.waitFor();
    const retentionValue=retention.locator('.metric-value');
    const retentionRows=retention.locator('.heatmap tbody');
    const scatter=chart(page,'Market size vs. basket value').locator('svg circle');
    const marketTable=page.locator('[data-extra] tbody');
    const allMarkets=await marketTable.innerText();
    const cohort=await retentionRows.innerText();
    assert.equal(await retentionValue.innerText(),'3%');
    assert.equal(await orders.getByText('Repeat customers',{exact:true}).count(),0);

    await page.getByRole('combobox',{name:'Purchase year'}).selectOption('2017');
    await orders.getByText('45,101',{exact:true}).waitFor();
    const yearMarkets=await marketTable.innerText();
    assert.notEqual(yearMarkets,allMarkets);
    const scatterValues=()=>scatter.locator('title').allTextContents();
    const yearScatter=await scatterValues();
    const rank=chart(page,'Merchandise value by state');
    const yearRank=await rank.locator('.bar-row').allTextContents();
    await page.getByRole('combobox',{name:'Customer state'}).selectOption('SP');
    await orders.getByText('17,760',{exact:true}).waitFor();
    assert.deepEqual(await scatterValues(),yearScatter);
    assert.deepEqual(await rank.locator('.bar-row').allTextContents(),yearRank);
    assert.equal(await marketTable.innerText(),yearMarkets);
    const pointColor=(state)=>scatter.filter({hasText:new RegExp('^'+state+' ·|^'+state+' •')}).getAttribute('fill');
    assert.notEqual(await pointColor('SP'),await pointColor('RJ'));
    assert.equal(await rank.getByRole('button',{name:'SP',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await retentionRows.innerText(),cohort);
    assert.equal(await retentionValue.innerText(),'3%');
    await reset(page).press('Enter');
    assert.equal(await marketTable.innerText(),allMarkets);
    assert.equal(await retentionRows.innerText(),cohort);
    assert.equal(await reset(page).isDisabled(),true);
  }));
  await check('Olist 320px: keyboard jump and retention table scroll',()=>withPage(320,800,async page=>{
    await goto(page,'/dashboards/ecommerce.html');
    const year=page.getByRole('combobox',{name:'Purchase year'});
    // Native macOS selects open the menu on ArrowDown. Typeahead works across platforms.
    await year.press('2');
    assert.equal(await year.inputValue(),'2016');
    const jump=page.getByRole('link',{name:/Jump to retention/});
    await jump.press('Enter');
    assert.equal(new URL(page.url()).hash,'#retention');
    const retention=page.getByRole('region',{name:'Retention across all customers'});
    assert.equal(await retention.evaluate(el=>el===document.activeElement),true);
    const tabletop=retention.locator('.heatmap');
    const horizontal=await tabletop.evaluate(el=>el.scrollWidth>el.clientWidth);
    assert.equal(horizontal,true);
    await tabletop.press('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('#retention .heatmap').scrollLeft>0);
    await assertNoOverflow(page);
  }));
  await check('Olist: on-time review colors and scatter table units',()=>withPage(1440,960,async page=>{
    await goto(page,'/dashboards/ecommerce.html');
    const reviews=chart(page,'Review mix: on time vs. late');
    await reviews.waitFor();
    assert.deepEqual(await reviews.locator('.chart-legend span').allTextContents(),['On time','Late']);
    assert.deepEqual(await reviews.locator('.chart-legend i').evaluateAll(dots=>dots.map(dot=>dot.style.backgroundColor)),
      ['rgb(85, 154, 255)','rgb(110, 231, 255)']);
    const basket=chart(page,'Market size vs. basket value');
    await basket.getByText('View data',{exact:true}).click();
    const cells=basket.locator('tbody tr').first().getByRole('cell');
    assert.match(await cells.nth(0).innerText(),/^[\d,]+$/);
    assert.match(await cells.nth(1).innerText(),/^R\$/);
  }));
  await check('Olist: single month is centered and KPI notes use singulars',()=>withPage(1440,960,async page=>{
    await goto(page,'/dashboards/ecommerce.html?year=2016&state=RR');
    const monthly=chart(page,'Monthly delivered orders');
    const svg=monthly.locator('svg');
    const plot=svg.locator('line').first();
    const point=svg.locator('circle');
    await point.waitFor();
    assert.equal(await point.count(),1);
    assert.equal(Number(await point.getAttribute('cx')),
      (Number(await plot.getAttribute('x1'))+Number(await plot.getAttribute('x2')))/2);
    assert.equal(await svg.locator('text').last().getAttribute('text-anchor'),'middle');
    await kpis(page).getByText('1 eligible delivery',{exact:true}).waitFor();
    await page.getByRole('combobox',{name:/customer state/i}).selectOption('PB');
    await kpis(page).getByText('1 reviewed order',{exact:true}).waitFor();
  }));
  await check('Airbnb: ZIP deep link reloads and a single point stays local',()=>withPage(1440,960,async(page,errors,requests)=>{
    const path='/dashboards/airbnb.html?zip=98101';
    await goto(page,path);
    const listingCount=page.locator('[data-kpis] .metric-value').first();
    await listingCount.waitFor();
    assert.equal(await listingCount.innerText(),'201');
    await page.reload();
    await listingCount.waitFor();
    assert.equal(await listingCount.innerText(),'201');
    assert.equal(await page.getByRole('combobox',{name:'ZIP code'}).inputValue(),'98101');
    assert.equal(new URL(page.url()).search,'?zip=98101');
    const svg=chart(page,'Where the listing sample is concentrated').locator('svg');
    const labels=await svg.locator('.graph-text').allTextContents();
    const ticks=(offset)=>labels.slice(offset,offset+5).map(Number);
    for(const axis of [ticks(0),ticks(5)]){
      const span=Math.max(...axis)-Math.min(...axis);
      assert.ok(span>=0.03&&span<=0.06,'Unexpected map span: '+axis.join(', '));
    }
    assert.equal(await svg.locator('circle').count(),1);
    assert.equal(await page.locator('[data-retention]').count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  }));
  await check('Airbnb: no-match combination distinguishes missing data from zero value',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/dashboards/airbnb.html?zip=98101&room=0&bed=4');
    const listingCount=page.locator('[data-kpis] .metric-value').first();
    await listingCount.waitFor();
    assert.equal(await listingCount.innerText(),'0');
    assert.match(await page.locator('[data-filter-note]').innerText(),/no listings match/i);
    for(const title of ['Calendar value by month','Where the listing sample is concentrated']){
      const c=chart(page,title);
      assert.equal(await c.locator('.chart-empty').innerText(),'No observations for this selection.');
    }
    await reset(page).click(); await contains(page,/3,818/);
    assert.equal(new URL(page.url()).search,'');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  }));
  await check('Video games: publisher precision and genre heatmap selection',()=>withPage(1440,960,async page=>{
    await goto(page,'/dashboards/videogames.html');
    const publishers=chart(page,'Leading publishers');
    await publishers.waitFor();
    assert.match(await publishers.locator('.chart-desc').innerText(),/\b70\.1% of selected units/);
    const heatmap=chart(page,'Where each genre sells').locator('.heatmap');
    assert.equal(await heatmap.locator('.is-highlighted').count(),0);
    const rows=await heatmap.locator('tbody tr').count();
    await chooseMatching(await filterSelect(page,/genre/i),/^Action$/);
    const selected=heatmap.locator('tr.is-highlighted');
    assert.equal(await selected.count(),1);
    assert.match(await selected.getByRole('rowheader').innerText(),/Action\s+Selected/);
    assert.equal(await heatmap.locator('tbody tr').count(),rows);
    await accessibility(page,'Video games with selected genre');
    await reset(page).click();
    assert.equal(await heatmap.locator('.is-highlighted').count(),0);
    assert.equal(await page.locator('[data-retention]').count(),0);
  }));
  await check('Game dashboard: inverted range and recovery',()=>withPage(1440,960,async(page,errors,requests)=>{
    await goto(page,'/dashboards/videogames.html?from=2020&to=1980');
    await page.getByRole('combobox',{name:/Release year from/i}).waitFor();
    const dashboard=page.locator('main');
    assert.match(await dashboard.innerText(),/year range is invalid/i);
    assert.equal(await dashboard.locator('.chart-empty').count(),7);
    assert.equal(await chart(page,'Regional sales mix').locator('.bar-row').count(),0);
    await reset(page).click();
    await contains(page,/16,598/);assert.equal(new URL(page.url()).search,'');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  }));
  await check('Redesign: peak controls, reduced motion, animation and drill-through',()=>withPage(1440,900,async(page,errors,requests)=>{
    await goto(page,'/');
    const play=page.getByRole('button',{name:'Play terrain animation'});
    await play.waitFor({timeout:9000});
    const frame=()=>page.locator('canvas').evaluate(c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let total=0;
      for(let i=0;i<data.length;i+=64)total+=data[i];
      return total;
    });
    const first=await frame();
    assert.ok(first>0);
    await play.click();
    await page.waitForFunction(start=>{
      const c=document.querySelector('canvas');
      const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let sum=0;
      for(let i=0;i<d.length;i+=64)sum+=d[i];
      return sum!==start;
    },first,{timeout:3000});
    await page.getByRole('button',{name:'Pause terrain animation'}).click();
    for(const name of ['Ama Dablam','Annapurna I','Everest']){
      await page.getByRole('button',{name:'Next peak'}).click();
      await page.locator('#peak-name').filter({hasText:name}).waitFor({timeout:6000});
    }
    await page.getByRole('button',{name:'Previous peak'}).click();
    await page.locator('#peak-name').filter({hasText:'Annapurna I'}).waitFor();
    await page.locator('.feature-link').click();
    await page.locator('#filter-peak').waitFor();
    assert.equal(await page.locator('#filter-peak').inputValue(),'Annapurna I · ANN1');
    assert.deepEqual([...errors,...requests],[]);
  }));
  await check('Terrain: static first on mobile with working play and pause',async()=>{
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    try {
      const page=await context.newPage();
      await goto(page,'/');
      const play=page.getByRole('button',{name:'Play terrain animation'});
      await play.waitFor({timeout:9000});
      const frame=()=>page.locator('canvas').evaluate(c=>{
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let total=0;
        for(let i=0;i<pixels.length;i+=64)total+=pixels[i];
        return total;
      });
      const initial=await frame();
      assert.ok(initial>0);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await frame(),initial);
      await play.click();
      await page.waitForFunction(start=>{
        const c=document.querySelector('canvas'), data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let total=0;
        for(let i=0;i<data.length;i+=64)total+=data[i];
        return total!==start;
      },initial,{timeout:3500});
      await page.getByRole('button',{name:'Pause terrain animation'}).click();
      await play.waitFor();
      await page.getByRole('button',{name:'Next peak'}).click();
      await page.locator('#peak-name').filter({hasText:'Ama Dablam'}).waitFor({state:'attached',timeout:6000});
    } finally { await context.close(); }
  });
  await check('Redesign: mobile menu, case studies and six-tool comparison',()=>withPage(390,844,async(page,errors,requests)=>{
    await goto(page,'/');
    const menu=page.getByRole('button',{name:'Navigation menu'});
    await menu.press('Enter');
    assert.ok(await page.locator('.site-nav a').first().evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    await menu.click();
    assert.equal(await menu.getAttribute('aria-expanded'),'true');
    await page.locator('.site-nav a[href="/#skills"]').click();
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    await page.locator('.study .plot svg').last().waitFor({state:'attached'});
    assert.equal(await page.locator('.study .plot svg').count(),3);
    const choices=page.locator('.sample button');
    assert.equal(await choices.count(),6);
    for(const button of await choices.all()){
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.match(await page.locator('.sample code').innerText(),/summits/i);
      await assertNoOverflow(page);
    }
    await page.locator('.sample a').click();
    await page.getByRole('tab',{name:'Tableau',selected:true}).waitFor({timeout:7000});
    assert.deepEqual([...errors,...requests],[]);
  }));
  await check('Redesign: search within library domains and clear results',()=>withPage(390,844,async(page,errors,requests)=>{
    await goto(page,'/dashboards/');
    const box=page.getByRole('searchbox');
    await box.fill('taxi');
    assert.equal(await page.locator('.library-card:visible').count(),1);
    await page.getByRole('button',{name:'Commercial',exact:true}).click();
    assert.ok(await page.locator('.empty-results').isVisible());
    await box.fill('');
    assert.equal(await page.locator('.library-card:visible').count(),4);
    await assertNoOverflow(page);
    assert.deepEqual([...errors,...requests],[]);
  }));
  await check('Redesign: hover a chart mark and dismiss the tooltip',()=>withPage(320,870,async page=>{
    await goto(page,'/dashboards/superstore.html');
    await page.locator('.bar-track').first().hover();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const tooltip=page.locator('.chart-tip');
    assert.ok(await tooltip.isVisible());
    assert.match(await tooltip.textContent(),/Margin/);
    await page.keyboard.press('Escape');
    assert.ok(await tooltip.isHidden());
  }));
  const additions = ['himalaya','india-trade','superstore','cfpb-complaints','flight-delays',
    'nyc-taxi','owid-energy','worldbank-fiscal','supply-chain','hospital-readmissions'];
  await check('Library: domain filters',()=>withPage(390,844,async page=>{
    await goto(page,'/dashboards/');
    for(const [i,count] of [13,4,3,3,3].entries()){
      await page.locator('#domains button').nth(i).click();
      assert.equal(await page.locator('.library-card:visible').count(),count);
    }
    await page.locator('#domains button').first().click();
    assert.equal(await page.locator('.library-figure svg > *').count()>13,true);
  }));
  for(const name of ['ecommerce','airbnb','videogames',...additions]){
    const path='/dashboards/'+name+'.html';
    await check('Library: '+name,()=>withPage(1440,900,async(page,errors,requests)=>{
      page.setDefaultTimeout(10000);
      const external=[];
      page.on('request',r=>{ if(r.resourceType()==='script' && new URL(r.url()).origin!==origin) external.push(r.url()); });
      await goto(page,path);
      const selects=page.locator('main select');
      await selects.first().waitFor();
      await assertNoOverflow(page);
      assert.ok(await page.locator('.chart svg, .bar-list, .heatmap').count()>=4);
      assert.equal(await page.locator('.chart img,script:not([type=module])').count(),0);
      assert.doesNotMatch(await kpiText(page),/NaN|undefined|Infinity/);
      const tabs=page.getByRole('tab');
      assert.deepEqual(await tabs.allTextContents(),['Python','R','Databricks','Excel','Power BI','Tableau']);
      await page.getByRole('link',{name:'Jump to code ↓'}).click();
      await tabs.first().focus();
      for(let i=0;i<6;i++){
        assert.equal(await tabs.nth(i).getAttribute('aria-selected'),'true');
        const panel=page.getByRole('tabpanel');
        assert.equal(await panel.count(),1);
        assert.ok((await panel.locator('code').first().textContent()).length>100);
        await page.keyboard.press('ArrowRight');
      }
      await page.keyboard.press('ArrowLeft');
      assert.equal(await tabs.last().getAttribute('aria-selected'),'true');
      await page.keyboard.press('Home');
      await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
      const copy=page.getByRole('tabpanel').getByRole('button',{name:'Copy'}).first();
      await copy.click();
      await page.getByText('Copied',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await page.locator('#code code').first().textContent());
      await page.screenshot({path:evidence+'/'+name+'-code.jpg'});
      const action=page.locator('.chart-actions').first();
      await action.locator('summary').click();
      const [download]=await Promise.all([page.waitForEvent('download'),action.locator('[data-csv]').click()]);
      assert.ok((await readFile(await download.path(),'utf8')).split(/\r?\n/).length>=2);
      if(additions.includes(name)){
        assert.equal(await selects.count(),3);
        await page.locator('[data-filter-key]').first().click();
        assert.ok(new URL(page.url()).search);
        await reset(page).click();
        for(let i=0;i<3;i++){
          const control=selects.nth(i);
          await control.selectOption({index:1});
          const query=new URL(page.url()).searchParams;
          assert.equal(query.get(await control.getAttribute('name')),await control.inputValue());
          if(i===0){
            const selected=await control.inputValue();
            await page.reload();
            await control.waitFor();
            assert.equal(await control.inputValue(),selected);
          }
          await reset(page).click();
        }
        await accessibility(page,name);
      }
      await page.locator('[data-charts]').evaluate(node=>node.scrollIntoView());
      await page.screenshot({path:evidence+'/'+name+'-comparisons.jpg'});
      await page.evaluate(()=>scrollTo(0,0));
      await page.screenshot({path:evidence+'/'+name+'-overview.jpg'});
      for(const width of [768,390,320]){
        await page.setViewportSize({width,height:844});
        // Wait for responsive media queries and font metrics after a desktop resize.
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await assertNoOverflow(page);
        if(width===390)await page.screenshot({path:evidence+'/'+name+'-mobile.jpg'});
      }
      assert.deepEqual([...errors,...requests,...external],[]);
    }));
  }
  for(const [width,height] of [[320,844],[390,844],[768,1024],[1440,900],[1920,1080]]){
    for(const [label,path] of [['Homepage','/'],['Dashboards index','/dashboards/'],...definitions]){
      await check(label+' '+width+'px: no page overflow',()=>withPage(width,height,async(page,errors,requests)=>{
        await goto(page,path);
        if(definitions.some(x=>x[1]===path)) await page.locator('main select').first().waitFor({timeout:6500});
        await assertNoOverflow(page);
        assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
        result.viewportObservations.push(await page.evaluate(()=>{
          const nav=performance.getEntriesByType('navigation')[0];
          return {path:location.pathname,width:innerWidth,height:innerHeight,
            domContentLoadedMs:Math.round(nav?.domContentLoadedEventEnd??0),
            loadMs:Math.round(nav?.loadEventEnd??0)};
        }));
        if(width!==320) await page.screenshot({path:evidence+'/'+label.toLowerCase().replace(/\s/g,'-')+'-'+width+'x'+height+'.jpg',type:'jpeg',quality:90});
      }));
    }
  }
  if(expectPagesHeaders||await stat(resolve(root,'404.html')).catch(()=>false)){
    await check('Unknown URL returns a 404 with working recovery navigation',()=>withPage(390,844,async page=>{
      const response=await page.goto(origin+'/_portfolio_missing_404_test_/path');
      assert.equal(response.status(),404);
      const recover=page.locator('a[href="/"]').first();
      await recover.waitFor();
      await recover.click();
      await page.getByRole('heading',{level:1}).waitFor();
      assert.equal(new URL(page.url()).pathname,'/');
    }));
  }
} finally {
  await browser?.close();
  if(server)await new Promise(r=>server.close(r));
  await writeFile(evidence+'/results.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({passes:result.passed.length,failures:result.failed.length,skips:result.skipped, accessibility:result.accessibility},null,2));
}
if(result.failed.length||result.skipped.length||!result.passed.length) process.exitCode=1;
