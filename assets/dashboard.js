import olist from './models/olist.js';
import airbnb from './models/airbnb.js';
import videogames from './models/videogames.js';

import himalaya from './models/himalaya.js';
import indiaTrade from './models/india-trade.js';
import superstore from './models/superstore.js';
import complaints from './models/cfpb-complaints.js';
import flights from './models/flight-delays.js';
import taxi from './models/nyc-taxi.js';
import energy from './models/owid-energy.js';
import fiscal from './models/worldbank-fiscal.js';
import supply from './models/supply-chain.js';
import hospital from './models/hospital-readmissions.js';

const definitions={olist,airbnb,videogames,
 'himalaya':himalaya,
 'india-trade':indiaTrade,
 'superstore':superstore,
 'cfpb-complaints':complaints,
 'flight-delays':flights,
 'nyc-taxi':taxi,
 'owid-energy':energy,
 'worldbank-fiscal':fiscal,
 'supply-chain':supply,
 'hospital-readmissions':hospital,
};
import {enhanceCode} from './code.js';
enhanceCode(document.querySelector('#code'));
const root=document.querySelector('[data-dashboard]');
const definition=definitions[root.dataset.dashboard];
const esc=(text)=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#559aff','#6ee7ff','#b5a3ff','#eef6ff','#6985ff','#a6c9ff'];
const seriesColor=(series,i)=>/^#[0-9a-f]{6}$/i.test(series.color??'')?series.color:colors[i%colors.length];
const isNumber=(x)=>typeof x==='number'&&Number.isFinite(x);
const fmt=(value,format='number',short=false)=>{
 if(!isNumber(value))return value??'—';
 if(format==='percent')return new Intl.NumberFormat('en-US',{maximumFractionDigits:short?1:2}).format(value)+'%';
 if(format==='million')return new Intl.NumberFormat('en-US',{maximumFractionDigits:short?1:2}).format(value)+'M';
 const compact=short&&Math.abs(value)>=1000;
 const opts={maximumFractionDigits:format==='decimal'?2:short?1:2,...(compact?{notation:'compact'}:{})};
 if(['usd','brl','inr'].includes(format))Object.assign(opts,{style:'currency',currency:format.toUpperCase(),currencyDisplay:'narrowSymbol'});
 const unit={per1k:' / 1k',days:' d',tco2:' tCO₂',minutes:' min'}[format]??'';
 return new Intl.NumberFormat('en-US',opts).format(value)+unit;
};
const dom={filters:root.querySelector('#dashboard-filters'),status:root.querySelector('#dashboard-status'),loading:root.querySelector('#dashboard-loading'),body:root.querySelector('#dashboard-content'),kpis:root.querySelector('[data-kpis]'),charts:root.querySelector('[data-charts]'),retention:root.querySelector('[data-retention]'),extra:root.querySelector('[data-extra]')};
const showChartLabel=(str)=>str.length>23?str.slice(0,21)+'…':str;
const csvs=new Map();
const btn=(id)=>'<button class="csv-button" type="button" data-csv="'+id+'">Download CSV</button>';
function recordCSV(id,title,columns,rows){csvs.set(id,{title,columns,rows});return btn(id)}
function download(id){
 const entry=csvs.get(id);
 if(!entry)return;
 const cell=(x)=>{
   if(x==null)return '';
   let text=String(x);
   if(typeof x==='string'&&/^[=+\-@\t\r\n]/.test(text))text="'"+text;
   return '"'+text.replace(/"/g,'""')+'"';
 };
 const csv=[entry.columns,...entry.rows].map(row=>row.map(cell).join(',')).join('\r\n');
 const link=document.createElement('a');
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
 link.href=url;link.download=entry.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.csv';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
root.addEventListener('click',event=>{const target=event.target.closest('[data-csv]');if(target)download(target.dataset.csv)});
function table(title,columns,rows,print=(value)=>value??'—'){
 return '<div class="table-wrap" tabindex="0" role="region" aria-label="'+esc(title)+'"><table aria-label="'+esc(title)+'"><thead><tr>'+columns.map(col=>'<th scope="col">'+esc(col)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i===0?'<th scope="row">'+esc(v)+'</th>':'<td>'+esc(print(v,i))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function details(id,title,columns,rows,print){
 return '<details class="chart-actions" data-chart-index="'+id+'"><summary>View data</summary>'+table(title,columns,rows,print)+recordCSV(id,title,columns,rows)+'</details>';
}
function bounds(values,{zero=false,singletonSpan}={}){
 const safe=values.filter(isNumber);
 if(!safe.length)return [0,1];
 const a=Math.min(...safe),b=Math.max(...safe);
 if(a===b&&!zero){
  const half=(singletonSpan??Math.max(Math.abs(a)*.02,.04))/2;
  return [a-half,a+half];
 }
 const span=(b-a)||Math.abs(b)||1;
 return [zero?Math.min(0,a):a-span*.05,(zero?Math.max(0,b):b)+span*.09];
}
const axes=(scale,min,max,l,t,r,b,unit)=>{
 let out='';
 for(let i=0;i<5;i++){
  const val=min+(max-min)*i/4,y=scale(val);
  out+='<line class="graph-grid" x1="'+l+'" x2="'+r+'" y1="'+y+'" y2="'+y+'"/><text class="graph-text" x="'+(l-7)+'" y="'+(y+4)+'" text-anchor="end">'+esc(fmt(val,unit,true))+'</text>';
 }
 return out+'<line class="graph-grid" x1="'+l+'" x2="'+l+'" y1="'+t+'" y2="'+b+'"/>';
};
function svgGraph(chart){
 const width=chart.wide?850:450,height=chart.wide?245:247,l=58,r=width-19,t=17,b=height-(chart.type==='scatter'?61:38);
 const isScatter=chart.type==='scatter';
 const xValues=isScatter?chart.series[0]?.values??[]:chart.labels.map((_,i)=>i);
 const yValues=isScatter?chart.series[1]?.values??[]:chart.series.flatMap(s=>s.values);
 const [paddedXmin,xmax]=isScatter?bounds(xValues,{singletonSpan:chart.singletonSpans?.[0]}):[0,Math.max(1,chart.labels.length-1)];
 const xmin=isScatter&&xValues.filter(isNumber).every(value=>value>=0)?Math.max(0,paddedXmin):paddedXmin;
 const [ymin,ymax]=bounds(yValues,{zero:!isScatter,singletonSpan:chart.singletonSpans?.[1]});
 const singleCategory=!isScatter&&chart.labels.length===1;
 const X=(v)=>singleCategory?(l+r)/2:l+(v-xmin)*(r-l)/(xmax-xmin);
 const Y=(v)=>b-(v-ymin)*(b-t)/(ymax-ymin);
 let tags=axes(Y,ymin,ymax,l,t,r,b,chart.format);
 const label=(value,i)=>'<text class="graph-text" x="'+X(value)+'" y="'+(b+20)+'" text-anchor="'+(singleCategory?'middle':i===0?'start':i===4?'end':'middle')+'">'+esc(isScatter?fmt(value,'decimal',true):showChartLabel(String(chart.labels[value])))+'</text>';
 if(isScatter){
  for(let i=0;i<5;i++)tags+=label(xmin+(xmax-xmin)*i/4,i);
  tags+='<text class="graph-axis-title" x="'+((r+l)/2)+'" y="'+(height-7)+'" text-anchor="middle">'+esc(chart.series[0]?.name)+'</text>';
  tags+='<text class="graph-axis-title" x="'+l+'" y="10">'+esc(chart.series[1]?.name)+'</text>';
  tags+=chart.labels.map((name,i)=>{
   if(!isNumber(xValues[i])||!isNumber(yValues[i]))return '';
   const high=String(name)===String(chart.highlight),color=high?'#6ee7ff':'#559aff';
   return '<circle cx="'+X(xValues[i])+'" cy="'+Y(yValues[i])+'" r="'+(high?6:4)+'" fill="'+color+'" opacity="'+(chart.highlight && !high ? .45 : .9)+'" stroke="#0b1c3a" stroke-width=".6"><title>'+esc(name+' • '+fmt(xValues[i],'decimal')+' / '+fmt(yValues[i],chart.format))+'</title></circle>';
  }).join('');
 }else{
  const ticks=[...new Set(Array.from({length:5},(_,i)=>Math.round((chart.labels.length-1)*i/4)))];
  tags+=ticks.map((v,i)=>label(v,i===ticks.length-1&&i!==0?4:i)).join('');
  chart.series.forEach((s,si)=>{
   const color=seriesColor(s,si);
   let d='',prev=false,marks='';
   s.values.forEach((value,i)=>{
    if(!isNumber(value)){prev=false;return;}
    const pos=X(i)+' '+Y(value);
    d+=(prev?' L':' M')+pos;prev=true;
    marks+='<circle cx="'+X(i)+'" cy="'+Y(value)+'" r="'+(chart.labels.length>35?2:3)+'" fill="'+color+'"><title>'+esc(chart.labels[i]+' • '+s.name+': '+fmt(value,chart.format))+'</title></circle>';
   });
   tags+='<path pathLength="1" d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'+marks;
  });
 }
 return '<svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(chart.title+'; exact values in View data')+'">'+tags+'</svg>';
}
function barGraph(chart,id,page){
 const {size=12,group=id,localScale=false,stacked=false}=chart.paging??{};
 const count=chart.labels.length;
 const last=Math.ceil(count/size)-1;
 // Deep links should open the page that contains the highlighted category.
 page??=Math.max(0,Math.floor(chart.labels.indexOf(chart.highlight)/size));
 const start=page*size,end=Math.min(start+size,count);
 const values=chart.series.flatMap(s=>(localScale?s.values.slice(start,end):s.values).filter(isNumber));
 const min=Math.min(0,...values), max=Math.max(0,...values), span=max-min||1;
 const nav=(symbol,label,target)=>'<button type="button" aria-label="'+label+' page" data-page="'+target+'"'+(target<0||target>last||target===page?' disabled':'')+'>'+symbol+'</button>';
 const pager=last>0?'<div class="pager" data-group="'+esc(group)+'" data-chart="'+id+'"><span aria-live="polite">'+(start+1)+'–'+end+' of '+count+'</span>'+
   nav('«','First',0)+nav('‹','Previous',page-1)+nav('›','Next',page+1)+nav('»','Last',last)+'</div>':'';
 const scale=localScale?'<div class="bar-scale">'+(max?'Page scale &nbsp; 0 – '+esc(fmt(max,chart.format)):'No positive rates on this page')+'</div>':'';
 const rows=chart.labels.slice(start,end).map((label,offset)=>{
   const i=start+offset;
   const all=chart.series.map(s=>s.values[i]);
   const marks=all.map((v,j)=>{
    const amount=isNumber(v)?v:0;
    const left=100*(Math.min(0,amount)-min)/span;
    const color=amount<0?'#b5a3ff':seriesColor(chart.series[j],j);
    const tip=label+' · '+chart.series[j].name+' · '+fmt(v,chart.format);
    return '<span class="bar-track" data-tip="'+esc(tip)+'"><i style="margin-left:'+left+'%;width:'+100*Math.abs(amount)/span+'%;background:'+color+'"></i></span>';
   }).join('');
   const values=all.map(v=>localScale&&isNumber(v)?v.toFixed(2)+' / 1k':fmt(v,chart.format,!stacked)).join(' / ');
   const k=String(label)===String(chart.highlight);
   const category=chart.filterKey?'<button type="button" class="bar-select" data-filter-key="'+esc(chart.filterKey)+'" data-filter-value="'+esc(label)+'" aria-pressed="'+k+'">'+esc(label)+'</button>':'<span>'+esc(label)+'</span>';
   return '<div class="bar-row'+(k?' is-highlighted':'')+'">'+category+'<div class="bar-group">'+marks+'</div><span class="bar-value">'+esc(values)+'</span></div>';
 }).join('');
 const long=stacked||chart.labels.some(label=>String(label).length>26);
 return pager+scale+'<div class="bar-list'+(chart.series.length>1?' multiple':'')+(long?' stacked':'')+'">'+rows+'</div>';
}
// The first purchase is always 100%. Only subsequent purchases set the range.
const heatColors=['#11213b','#162e54','#183d75','#1a4b9c','#245cc5','#3369d3','#5799ff','#67baff','#77d7ff','#a3f0ff'];
function heatGraph(chart){
 const {cohort,timing,heatRows,labels,format}=chart;
 const max=Math.max(0,...heatRows.flatMap(row=>row.values.slice(cohort?1:0).filter(isNumber)));
 function cell(row,i){
  const v=row.values[i];
  if(!isNumber(v))return '<td class="unobserved">—</td>';
  if(cohort&&i===0)return '<td class="baseline">100%</td>';
  const level=Math.round(v/(max||1)*(heatColors.length-1));
  const value=cohort?v.toFixed(2)+'%':timing?String(v):fmt(v,format);
  const tip=row.label+' · '+labels[i]+' · '+fmt(v,format);
  return '<td data-tip="'+esc(tip)+'" style="background:'+heatColors[level]+';color:'+(level<6?'#fff':'#030e20')+'">'+esc(value)+'</td>';
 }
 function matrix(transposed){
  const columns=transposed?heatRows.map(r=>r.label):timing?labels.map(hour=>hour.slice(0,2)):labels;
  const head=columns.map((l,i)=>{
   const name=cohort?'<span class="full-month">'+esc(l)+'</span><span class="short-month">M'+i+'</span>':esc(l);
   return '<th scope="col">'+name+'</th>';
  }).join('');
  const rows=transposed?labels.map((h,i)=>'<tr><th scope="row">'+h.slice(0,2)+'</th>'+heatRows.map(row=>cell(row,i)).join('')+'</tr>'):
    heatRows.map(row=>{
     const selected=row.label===chart.highlight;
     return '<tr'+(selected?' class="is-highlighted"':'')+'><th scope="row">'+esc(row.label)+(selected?'<span class="heat-selected">Selected</span>':'')+'</th>'+row.values.map((_,i)=>cell(row,i)).join('')+'</tr>';
    });
  return '<table class="'+(transposed?'vertical':'horizontal')+'" aria-label="'+esc(chart.title)+'"><thead><tr><th scope="col">'+(cohort?'Cohort':timing?'Hour':'Segment')+'</th>'+head+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
 }
 const ramp=heatColors.map(color=>'<i style="background:'+color+'"></i>').join('');
 const legend='<div class="heat-legend"><span>'+fmt(0,format)+'</span><span class="ramp">'+ramp+'</span><span>'+esc(fmt(max,format))+(timing?' orders':'')+'</span>'+(timing?'':'<span>— No observation</span>')+'</div>';
 return legend+'<div class="table-wrap heatmap'+(timing?' timing':cohort?' cohort':'')+'" tabindex="0" role="region" aria-label="'+esc(chart.title+' heatmap')+'">'+matrix(false)+(timing?matrix(true):'')+'</div>';
}
function retentionSummary(metric,chart){
 const months=chart.heatRows.filter(row=>isNumber(row.values[1]));
 if(!months.length||!metric.buyers)return '<p class="chart-desc">No observed first-month rates.</p>';
 const best=months.reduce((a,b)=>b.values[1]>a.values[1]?b:a);
 const monthName=label=>new Date(label+'-01T00:00Z').toLocaleString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
 const trend=months.map(row=>{
   const tip=monthName(row.label)+' · '+row.values[1].toFixed(2)+'%';
   return '<i data-tip="'+esc(tip)+'" style="height:'+100*row.values[1]/(best.values[1]||1)+'%"'+(row===best?' class="peak"':'')+'></i>';
 }).join('');
 return '<div class="retention-summary"><div class="repeat-share"><div class="repeat-ring" style="--share:'+100*metric.repeat/metric.buyers+'%"><strong class="metric-value">'+esc(metric.value)+'</strong></div>'+
   '<div><h3>Repeat customers</h3><p><strong>'+fmt(metric.repeat)+'</strong> of '+fmt(metric.buyers)+' customers bought again.</p></div></div>'+
   '<div class="return-trend"><h3>Month 1 return rate</h3><p>The '+monthName(best.label)+' cohort led at <strong>'+best.values[1].toFixed(2)+'%</strong>.</p>'+
   '<div class="spark" aria-hidden="true">'+trend+'</div><div class="spark-axis"><span>'+monthName(months[0].label)+'</span><span>'+monthName(months.at(-1).label)+'</span></div></div></div>';
}
function renderChart(chart,id){
 const heat=chart.type==='heatmap',scatter=chart.type==='scatter',rows=heat?chart.heatRows.map(r=>[r.label,...r.values]):chart.labels.map((label,i)=>[label,...chart.series.map(s=>s.values[i])]);
 const columns=heat?[chart.timing?'Weekday':chart.cohort?'Cohort':'Segment',...chart.labels]:['Category',...chart.series.map(s=>s.name)];
 const legend=!heat&&!scatter&&(chart.series.length>1||chart.paging?.group==='issues')?'<div class="chart-legend">'+chart.series.map((s,i)=>'<span><i class="legend-dot" style="background:'+seriesColor(s,i)+'"></i>'+esc(s.name)+'</span>').join('')+'</div>':'';
 const content=!rows.length?'<p class="chart-empty">No observations for this selection.</p>':heat?heatGraph(chart):chart.type==='bar'?barGraph(chart,id):svgGraph(chart);
 return '<article class="chart'+(chart.wide?' chart--wide':'')+(chart.paging?.stacked?' chart--paired':'')+'" aria-labelledby="chart-'+id+'"><h3 id="chart-'+id+'">'+esc(chart.title)+'</h3><p class="chart-desc">'+esc(chart.description)+'</p>'+legend+'<div class="chart-viz">'+content+'</div>'+details(id,chart.title,columns,rows,(v,i)=>fmt(v,scatter&&i===1?'decimal':chart.format))+'</article>';
}
function metric(item,index){
 const exact=item.exact??(item.format?fmt(item.value,item.format):item.value);
 const value=item.format?fmt(item.value,item.format,Math.abs(item.value)>=1e6):item.value;
 const precise=item.exact&&exact!==value?'<span class="precise">'+esc(exact)+'</span>':'';
 const size=String(value).length>9?' long':'';
 return '<div class="metric" data-metric="'+index+'"><span class="metric-label">'+esc(item.label)+'</span><span class="metric-amount"><strong class="metric-value'+size+'" title="'+esc(exact)+'">'+esc(value)+'</strong></span><span class="metric-note">'+precise+esc(item.note)+'</span></div>';
}
function init(data){
 const initial=new URL(location.href);
 const inputs=definition.filters.map(f=>{
  const choices=typeof f.options==='function'?f.options(data):f.options;
  const options=[{value:'all',label:f.allLabel},...choices];
  const value=initial.searchParams.get(f.key)??'all';
  return {...f,options,value:options.some(o=>String(o.value)===value)?value:'all'};
 });
 dom.filters.innerHTML=inputs.map(f=>'<div class="filter-field"><label for="filter-'+esc(f.key)+'">'+esc(f.label)+'</label><select id="filter-'+esc(f.key)+'" name="'+esc(f.key)+'">'+f.options.map(o=>'<option value="'+esc(o.value)+'"'+(String(o.value)===f.value?' selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></div>').join('')+'<button class="button button-secondary" type="reset">Reset filters</button>';
 const reset=dom.filters.querySelector('button');
 const getState=()=>Object.fromEntries(inputs.map(f=>[f.key,dom.filters.elements[f.key].value]));
 let charts;
 // Paired rate and volume charts always show the same set of categories.
 dom.charts.addEventListener('click',event=>{
  const control=event.target.closest('button[data-page]');
  if(!control)return;
  const source=control.closest('.pager');
  for(const pager of dom.charts.querySelectorAll('.pager')){
   const {group,chart}=pager.dataset;
   if(group!==source.dataset.group)continue;
   const viz=pager.parentElement;
   viz.innerHTML=barGraph(charts[chart],chart,Number(control.dataset.page));
   if(pager===source){
    const buttons=[...viz.querySelectorAll('.pager button:enabled')];
    const next=buttons.find(b=>b.ariaLabel===control.ariaLabel)??buttons[0];
    next.focus({preventScroll:true});
   }
  }
 });
 function render(){
  const state=getState(),m=definition.model(data,state);
  charts=m.charts;
  const filtering=Object.values(state).some(value=>value!=='all');
  const active=inputs.filter(f=>state[f.key]!=='all').map(f=>f.options.find(o=>String(o.value)===state[f.key])?.label).filter(Boolean);
  reset.disabled=!filtering;
  dom.status.textContent=m.context||(active.length?active.join(' · '):'Full dataset');
  const note=root.querySelector('[data-filter-note]');
  note.textContent=m.note??'';note.hidden=!m.note;
  const isOlist=definition===olist;
  const fullMetric=isOlist?m.kpis.find(k=>k.label==='Repeat customers'):null;
  const retainedIndex=isOlist?m.charts.findIndex(c=>/cohort retention/i.test(c.title)):-1;
  dom.kpis.innerHTML=m.kpis.filter(k=>k!==fullMetric).map(metric).join('');
  const open=new Set([...root.querySelectorAll('details[open][data-chart-index]')].map(node=>node.dataset.chartIndex));
  csvs.clear();
  dom.charts.innerHTML=m.charts.map((chart,i)=>i===retainedIndex?'':renderChart(chart,String(i))).join('');
  if(fullMetric&&retainedIndex>=0){
   dom.retention.hidden=false;
   // This DOM is independent of filters, so it retains focus and disclosure state.
   const rendered=renderChart(m.charts[retainedIndex],String(retainedIndex));
   if(!dom.retention.querySelector('.chart')){
    dom.retention.innerHTML='<h2 class="section-heading" id="retention-title">Retention across all customers</h2><p class="chart-desc">Full dataset · Year and state filters do not apply.</p>'+retentionSummary(fullMetric,m.charts[retainedIndex])+rendered;
   }
  }
  if(m.table){
   const t=m.table;
   dom.extra.hidden=false;
   dom.extra.innerHTML='<h2 class="section-heading">'+esc(t.title)+'</h2>'+table(t.title,t.columns,t.rows)+recordCSV('market-details',t.title,t.columns,t.rows);
  }else dom.extra.hidden=true;
  for(const detail of root.querySelectorAll('details[data-chart-index]'))if(open.has(detail.dataset.chartIndex))detail.open=true;
  const next=new URL(location.href);
  for(const f of inputs){
   if(state[f.key]==='all')next.searchParams.delete(f.key);
   else next.searchParams.set(f.key,state[f.key]);
  }
  const full=next.pathname+next.search+next.hash;
  if(full!==location.pathname+location.search+location.hash)history.replaceState(null,'',full);
 }
 dom.filters.addEventListener('change',render);
 dom.charts.addEventListener('click',event=>{
  const button=event.target.closest('[data-filter-key]');
  if(!button)return;
  const key=button.dataset.filterKey,value=button.dataset.filterValue;
  const select=dom.filters.elements[key];
  if(!select||![...select.options].some(option=>option.value===value))return;
  select.value=select.value===value?'all':value;
  render();
  [...dom.charts.querySelectorAll('[data-filter-key]')].find(control=>control.dataset.filterKey===key&&control.dataset.filterValue===value)?.focus({preventScroll:true});
 });
 dom.filters.addEventListener('reset',(e)=>{
  e.preventDefault();
  for(const f of inputs)dom.filters.elements[f.key].value='all';
  render();
  dom.filters.querySelector('select')?.focus();
 });
 render();dom.loading.hidden=true;dom.body.hidden=false;
}
Promise.all(definition.files.map(async file=>{
 const response=await fetch(new URL('../dashboards/data/'+file,import.meta.url));
 if(!response.ok)throw new Error('Data response '+response.status);
 return response.json();
})).then(init).catch(error=>{
 console.error('Dashboard failed to load',error);
 dom.loading.textContent='The dashboard data could not be loaded. Refresh to try again, or read the source notes below.';
});

// Delegate to the persistent shell so each filter redraw retains inspection.
const tooltip=document.createElement('div');
tooltip.className='chart-tip';
tooltip.setAttribute('aria-hidden','true');
tooltip.hidden=true;
document.body.append(tooltip);
let inspected=null;
function hideTip(){tooltip.hidden=true;inspected=null}
function inspect(event){
  const target=event.target.closest('.chart-viz circle,.bar-track,.heatmap [data-tip],.spark [data-tip]');
  if(!target){hideTip();return}
  if(!target.dataset.tip){
    const title=target.querySelector('title');
    if(!title)return;
    target.dataset.tip=title.textContent;
    target.setAttribute('aria-label',title.textContent);
    title.remove();
  }
  inspected={target,x:event.clientX,y:event.clientY};
  tooltip.textContent=target.dataset.tip;
  tooltip.hidden=false;
  tooltip.style.left=Math.max(8,Math.min(innerWidth-tooltip.offsetWidth-12,event.clientX+16))+'px';
  const y=event.clientY-tooltip.offsetHeight-14;
  tooltip.style.top=(y<8 ? event.clientY+16 : y)+'px';
}
root.addEventListener('pointermove',inspect);
root.addEventListener('pointerleave',hideTip);
root.addEventListener('change',hideTip);
document.addEventListener('pointerdown',hideTip);
document.addEventListener('scroll',()=>{
  // A browser can finish scrolling a mark into view after pointermove.
  if(inspected && !inspected.target.contains(document.elementFromPoint(inspected.x,inspected.y)))hideTip();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
