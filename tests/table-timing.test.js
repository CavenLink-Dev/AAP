import test from 'node:test';
import assert from 'node:assert/strict';
import {pokerDealPlan,CARD_SLIDE_MS,CARD_FLIP_MS,CARD_PITCH_MS,CARD_ARRIVAL_MS} from '../src/tableTiming.js';

for (const order of [[1,0],[2,0,1],[3,4,0,1,2]]) {
  test('poker deals two clockwise passes before revealing: '+order.join(','), () => {
    const {pitches,revealAt,readyAt}=pokerDealPlan(order);
    assert.deepEqual(pitches.map(p=>p.seat),[...order,...order]);
    assert.deepEqual(pitches.map(p=>p.round),[...order.map(()=>0),...order.map(()=>1)]);
    for(let i=1;i<pitches.length;i++) assert.ok(pitches[i].at-pitches[i-1].at>=CARD_SLIDE_MS);
    assert.equal(revealAt,pitches.at(-1).at+CARD_SLIDE_MS);
    assert.equal(readyAt,revealAt+2*CARD_FLIP_MS);
  });
}
test('card timing leaves room to finish movement and reveal',()=>{
  assert.ok(CARD_PITCH_MS>=CARD_SLIDE_MS);
  assert.equal(CARD_ARRIVAL_MS,CARD_SLIDE_MS+CARD_FLIP_MS);
});
