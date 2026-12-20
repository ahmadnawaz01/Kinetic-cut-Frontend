// Display states are based on the target, while energy balance is based on maintenance.
const valid = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
const round = value => Math.round((Number(value) + Number.EPSILON) * 10) / 10;
export const numberLabel = value => valid(value) ? round(Math.abs(Number(value))).toLocaleString(undefined,{maximumFractionDigits:1}) : '—';
export function calorieState(consumed,target){
 if(!valid(consumed)||!valid(target)||Number(target)<=0) return {label:'CALORIE GOAL UNAVAILABLE',amount:null,message:'Set a calorie goal to see your progress.',ratio:null,fill:0};
 const food=Math.max(0,Number(consumed)),goal=Number(target),difference=round(goal-food),ratio=round(food/goal*100);
 if(difference===0)return {label:'DAILY GOAL MET',amount:0,message:'You have reached your daily calorie goal.',ratio,fill:Math.min(100,ratio)};
 if(difference<0)return {label:'OVER DAILY CALORIE GOAL',amount:Math.abs(difference),message:'You’ve eaten more than your daily calorie goal.',ratio,fill:Math.min(100,ratio)};
 return {label:'CALORIES REMAINING',amount:difference,message:'Remaining before you reach your daily calorie goal.',ratio,fill:Math.min(100,ratio)};
}
export function balanceState(value,prefix='TODAY’S'){
 if(!valid(value))return {label:'BALANCE UNAVAILABLE',amount:null,className:'',description:'Energy balance is unavailable.'};
 const n=round(value);
 if(n===0)return {label:prefix+' AT MAINTENANCE',amount:0,className:'',description:'Calories eaten equal estimated maintenance.'};
 return n>0?{label:prefix+' DEFICIT',amount:n,className:'green',description:'Below estimated maintenance.'}:{label:prefix+' SURPLUS',amount:Math.abs(n),className:'red',description:'Above estimated maintenance.'};
}
