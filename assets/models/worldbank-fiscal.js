import {dashboard} from './aggregate.js';

const metrics = {
  taxes: ["Tax / GDP", "tax", "tax_n", 1, "percent", "Observed country-years"],
  spending: ["Expense / GDP", "expense", "expense_n", 1, "percent", "Current expense"],
  budget: ["Fiscal balance", "fiscal", "fiscal_n", 1, "percent", "Share of GDP"],
  prices: ["CPI inflation", "inflation", "inflation_n", 1, "percent", "Annual change"],
  external: ["External debt", "debt", "debt_n", 1, "percent", "Share of GNI"]
};
export default dashboard('worldbank-fiscal', {"income": "Income Group", "country": "Country", "period": "Period"}, metrics, ({chart,group,total,data,state,value}) => {
  return [
    chart('country',['taxes','spending'],'Fiscal capacity','Mean ratios to GDP. Expense excludes net investment.'),
    chart('country',['budget'],'Net lending or borrowing','Reported balance as a share of GDP. Deficits appear in lavender.'),
    chart('year',['taxes','spending'],'Revenue and expense trends','Unweighted means of available country observations.',{type:'line'}),
    chart('year',['budget'],'Fiscal balance over time','A gap indicates no reported balance.',{type:'line'}),
    chart('year',['external'],'External debt trajectory','Debt owed to nonresidents as a share of GNI.',{type:'line'}),
    chart('year',['prices'],'Consumer price inflation','Annual CPI change, with equal country weights.',{type:'line'}),
    chart('country',['external'],'External debt by country','All sectors, including private debt.'),
    chart('country',['tax_n','expense_n','fiscal_n','debt_n','inflation_n'],'Observation counts','Years reported for each series.')
  ];
});
