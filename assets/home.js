import './terrain.js';

const azure='#589aff', ice='#8cecff', mist='#ccd1d6';
// India trade years are fiscal years (April to March), labelled by their starting year.
const fy=y=>'FY '+y+'–'+String(Number(y)+1).slice(-2);
function drawStudy({ratings,trips,trade,years}) {
  function plot(id, content) {
    document.querySelector('[data-case="'+id+'"] .plot').innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 320 154">'+content+'</svg>';
  }
  function text(x,y,value,fill=mist,anchor='start'){
    return '<text x="'+x+'" y="'+y+'" fill="'+fill+'" text-anchor="'+anchor+'">'+value+'</text>';
  }
  function bar(x,y,width,height,color,index=0){
    return '<rect style="--delay:'+index*20+'ms" x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="2" fill="'+color+'"/>';
  }
  plot('ecommerce',['On time','Late'].map((key,i)=>{
    const y=i*66+22;
    return text(0,y,key)+text(318,y,ratings[key].toFixed(2),'white','end')+
      bar(0,y+12,320,19,'#213353')+bar(0,y+12,320*ratings[key]/5,19,i?ice:azure,i*7);
  }).join(''));

  const max=Math.max(...trips);
  const hour=trips.indexOf(max);
  plot('nyc-taxi',trips.map((v,i)=>{
    const h=98*v/max;
    return bar(1+i*13.35,125-h,10,h,i===hour?azure:ice,i);
  }).join('')+text(hour*13.35+5,16,max.toLocaleString('en-US'),azure,'middle')+
    text(0,147,'00:00')+text(160,147,'12:00',mist,'middle')+text(320,147,'23:00',mist,'end'));

  const paths=Object.entries(trade).map(([name,values],i)=>{
    const points=values.map((v,index)=>[index*310/(years.length-1)+5,129-v*.158]);
    const color=i?ice:azure;
    return text(i*93,13,i?'Exports':'Imports',color)+'<path pathLength="1" d="M'+points.join(' L')+'" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linejoin="round"/>';
  });
  plot('india-trade',paths.join('')+text(0,147,fy(years[0]))+text(320,147,fy(years.at(-1)),mist,'end'));
}

const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const enter=new IntersectionObserver(events=>{
  for(const {isIntersecting,target} of events){
    if(!isIntersecting)continue;
    target.classList.add('entered');
    if(!reduce.matches)target.animate([
      {opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}
    ],{duration:620,easing:'cubic-bezier(.2,.75,.2,1)'});
    enter.unobserve(target);
  }
},{threshold:.1});
document.querySelectorAll('.section-top,.study,.home-steps li,.home-contact').forEach(el=>enter.observe(el));
fetch('/assets/highlights.json').then(r=>r.json()).then(drawStudy).catch(()=>{
  for(const el of document.querySelectorAll('.plot')) el.textContent=el.getAttribute('aria-label');
});

// Same weighted rate expressed in each tool using the grouped Himalaya facts.
const example=document.querySelector('.sample');
const snippets={
  Python:example.querySelector('code').textContent,
  R:`facts |>
  summarise(success = if (sum(climbers) > 0)
    100 * sum(summits) / sum(climbers)
  else NA_real_)`,
  Databricks:`SELECT try_divide(
    100 * SUM(summits), SUM(climbers)
  ) AS summit_success
FROM analytics.portfolio.himalaya_gold`,
  Excel:`=IFERROR(
  100 * SUM(Facts[summits]) / SUM(Facts[climbers]),
  ""
)`,
  'Power BI':`KPI Summit success =
  DIVIDE(
    100 * SUM(Facts[summits]), SUM(Facts[climbers])
  )`,
  Tableau:`IF SUM([climbers]) > 0 THEN
  100 * SUM([summits]) / SUM([climbers])
END`
};
function switchTool(name){
  for(const button of example.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button.textContent===name));
  }
  const code=example.querySelector('code');
  code.textContent=snippets[name];
  if(!reduce.matches)code.animate([{opacity:.35},{opacity:1}],{duration:320});
  example.querySelector('a').href='/dashboards/himalaya.html?'+new URLSearchParams({tool:name})+'#code';
}
example.querySelector('[role=group]').hidden=false;
for(const button of example.querySelectorAll('button')){
  button.addEventListener('click',()=>switchTool(button.textContent));
}
for(const link of document.querySelectorAll('.tools a')){
  const name=link.textContent.trim();
  if(!Object.hasOwn(snippets,name))continue;
  link.href='#example';
  link.addEventListener('click',()=>switchTool(name));
}
