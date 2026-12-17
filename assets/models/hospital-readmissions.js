import {dashboard} from './aggregate.js';

const metrics = {
  volume: ["Encounters", "encounters", null, 1, "number", "Includes repeat patients"],
  early: ["Early returns", "returns", null, 1, "number", "Under 30 days"],
  risk: ["Readmission rate", "returns", "encounters", 100, "percent", "Under 30 days"],
  los: ["Length of stay", "days", "encounters", 1, "days", "Mean per encounter"]
};
export default dashboard('hospital-readmissions', {"age": "Age Group", "admission": "Admission Type", "specialty": "Medical Specialty"}, metrics, ({chart,group,total,data,state,value}) => {
  const sources = {group:'sources',size:7,stacked:true};
  const specialties = {group:'specialties',size:7,stacked:true};
  return [
    chart('stay',['risk'],'Readmissions by length of stay','Stay in days. Rates describe encounters.',{sort:null}),
    chart('prior',['risk'],'Inpatient visits in the prior year','Three or more visits are pooled.',{sort:null}),
    chart('source',['risk'],'Admission source','Sorted by encounter count. Small groups can be unstable.',{sort:'encounters',paging:sources}),
    chart('source',['volume'],'Admission source volume','Compare denominators before comparing rates.',{paging:sources}),
    chart('admission',['risk'],'Admission type','Unadjusted readmission rates.'),
    chart('age',['risk'],'Age at admission','Ten-year age intervals.',{sort:null}),
    chart('specialty',['risk'],'Specialty comparisons','In encounter volume order, including missing specialty.',{sort:'encounters',paging:specialties}),
    chart('specialty',['volume'],'Specialty volume','Unreported records remain in the denominator.',{paging:specialties})
  ];
});
