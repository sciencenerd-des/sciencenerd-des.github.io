import {dashboard} from './aggregate.js';

const metrics = {
  delay: ["Delay minutes", "minutes", null, 1, "number", "Attributed and residual"],
  internal: ["Operational", "operational", null, 1, "number", "Carrier + late aircraft · min"],
  outside: ["External", "external", null, 1, "number", "Weather + NAS · min"],
  share: ["Operational share", "operational", "minutes", 100, "percent", "Of selected minutes"]
};
export default dashboard('flight-delays', {"month": "Month", "carrier": "Carrier", "cause": "Delay Cause"}, metrics, ({chart,group,total,data,state,value}) => {
  return [
    chart('cause',['delay'],'Where the minutes went','All cause categories including residual minutes.'),
    chart('month',['internal','outside'],'Operational and external delays','Minutes by arrival month, excluding security and residual.',{type:'line'}),
    chart('carrier',['delay'],'Total minutes by carrier','Counts reflect schedule size.'),
    chart('carrier',['share'],'Operational share by carrier','Fraction of selected minutes, ranked by total delay.',{sort:'minutes'}),
    chart('airport',['delay'],'Arrival airport burden','Reported minutes across selected causes.'),
    chart('airport',['internal','outside'],'Airport attribution','Minutes by group, in total delay order.',{sort:'minutes'})
  ];
});
