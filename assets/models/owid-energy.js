import {dashboard} from './aggregate.js';

const metrics = {
  sample: ["Country-years", "observations", null, 1, "number", "Complete paired records"],
  intensity: ["CO₂ intensity", "co2", "gdp_bn", 1, "tco2", "Tonnes per $1k of GDP"],
  renewable: ["Renewables", "renewables", "observations", 1, "percent", "Mean primary energy share"],
  atomic: ["Nuclear", "nuclear", "observations", 1, "percent", "Mean primary energy share"]
};
export default dashboard('owid-energy', {"region": "Region", "country": "Country", "decade": "Decade"}, metrics, ({chart,group,total,data,state,value}) => {
  const years = group('year').sort((a,b)=>a.label-b.label);
  const items = years.map(g=>({...g,gdp_index:g.gdp_bn/years[0].gdp_bn*100,carbon_index:g.co2/years[0].co2*100}));
  return [
    chart('year',['gdp_index','carbon_index'],'Output and territorial CO₂','First selected year = 100. A widening gap indicates changing intensity.',{items,type:'line'}),
    chart('year',['intensity'],'Carbon intensity','Tonnes CO₂ per thousand international dollars of GDP.',{type:'line'}),
    chart('country',['intensity'],'Intensity by economy','Pooled emissions divided by pooled GDP.'),
    chart('country',['renewable','atomic'],'Low-carbon energy mix','Equal-weighted annual shares of primary energy.',{sort:'intensity'}),
    chart('year',['renewable','atomic'],'Energy transition','Mean country shares over time.',{type:'line'}),
    chart('region',['intensity'],'Regional comparisons','Only the selected economies within each region.')
  ];
});
