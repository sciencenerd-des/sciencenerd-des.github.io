import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=JSON.parse(fs.readFileSync('scripts/sources.json'));
let count=0;
for(const key of Object.keys(source)){
 const def=(await import('../../assets/models/'+key+'.js')).default;
 const data=JSON.parse(fs.readFileSync('dashboards/data/'+key+'.json'));
 const {kpis,charts}=def.model([data],{});
 const r=fs.readFileSync(process.env.KPI_OUT+"/"+key+".csv",'utf8').trim().split('\n')[1].split(',').map(Number);
 assert.equal(kpis.length,r.length);
 for (const [i,m] of kpis.entries()) {
   assert.ok(Number.isFinite(m.value)&&Math.abs(m.value-r[i])<Math.max(1e-6,Math.abs(m.value)*1e-10),JSON.stringify([key,m,r[i]]));
   count++;
 }
 for (const c of charts) for(const series of c.series) {
   assert.equal(series.values.length,c.labels.length);
   assert.ok(series.values.every(v=>v===null||Number.isFinite(v)),key+' '+c.title);
 }
 const empty=def.model([data],{[def.filters[0].key]:'not-in-dataset'});
 assert.ok(empty.kpis.every(m=>m.value===null));
 console.log(key, kpis.map(k=>k.value.toFixed(3)).join(' '));
}
console.log(count+' matching KPIs');
