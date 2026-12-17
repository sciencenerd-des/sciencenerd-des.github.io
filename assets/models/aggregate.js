// Reduce additive components first. A rate is always recalculated on the
// selected population, including when a chart groups several years together.
export function dashboard(slug, fields, metrics, describe) {
  const filters = Object.entries(fields).map(([key,label]) => ({
    key, label, allLabel:'All',
    options: ([data]) => {
      const i = data.dimensions.indexOf(key);
      const values = [...new Set(data.rows.map(row => String(row[i])))];
      return values.sort((a,b) => a.localeCompare(b,'en',{numeric:true})).map(value => ({value,label:value}));
    }
  }));
  function model([data], state) {
    const {dimensions, measures, rows} = data;
    const active = filters.filter(f => state[f.key] && state[f.key] !== 'all')
      .map(f => [dimensions.indexOf(f.key),state[f.key]]);
    const selected = rows.filter(row => active.every(([i,value]) => String(row[i]) === value));
    const cache = new Map();
    function group(key) {
      if (cache.has(key)) return cache.get(key);
      const i = dimensions.indexOf(key), groups = new Map();
      for (const row of selected) {
        const label = key ? String(row[i]) : 'Total';
        if (!groups.has(label)) groups.set(label, {label,...Object.fromEntries(measures.map(k => [k,0]))});
        const g = groups.get(label);
        for (let j=0;j<measures.length;j++) g[measures[j]] += row[dimensions.length+j];
      }
      const items = [...groups.values()];
      cache.set(key,items);
      return items;
    }
    const total = group()[0];
    function value(row, key) {
      if (!row) return null;
      if (!(key in metrics)) return row[key];
      const [,num,den,scale] = metrics[key];
      return den ? (row[den] ? scale*row[num]/row[den] : null) : row[num];
    }
    function chart(key, keys, title, description, options={}) {
      const {type='bar',sort=type==='bar'?keys[0]:null,format,items=group(key),label,wide=false} = options;
      const sorted = [...items];
      if (sort) sorted.sort((a,b) => (value(b,sort)??-Infinity)-(value(a,sort)??-Infinity));
      else sorted.sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true}));
      const filterKey = type==='bar' && fields[key] ? key : null;
      return {type,title,description,wide,filterKey,highlight:state[key],
        paging:options.paging,
        labels: sorted.map(row=>label ? label(row.label) : row.label),
        format:format || metrics[keys[0]]?.[4],
        series:keys.map(k=>({name:metrics[k]?.[0] || k[0].toUpperCase()+k.slice(1).replaceAll('_',' '),values:sorted.map(g=>value(g,k))}))};
    }
    const kpis = Object.entries(metrics).map(([key,[label,,,,format,note]]) =>
      ({label,value:value(total,key),format,note}));
    const charts = describe({group,chart,total,value,state,data});
    return {kpis,charts,note:selected.length ? 'Select an underlined label to filter. Select it again to clear that filter.' : 'No matching observations. Clear a filter to expand the selection.'};
  }
  return {files:[slug+'.json'],filters,model};
}
