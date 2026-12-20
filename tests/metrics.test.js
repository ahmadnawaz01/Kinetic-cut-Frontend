import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calorieState, balanceState, numberLabel } from '../src/metrics.js';
test('remaining, exactly met and over the daily goal show non-negative amounts',()=>{
 assert.equal(calorieState(1600,1800).amount,200);
 assert.equal(calorieState(1600,1800).label,'CALORIES REMAINING');
 assert.equal(calorieState(1800,1800).label,'DAILY GOAL MET');
 assert.equal(calorieState(2000,1800).label,'OVER DAILY CALORIE GOAL');
 assert.equal(calorieState(2000,1800).amount,200);
 assert.equal(calorieState(2000,1800).fill,100);
 assert.equal(calorieState(2000,1800).ratio,111.1);
});
test('zero, missing, fractional and invalid goals are handled safely',()=>{
 assert.equal(calorieState(0,1800).amount,1800);
 assert.equal(calorieState(0,0).amount,null);
 assert.equal(calorieState(null,1800).amount,null);
 assert.equal(calorieState(1800.2,1800).amount,.2);
 assert.equal(numberLabel(null),'—');
});
test('maintenance balance is distinct from calorie-goal progress',()=>{
 assert.equal(balanceState(300).label,'TODAY’S DEFICIT');
 assert.equal(balanceState(0).label,'TODAY’S AT MAINTENANCE');
 assert.equal(balanceState(-200).label,'TODAY’S SURPLUS');
 assert.equal(balanceState(-200).amount,200);
 assert.equal(balanceState(null).label,'BALANCE UNAVAILABLE');
 assert.equal(balanceState(-200,'TOTAL').label,'TOTAL SURPLUS');
});
