import {dashboard} from './aggregate.js';

const metrics = {
  trade: ["Trade value", "value", null, 1, "number", "USD millions"],
  out: ["Exports", "exports", null, 1, "number", "USD millions"],
  inward: ["Imports", "imports", null, 1, "number", "USD millions"],
  net: ["Net contribution", "balance", null, 1, "number", "USD millions · signed flows"],
  reliance: ["Import share", "imports", "value", 100, "percent", "Of selected flows"]
};
export default dashboard('india-trade', {"year": "Fiscal year", "flow": "Trade Flow", "partner": "Partner Country"}, metrics, ({chart,group,total,data,state,value}) => {
  const label = code=>code+' · '+data.chapters[code].slice(0,44);
  const items = group('partner').map(g=>({...g,share:total.value ? g.value/total.value*100 : null}));
  return [
    chart('year',['out','inward'],'Trade by fiscal year','USD millions. 2021 means FY 2021–22 (April to March). Choose both flows to compare.',{type:'line'}),
    chart('partner',['share'],'Partner concentration','Share of selected trade. Select Export or Import for one side.',{items,format:'percent'}),
    chart('chapter',['out','inward'],'Commodity mix','USD millions by HS2 chapter, ordered by total trade.',{label,sort:'value'}),
    chart('chapter',['net'],'Chapter balance','Exports less imports in USD millions. A single flow shows its contribution.',{label,sort:'value'}),
    chart('partner',['net'],'Partner balance','Negative values indicate net imports when both flows are selected.',{sort:'value'}),
    chart('partner',['out','inward'],'Partner volumes','USD millions by reporting partner.',{sort:'value'})
  ];
});
