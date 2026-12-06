import assert from 'node:assert/strict';
import {test} from 'node:test';
import {act, deal} from '../src/poker.js';
import {createBlackjack, startRound} from '../src/blackjack.js';
import {addRacks, DENOMINATIONS, makeRack, rackValue, takeChips} from '../src/chipRack.js';
import {validBlackjack, validPoker} from '../src/tableSession.js';

test('large stacks get $500 chips and the $2,000 rack keeps its original mix', () => {
  const large = DENOMINATIONS.indexOf(500);
  assert.equal(makeRack(5000)[large],6);
  assert.equal(rackValue(makeRack(5000)),5000);
  assert.deepEqual(makeRack(2000),[10,20,0,0,0,0,0,0]);
});

test('a $500 chip can make $10 and half-chip change without losing value', () => {
  const rack = DENOMINATIONS.map(value => Number(value === 500));
  const {remaining,moved} = takeChips(rack,10.5);
  assert.equal(moved[DENOMINATIONS.indexOf(10)],1);
  assert.equal(moved[DENOMINATIONS.indexOf(.5)],1);
  assert.equal(rackValue(remaining),489.5);
  assert.equal(rackValue(addRacks(remaining,moved)),500);
});

test('six-denomination saves can still place bets', () => {
  const poker = deal(undefined,[],4,{buyIn:2000});
  for (const player of poker.players) {
    player.rack = player.rack.slice(0,6);
    player.committed = player.committed.slice(0,6);
  }
  const blackjack = createBlackjack(2000);
  blackjack.rack = blackjack.rack.slice(0,6);
  blackjack.wagerRack = blackjack.wagerRack.slice(0,6);
  assert.ok(validPoker(poker));
  assert.ok(validBlackjack(blackjack));
  const pokerAction = act(poker,'call');
  assert.ok(validPoker(pokerAction));
  for (const player of pokerAction.players) assert.equal(rackValue(player.rack),player.stack);
  const blackjackAction = startRound(blackjack,50,1);
  assert.ok(validBlackjack(blackjackAction));
  assert.equal(rackValue(blackjackAction.rack),1950);
  assert.equal(rackValue(blackjackAction.wagerRack),50);
});
