import olist from './models/olist.js';
import airbnb from './models/airbnb.js';
import videogames from './models/videogames.js';

const definitions={olist,airbnb,videogames};
const root=document.querySelector('[data-dashboard]');
const definition=definitions[root.dataset.dashboard];
const esc=(text)=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#185b46','#a85832','#395a82','#775b96','#6a682b','#386d72'];
const seriesColor=(series,i)=>/^#[0-9a-f]{6}$/i.test(series.color??'')?series.color:colors[i%colors.length];
const isNumber=(x)=>typeof x==='number'&&Number.isFinite(x);
const fmt=(value,format='number',short=false)=>{
 if(!isNumber(value))return value??'—';
 if(format==='percent')return new Intl.NumberFormat('en-US',{maximumFractionDigits:short?1:2}).format(value)+'%';
 if(format==='million')return new Intl.NumberFormat('en-US',{maximumFractionDigits:short?1:2}).format(value)+'M';
 const compact=short&&Math.abs(value)>=1000;
 const opts={maximumFractionDigits:format==='decimal'?2:short?1:2,...(compact?{notation:'compact'}:{})};
 if(format==='usd'||format==='brl')Object.assign(opts,{style:'currency',currency:format==='usd'?'USD':'BRL',currencyDisplay:'narrowSymbol'});
 return new Intl.NumberFormat('en-US',opts).format(value);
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
 return [zero?Math.min(0,a):a-span*.05,b+span*.09];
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
   const high=String(name)===String(chart.highlight),color=high?'#a85832':'#185b46';
   return '<circle cx="'+X(xValues[i])+'" cy="'+Y(yValues[i])+'" r="'+(high?6:4)+'" fill="'+color+'" opacity="'+(chart.highlight && !high ? .45 : .9)+'" stroke="#fffefa" stroke-width=".6"><title>'+esc(name+' • '+fmt(xValues[i],'decimal')+' / '+fmt(yValues[i],chart.format))+'</title></circle>';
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
   tags+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'+marks;
  });
 }
 return '<svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(chart.title+'; exact values in View data')+'">'+tags+'</svg>';
}
function barGraph(chart){
 const max=Math.max(1,...chart.series.flatMap(s=>s.values.filter(isNumber).map(Math.abs)));
 return '<div class="bar-list'+(chart.labels.length>12?' bar-list--scroll':'')+'"'+(chart.labels.length>12?' tabindex="0" role="region" aria-label="'+esc(chart.title+' chart')+'"':'')+'>'+chart.labels.map((label,i)=>{
   const all=chart.series.map(s=>s.values[i]);
   const marks=all.map((v,j)=>{
    const val=isNumber(v)?Math.min(100,100*Math.abs(v)/max):0;
    return '<span class="bar-track"><i style="width:'+val+'%;background:'+seriesColor(chart.series[j],j)+'"></i></span>';
   }).join('');
   const values=all.map(v=>fmt(v,chart.format,true)).join(' / ');
   const k=String(label)===String(chart.highlight);
   const category=chart.filterKey?'<button type="button" class="bar-select" data-filter-key="'+esc(chart.filterKey)+'" data-filter-value="'+esc(label)+'" aria-pressed="'+k+'">'+esc(label)+'</button>':'<span>'+esc(label)+'</span>';
   return '<div class="bar-row'+(k?' is-highlighted':'')+'">'+category+'<div class="bar-group">'+marks+'</div><span class="bar-value">'+esc(values)+'</span></div>';
 }).join('')+'</div>';
}
function heatGraph(chart){
 const isCohort=/cohort retention/i.test(chart.title),isPct=chart.format==='percent';
 const max=isCohort?3:Math.max(1,...chart.heatRows.flatMap(row=>row.values.filter(isNumber)));
 const highlighted=chart.heatRows.some(row=>row.label===chart.highlight);
 return '<div class="table-wrap heatmap" tabindex="0" role="region" aria-label="'+esc(chart.title+' heatmap')+'"><table aria-label="'+esc(chart.title)+'"><thead><tr><th scope="col">'+(isCohort?'Cohort':'Segment')+'</th>'+chart.labels.map(l=>'<th scope="col">'+esc(l)+'</th>').join('')+'</tr></thead><tbody>'+chart.heatRows.map(row=>{
  const selected=row.label===chart.highlight;
  return '<tr'+(selected?' class="is-highlighted"':'')+'><th scope="row">'+esc(row.label)+(selected?'<span class="heat-selected">Selected</span>':'')+'</th>'+row.values.map((v,i)=>{
  const f=isNumber(v)?Math.max(0,Math.min(1,v/max)):0;
  const p=isCohort&&i===0&&isNumber(v);
  const color=p?'#dfecd9':!isNumber(v)?'#f6f6f1':f>=.64?'#185b46':f>=.36?'#b9d6c8':f>0?'#e1eee5':'#f0f4ee';
  return '<td style="background:'+color+';color:'+(f>=.64&&!p?'#fff':'#172922')+'">'+esc(fmt(v,chart.format))+'</td>';
 }).join('')+'</tr>';
 }).join('')+'</tbody></table></div><div class="heat-legend">'+(isCohort?'Month 0 = first purchase. Repeat-rate color scale tops out at 3%. ':'')+(isPct?'Values are percentages. ':'')+(highlighted?'The selected row is marked. ':'')+'Darker cells indicate higher values. — means no observation.</div>';
}
function renderChart(chart,id){
 const heat=chart.type==='heatmap',scatter=chart.type==='scatter',rows=heat?chart.heatRows.map(r=>[r.label,...r.values]):chart.labels.map((label,i)=>[label,...chart.series.map(s=>s.values[i])]);
 const columns=heat?['Segment',...chart.labels]:['Category',...chart.series.map(s=>s.name)];
 const legend=!heat&&!scatter&&chart.series.length>1?'<div class="chart-legend">'+chart.series.map((s,i)=>'<span><i class="legend-dot" style="background:'+seriesColor(s,i)+'"></i>'+esc(s.name)+'</span>').join('')+'</div>':'';
 const content=!rows.length?'<p class="chart-empty">No observations for this selection.</p>':heat?heatGraph(chart):chart.type==='bar'?barGraph(chart):svgGraph(chart);
 return '<article class="chart'+(chart.wide?' chart--wide':'')+'" aria-labelledby="chart-'+id+'"><h3 id="chart-'+id+'">'+esc(chart.title)+'</h3><p class="chart-desc">'+esc(chart.description)+'</p>'+legend+'<div class="chart-viz">'+content+'</div>'+details(id,chart.title,columns,rows,(v,i)=>fmt(v,scatter&&i===1?'decimal':chart.format))+'</article>';
}
function metric(item,index){
 return '<div class="metric" data-metric="'+index+'"><span class="metric-label">'+esc(item.label)+'</span><strong class="metric-value">'+esc(item.value)+'</strong><span class="metric-note">'+esc(item.note)+'</span></div>';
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
 function render(){
  const state=getState(),m=definition.model(data,state);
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
    dom.retention.innerHTML='<h2 class="section-heading" id="retention-title">Retention across all customers</h2><p class="chart-desc">Year and state do not change this section.</p><div class="retention-grid">'+metric(fullMetric,0)+rendered+'</div>';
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
