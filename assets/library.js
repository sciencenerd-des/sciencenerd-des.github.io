const group = document.querySelector('#domains');
const cards = [...document.querySelectorAll('[data-domain]')];
const search = document.querySelector('.search input');
const empty = document.createElement('p');
empty.className = 'empty-results';
empty.textContent = 'No dashboards match. Try another term or select All.';
group.after(empty);
let active = 'all';
function filter(domain) {
  active = domain;
  const words = search.value.toLowerCase().trim().split(/\s+/);
  for (const button of group.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.value === domain));
  }
  let count=0;
  for (const card of cards) {
    const terms = (card.textContent+' '+card.querySelector('svg').dataset.preview).toLowerCase();
    card.hidden = (domain !== 'all' && domain !== card.dataset.domain) || !words.every(word=>terms.includes(word));
    if (!card.hidden) {
      card.style.setProperty('--delay', Math.min(6,count)*46+'ms');
      count++;
    }
  }
  empty.hidden = count>0;
  group.querySelector('output').textContent = count + ' of ' + cards.length;
}
group.addEventListener('click', e => {
  if (e.target.matches('button')) filter(e.target.value);
});
search.addEventListener('input',()=>filter(active));
filter('all');
group.hidden = false;
search.parentNode.hidden = false;

const captions = {
  ecommerce:'Orders by month', airbnb:'Calendar value by month', videogames:'Unit sales by genre',
  himalaya:'Climbers by decade', 'india-trade':'Exports by year', superstore:'Sales by sub-category',
  'cfpb-complaints':'Complaints by product', 'flight-delays':'Delay minutes by month',
  'nyc-taxi':'Pickups by hour', 'owid-energy':'Mean renewable share by year',
  'worldbank-fiscal':'Mean external debt / GNI by year', 'supply-chain':'Late lines by department',
  'hospital-readmissions':'Encounters by age'
};
for (const svg of document.querySelectorAll('svg[data-series]')) {
  const series = svg.dataset.series.split(',').map(Number);
  const high = Math.max(...series);
  const step = 300 / series.length;
  const points = series.map((v,i)=>[10+step*(i+.5),123-103*v/high]);
  const key = svg.dataset.preview;
  const caption=document.createElement('span');
  caption.textContent=captions[key];
  svg.before(caption);
  function mark(tag, attrs) {
    const node = document.createElementNS(svg.namespaceURI,tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    svg.append(node);
  }
  mark('path',{d:'M10 123H310M10 90H310M10 56H310M10 22H310',stroke:'#ffffff24',fill:'none'});
  const path = 'M'+points.join(' L');
  if (['airbnb','owid-energy','nyc-taxi','flight-delays','himalaya','worldbank-fiscal'].includes(key)) {
    mark('path',{d:path+' V123 H'+points[0][0]+' Z',fill:'currentColor',opacity:.12});
    mark('path',{d:path,stroke:'currentColor','stroke-width':2.8,fill:'none',pathLength:1,'stroke-linejoin':'round'});
    points.forEach(([cx,cy],i)=>{
      if (series[i]===high||series.length<15) mark('circle',{cx,cy,r:series[i]===high?5:3,fill:series[i]===high?'#fff':'currentColor'});
    });
  } else {
    points.forEach(([x,y],i)=>{
      const fill=series[i]===high?'#fff':'currentColor';
      if (['supply-chain','cfpb-complaints','videogames'].includes(key)) {
        mark('path',{d:'M'+x+' 123V'+y,stroke:fill,'stroke-width':3});
        mark('circle',{cx:x,cy:y,r:6,fill});
      } else mark('rect',{x:x-step*.35,y,width:step*.7,height:123-y,rx:2,fill});
    });
  }
}
