import {dashboard} from './aggregate.js';

const metrics = {
  teams: ["Expeditions", "expeditions", null, 1, "number", "All recorded teams"],
  people: ["Climbers", "climbers", null, 1, "number", "Member and hired places"],
  deaths: ["Deaths", "fatalities", null, 1, "number", "Recorded fatalities"],
  risk: ["Fatalities", "fatalities", "climbers", 1000, "per1k", "Per 1,000 climbers"],
  success: ["Summit success", "summits", "climbers", 100, "percent", "Summits per climber"]
};
export default dashboard('himalaya', {"peak": "Peak", "season": "Season", "decade": "Decade"}, metrics, ({chart,group,total,data,state,value}) => {
  const peaks = {group:'peaks',size:10};
  const hazards = ['avalanche','fall','altitude','illness','disappearance','exhaustion','exposure','rock_ice','crevasse','icefall','unknown','other'];
  const items = total ? hazards.map(k=>({label:k.replace('_',' '),fatalities:total[k]})) : [];
  return [
    chart('season',['risk'],'Fatality rate by season','Deaths per 1,000 member and hired places.'),
    chart('season',['success'],'Summit success by season','Climber places that reached the summit.'),
    chart('decade',['risk'],'Fatality rate through time','Recorded decades only. The last decade ends in 2024.',{type:'line'}),
    chart('decade',['success'],'Summit success through time','Compare the same decades across seasons.',{type:'line'}),
    chart('peak',['risk'],'Peak exposure and loss','Fatalities per 1,000 climber places, ordered by exposure. Small groups can have volatile rates.',{sort:'climbers',paging:{...peaks,localScale:true}}),
    chart(null,['deaths'],'Recorded causes of death','Altitude refers to acute mountain sickness.',{items}),
    chart('peak',['people'],'Climbers by peak','Use exposure to interpret rare events.',{paging:peaks}),
    chart('peak',['success'],'Summit success by peak','Ordered by climber count.',{sort:'climbers',paging:peaks})
  ];
});
