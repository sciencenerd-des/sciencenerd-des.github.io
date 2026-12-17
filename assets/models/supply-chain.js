import {dashboard} from './aggregate.js';

const metrics = {
  volume: ["Order lines", "lines", null, 1, "number", "Excludes cancellations"],
  missed: ["Late lines", "late", null, 1, "number", "Flagged by DataCo"],
  risk: ["Late share", "late", "lines", 100, "percent", "Of non-cancelled lines"],
  shipping: ["Time to ship", "actual", "lines", 1, "days", "Average elapsed time"],
  excess: ["Slippage", "slip", "lines", 1, "days", "Actual less scheduled"]
};
export default dashboard('supply-chain', {"market": "Market", "mode": "Shipping Mode", "department": "Department"}, metrics, ({chart,group,total,data,state,value}) => {
  return [
    chart('mode',['risk'],'Late delivery by mode','Share of lines marked late.'),
    chart('mode',['excess'],'Schedule slippage','Mean days beyond schedule. Negative values indicate early shipping.'),
    chart('market',['risk'],'Market risk','Line-weighted late share.'),
    chart('market',['missed'],'Market burden','Late lines, including multiple lines per order.'),
    chart('department',['risk'],'Department risk','Ordered by shipment line volume.',{sort:'lines'}),
    chart('department',['excess'],'Slippage by department','Same volume order. Early lines offset delays.',{sort:'lines'})
  ];
});
