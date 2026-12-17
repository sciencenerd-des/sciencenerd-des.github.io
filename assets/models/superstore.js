import {dashboard} from './aggregate.js';

const metrics = {
  volume: ["Order lines", "lines", null, 1, "number", "Benchmark observations"],
  revenue: ["Sales", "sales", null, 1, "usd", "Line sales"],
  earnings: ["Profit", "profit", null, 1, "usd", "Reported line profit"],
  margin: ["Margin", "profit", "sales", 100, "percent", "Total profit / sales"]
};
export default dashboard('superstore', {"year": "Order Year", "region": "Region", "category": "Category"}, metrics, ({chart,group,total,data,state,value}) => {
  return [
    chart('band',['margin'],'Margin by discount band','Line discounts grouped by percentage. Lavender bars show losses.',{sort:null}),
    chart('band',['revenue'],'Sales at each discount','Compare high-volume bands with their margins.',{sort:null}),
    chart('subcategory',['revenue'],'Sub-category sales','Largest sales first.'),
    chart('subcategory',['margin'],'Sub-category margin','Same sales order, with negative returns in lavender.',{sort:'sales'}),
    chart('region',['margin'],'Regional margin','Profit as a share of sales.'),
    chart('category',['earnings'],'Category profit','Total after reported costs.')
  ];
});
