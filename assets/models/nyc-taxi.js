import {dashboard} from './aggregate.js';

const metrics = {
  volume: ["Trips", "trips", null, 1, "number", "Eligible pickups"],
  revenue: ["Meter fares", "fares", null, 1, "usd", "Before extras and tips"],
  yield_mile: ["Fare per mile", "fares", "miles", 1, "usd", "Ratio of totals"],
  tip_rate: ["Recorded tips", "tips", "fares", 100, "percent", "Share of meter fare"]
};
export default dashboard('nyc-taxi', {"month": "Month", "borough": "Pickup Borough", "payment": "Payment Type"}, metrics, ({chart,group,total,data,state,value}) => {
  return [
    chart('pickup_hour',['volume'],'Pickup demand','Trips by local pickup hour.',{type:'line'}),
    chart('pickup_hour',['yield_mile'],'Fare yield by hour','Total meter fare per recorded mile.',{type:'line'}),
    chart('pickup_hour',['tip_rate'],'Recorded tip rate','Card tips as recorded. Cash tips are missing.',{type:'line'}),
    chart('payment',['volume'],'Payment mix','Select card payments to examine recorded tips.'),
    chart('borough',['yield_mile'],'Fare per mile by borough','Pickup location, before taxes and extras.'),
    chart('borough',['volume'],'Trip concentration','Eligible trips by origin.'),
    chart('payment',['yield_mile'],'Fare yield by payment','Positive-fare trips only.'),
    chart('borough',['tip_rate'],'Tips by borough','Payment mix influences recorded rates.')
  ];
});
