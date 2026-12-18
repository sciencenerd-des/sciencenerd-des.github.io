// Mapzen Terrarium DEMs decoded into local unsigned, little-endian metre grids.
// Orthographic point cloud with exaggerated relief. Never use this as a route map.
const peaks = [
  {id:'ever',name:'Everest',height:8849,angle:-.67,range:3670},
  {id:'amad',name:'Ama Dablam',height:6814,angle:.42,range:2580},
  {id:'ann1',name:'Annapurna I',height:8091,angle:-.28,range:4300}
];
const side = 384;
const clamp = x=>Math.max(0,Math.min(1,x));
const scene = document.querySelector('.scene');
const canvas = scene.querySelector('canvas');
const marker = scene.querySelector('.peak-marker');
const context = canvas.getContext('2d');
const pause = scene.querySelector('#motion');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = matchMedia('(max-width: 740px)');
const shouldAutoplay = () => !motion.matches && !smallScreen.matches;
let playing = shouldAutoplay();
let index = 0, active, pointer = 0, rotation = 0, elapsed = 0, last = 0, frame;
let visible = true;
const samples = new Map();

async function read(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(path);
  return res;
}
async function load(peak) {
  if (samples.has(peak.id)) return samples.get(peak.id);
  const buffer = await (await read('/assets/terrain/'+peak.id+'.bin')).arrayBuffer();
  if (buffer.byteLength !== side*side*2) throw new Error('Unexpected terrain size');
  const samples16 = new Uint16Array(buffer);
  // A small search radius avoids labelling a neighbouring peak.
  let top = side*192+192;
  for(let y=170;y<214;y++) for(let x=170;x<214;x++){
    const i=y*side+x;
    if (samples16[i]>samples16[top]) top=i;
  }
  const cloud={...peak,samples16,top};
  samples.set(peak.id,cloud);
  return cloud;
}

function resize(){
  // Keep point density stable, including Retina screens and narrow phones.
  const budget=smallScreen.matches?600:950;
  const density=Math.min(3,budget/Math.max(1,canvas.clientWidth));
  canvas.width=Math.round(canvas.clientWidth*density);
  canvas.height=Math.round(canvas.clientHeight*density);
  draw();
}

// Accumulate projected samples into a luminance buffer, then apply a fixed
// midnight → electric blue → ice palette. Light comes from the upper left.
const palette=new Uint32Array(1024);
for(let i=0;i<1024;i++){
  const t=i/1023;
  const r=255*clamp(.24*t+.8*t*t*t),g=255*clamp(t*1.27-.075),b=255*clamp(t*2.85);
  palette[i]=(255<<24)|(b<<16)|(g<<8)|r;
}
let pixels, output, light;
function draw(){
  if(!active||!canvas.width||!canvas.height)return;
  const {samples16:z,top,angle,range}=active;
  const w=canvas.width,h=canvas.height;
  if(!pixels||pixels.width!==w||pixels.height!==h){
    pixels=context.createImageData(w,h);
    output=new Uint32Array(pixels.data.buffer);
    light=new Float32Array(output.length);
  }
  light.fill(0);
  const theta=angle+rotation+.052*Math.sin(elapsed*.00046);
  const c=Math.cos(theta),s=Math.sin(theta),sx=w*.54,sy=h*.238;
  const x0=top%side,y0=Math.floor(top/side), high=z[top];
  const beam=(elapsed*.00015%1.7)-.85;
  const scale=Math.max(w/365,h/255);
  for(let j=1;j<side-1;j++){
    const v=j-y0;
    for(let i=1;i<side-1;i++){
      const u=i-x0, k=j*side+i;
      const x=(u*c+v*s)*scale,depth=(v*c-u*s)/side;
      const relief=(high-z[k])/range;
      const y=sy+h*(relief*.57+depth*.38);
      const px=sx+x, ix=px|0, iy=y|0;
      if(ix<1||ix>=w-2||iy<1||iy>=h-2)continue;
      const falloff=clamp((.51-Math.abs(x/w))*6)*clamp((.51-Math.abs(depth))*5)*clamp((.92-y/h)*5);
      const dx=z[k+1]-z[k-1], dy=z[k+side]-z[k-side];
      const slope=clamp(.46+(dx*c+dy*s)*.009);
      const scan=clamp(1-Math.abs(x/w-beam+depth*.18)*13);
      const value=(.21+slope*.87+scan*.46)*falloff*(1.04-relief*.67);
      if(value<=0)continue;
      const offset=iy*w+ix;
      const fx=px-ix,fy=y-iy;
      const intensity=value*1290;
      light[offset]+=intensity*(1-fx)*(1-fy);
      light[offset+1]+=intensity*fx*(1-fy);
      light[offset+w]+=intensity*(1-fx)*fy;
      light[offset+w+1]+=intensity*fx*fy;
    }
  }
  for(let i=0;i<output.length;i++)output[i]=light[i]>4?palette[Math.min(1023,light[i]|0)]:0;
  context.putImageData(pixels,0,0);
}
function animate(time) {
  frame=0;
  if(!visible||document.hidden||!active||!playing)return;
  if(time-last>=40){
    elapsed+=Math.min(65,time-last);
    rotation+=(pointer-rotation)*.12;
    draw();
    last=time;
  }
  start();
}
function start(){
  if(playing&&visible&&!frame&&!document.hidden)frame=requestAnimationFrame(animate);
}
function setPlaying(on){
  playing=on;
  pause.setAttribute('aria-label',on?'Pause terrain animation':'Play terrain animation');
  pause.querySelector('svg').innerHTML=on?'<path d="M5 2v12M11 2v12" stroke="currentColor" stroke-width="2.5"/>':'<path fill="currentColor" d="M3 2 14 8 3 14Z"/>';
  if(on)start();
}
const radio = scene.querySelector('.scene-data');
async function select(next){
  index=next;
  const peak=peaks[next];
  const terrain=await load(peak);
  if(index!==next)return;
  active=terrain;
  const label=peak.name+' · '+peak.id.toUpperCase();
  const rows=table.rows.filter(row=>row[0]===label);
  const total=key=>rows.reduce((sum,row)=>sum+row[table.dimensions.length+table.measures.indexOf(key)],0);
  marker.querySelector('strong').textContent=peak.name;
  marker.querySelector('small').textContent=peak.height.toLocaleString('en-US')+' m';
  radio.querySelector('a').href='/dashboards/himalaya.html?'+new URLSearchParams({peak:label});
  radio.querySelector('#peak-name').textContent=peak.name;
  radio.querySelector('#peak-count').textContent=total('expeditions').toLocaleString('en-US')+' expeditions';
  radio.querySelector('#peak-rate').textContent=(100*total('summits')/total('climbers')).toFixed(1)+'% summit rate';
  if(playing){
    canvas.animate([{opacity:.18,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:540,easing:'ease-out'});
    radio.animate([{opacity:.25},{opacity:1}],{duration:440});
  }
  draw();
  start();
}
let table;
async function init(){
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()}).observe(scene);
  document.addEventListener('visibilitychange',start);
  motion.addEventListener('change',()=>setPlaying(shouldAutoplay()));
  smallScreen.addEventListener('change',()=>{setPlaying(shouldAutoplay());resize()});
  scene.addEventListener('pointermove',e=>{
    const box=scene.getBoundingClientRect();
    pointer=((e.clientX-box.left)/box.width-.5)*.46;
  });
  scene.addEventListener('pointerleave',()=>pointer=0);
  pause.addEventListener('click',()=>setPlaying(!playing));
  for(const button of scene.querySelectorAll('[data-step]')){
    button.addEventListener('click',()=>select((index+Number(button.dataset.step)+peaks.length)%peaks.length).catch(unavailable));
  }
  setPlaying(playing);
  [table]=await Promise.all([read('/dashboards/data/himalaya.json').then(r=>r.json()),load(peaks[0])]);
  await select(0);
  scene.querySelector('.scene-controls').hidden=false;
}
function unavailable(){
  scene.querySelector('.scene-controls').hidden=true;
  if(!active)scene.classList.add('unavailable');
}
init().catch(unavailable);
