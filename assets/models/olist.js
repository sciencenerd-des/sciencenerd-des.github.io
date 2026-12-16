const metadata = {
  kicker: '01 / Commerce intelligence',
  title: 'Brazilian e-commerce performance',
  summary: 'See where orders and merchandise value concentrate, how delivery relates to reviews, and whether first-time customers come back.',
  source: 'Olist Brazilian E-Commerce Public Dataset · 2016–2018',
  methodology: [
    'Purchase year and customer state filter order, delivery and review metrics. State comparison charts use year only; selecting a state highlights it without removing other markets.',
    'Merchandise value refers to delivered orders, excludes freight and is not revenue or profit. Average order value excludes delivered orders without line-item data.',
    'On-time rate uses eligible deliveries only. Review score averages available latest reviews; delivery comparisons are observational, not causal.',
    'Monthly trends show the original 100+ order reporting months (October 2016 to August 2018). Purchase timing and headline order counts include all matching purchases.',
    'Repeat-customer and cohort metrics always use the full dataset. Cohorts include 500+ customers; month 0 is 100% by construction and blanks are unobserved.',
  ],
};
const files = ['ecommerce.json', 'f_ecom.json'];
const filters = [
  { key:'year', label:'Purchase year', allLabel:'All years', options:['2016','2017','2018'].map(value=>({value,label:value})) },
  { key:'state', label:'Customer state', allLabel:'All states', options:([,f])=>f.states.map(value=>({value,label:value==='SP'?'SP · São Paulo':value})) },
];
const count = new Intl.NumberFormat('en-US');
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'BRL',currencyDisplay:'narrowSymbol',maximumFractionDigits:2,minimumFractionDigits:2});
const pct = (n,d) => d ? 100*n/d : null;
const div = (n,d) => d ? n/d : null;
const pretty = (x,renderer) => x===null?'—':renderer(x);
const percentage = x => pretty(x,v=>v.toFixed(2)+'%');
const cash = x => pretty(x,v=>money.format(v));
const score = x => pretty(x,v=>v.toFixed(2)+'/5');
const mk = (title,description,type,labels,series,format,props={}) => ({title,description,type,labels,series,format,...props});
const sm = (name,values,color) => ({name,values,color});

function model([baseline,f],{year='all',state='all'}={}) {
  const y = i => year==='all'||f.months[i].slice(0,4)===year;
  const sel = (i,j) => y(i)&&(state==='all'||f.states[j]===state);
  function groups(table, keys, predicate, group=()=>0) {
    const result = new Map();
    for (let i=0;i<table.mi.length;i++) {
      if (!predicate(table.mi[i],table.si[i])) continue;
      const k=group(i); let row=result.get(k);
      if (!row) { row=Object.fromEntries(keys.map(key=>[key,0])); result.set(k,row); }
      for (const key of keys) row[key]+=table[key][i];
    }
    return result;
  }
  const total=(table,keys)=>groups(table,keys,sel).get(0)||{};
  const orders=total(f.heat,['n']).n??0;
  const {mv=0,mvn=0}=total(f.deliv,['mv','mvn']);
  const {ot=0,n=0}=total(f.elig,['ot','n']);
  const {sum=0,n:reviews=0}=total(f.rvall,['sum','n']);
  const byState=groups(f.deliv,['n','mv','mvn'],y,i=>f.deliv.si[i]);
  const markets=[...byState].map(([i,row])=>({...row,label:f.states[i],aov:div(row.mv,row.mvn)})).filter(x=>x.n>0).sort((a,b)=>b.mv-a.mv);
  const regionalValue=markets.reduce((sum,m)=>sum+m.mv,0);
  const selectedLabel=state==='all'?null:state;
  const months=baseline.monthly.m.filter(m=>y(f.months.indexOf(m)));
  const chartMonths=months.map(m=>f.months.indexOf(m));
  const monthly=groups(f.deliv,['n','mv','mvn'],sel,i=>f.deliv.mi[i]);
  const ontime=groups(f.elig,['n','ot'],sel,i=>f.elig.mi[i]);
  const timing=Array.from({length:7},()=>Array(24).fill(0));
  const h=f.heat;
  for(let i=0;i<h.mi.length;i++) if(sel(h.mi[i],h.si[i])) timing[h.purchase_weekday_number[i]-1][h.purchase_hour[i]]+=h.n[i];
  const d=f.rev;
  const ratings=[Array(5).fill(0),Array(5).fill(0)];
  for(let i=0;i<d.mi.length;i++) if(sel(d.mi[i],d.si[i])) ratings[d.g[i]][d.s[i]-1]+=d.n[i];
  const reviewCounts=ratings.map(row=>row.reduce((a,b)=>a+b,0));
  const ratingSeries=[1,0].map(g=>sm(g?'Late':'On time',ratings[g].map(x=>pct(x,reviewCounts[g]))));
  const cohorts=baseline.cohort;
  const scatter=markets.filter(m=>m.aov!==null);
  let cumulativeValue=0;
  const marketRows=markets.map(m=>{
    cumulativeValue+=m.mv;
    return [m.label,count.format(m.n),cash(m.mv),percentage(pct(m.mv,regionalValue)),percentage(pct(cumulativeValue,regionalValue)),cash(m.aov)];
  });
  return {
    context: [year==='all'?'All purchase years':year, state==='all'?'All states':state].join(' · '),
    note: 'Retention remains fixed at the full-dataset level. The comparison charts preserve peer states.',
    kpis: [
      {label:'Orders',value:count.format(orders),note:'All matching order statuses'},
      {label:'Delivered merchandise',value:cash(mv),note:'Excludes freight'},
      {label:'Average order value',value:cash(div(mv,mvn)),note:'Delivered orders with item data'},
      {label:'On-time delivery',value:percentage(pct(ot,n)),note:count.format(n)+' eligible deliveries'},
      {label:'Average review score',value:score(div(sum,reviews)),note:count.format(reviews)+' reviewed orders'},
      {label:'Repeat customers',value:baseline.meta.repeat_pct+'%',note:'Full dataset · unaffected by filters'},
    ],
    charts:[
      mk('Market size vs. basket value','Year filters; state highlights. High-volume and high-basket markets answer different commercial questions.','scatter',scatter.map(m=>m.label),[sm('Delivered orders',scatter.map(m=>m.n)),sm('Average order value',scatter.map(m=>m.aov))],'brl',{highlight:selectedLabel}),
      mk('Merchandise value by state','Year filters; state highlights. Select a state label to highlight it. The market table shows the cumulative share.','bar',markets.map(m=>m.label),[sm('Share of merchandise value',markets.map(m=>pct(m.mv,regionalValue)))],'percent',{highlight:selectedLabel,filterKey:'state'}),
      mk('Monthly delivered orders','Year and state filter. Follow delivered demand across comparable purchase months.','line',months,[sm('Delivered orders',chartMonths.map(i=>monthly.get(i)?.n??0))],'number'),
      mk('Monthly basket value','Year and state filter. Average order value considers delivered orders with recorded merchandise.','line',months,[sm('Average order value',chartMonths.map(i=>div(monthly.get(i)?.mv,monthly.get(i)?.mvn)))],'brl'),
      mk('Order timing by weekday','Year and state filter. Peak purchase hours can help inform staffing or campaign timing.','heatmap',Array.from({length:24},(_,i)=>String(i).padStart(2,'0')+':00'),[],'number',{wide:true,heatRows:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((label,i)=>({label,values:timing[i]}))}),
      mk('On-time delivery by month','Year and state filter. Rate uses delivery-eligible orders; missing denominators are not treated as zero.','line',months,[sm('On-time rate',chartMonths.map(i=>pct(ontime.get(i)?.ot,ontime.get(i)?.n)))],'percent'),
      mk('Review mix: on time vs. late','Year and state filter. Share of reviewed orders within each delivery group. This is not a causal estimate.','bar',['1 star','2 stars','3 stars','4 stars','5 stars'],ratingSeries,'percent'),
      mk('Cohort retention · all customers','No filters apply. Percent that purchased again in subsequent calendar months. Month 0 is the first purchase by construction.','heatmap',cohorts.age.map(i=>'Month '+i),[],'percent',{wide:true,heatRows:cohorts.cohorts.map((label,i)=>({label,values:cohorts.z[i]}))}),
    ],
    table:{title:'Market detail · year-filtered, all states',columns:['State','Delivered orders','Merchandise value','Share of value','Cumulative share','Basket value'],rows:marketRows},
  };
}
export default { files, filters, metadata, model };
