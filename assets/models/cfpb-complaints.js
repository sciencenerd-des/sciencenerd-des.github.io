import {dashboard} from './aggregate.js';

const metrics = {
  volume: ["Complaints", "complaints", null, 1, "number", "Unique complaint IDs"],
  delays: ["Untimely", "late", null, 1, "number", "Timely flag set to No"],
  sla: ["Untimely rate", "late", "complaints", 100, "percent", "All submissions"],
  paid: ["Monetary relief", "relief", "complaints", 100, "percent", "Share closed with relief"]
};
export default dashboard('cfpb-complaints', {"year": "Year", "product": "Product", "channel": "Submission Channel"}, metrics, ({chart,group,total,data,state,value}) => {
  const issues = {group:'issues',size:6,stacked:true};
  return [
    chart('product',['volume'],'Complaints by product','Recurring reports grouped by product.'),
    chart('product',['sla','paid'],'Response outcomes','Rates among complaints, ordered by volume.',{sort:'complaints'}),
    chart('issue',['volume'],'Recurring issues','Complaint records, including reports from different people.',{paging:issues}),
    chart('issue',['delays','relief'],'Untimely responses and monetary relief','Counts in the same issue order. Outcomes can overlap.',{sort:'complaints',paging:issues}),
    chart('channel',['sla'],'Untimely share by channel','Small channels can have unstable percentages.'),
    chart('year',['volume'],'January comparison','One full January per year.',{sort:null})
  ];
});
