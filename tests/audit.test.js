import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pokerScenario,blackjackScenario,SCENARIOS,BLACKJACK_SCENARIOS} from '../src/dev/scenarios.js';
import {botAction,act,deal,options} from '../src/poker.js';
import {validPoker,validBlackjack} from '../src/tableSession.js';
import {rackValue} from '../src/chipRack.js';
import {readControls,saveControls,DEFAULT_CONTROLS} from '../src/userSettings.js';
import {blackjackMoves} from '../src/blackjack.js';

test('all developer poker fixtures have conserved chips and valid saved states', () => {
  for (const name of Object.keys(SCENARIOS)) {
    const game = pokerScenario(name);
    assert.ok(validPoker(game),name);
    assert.equal(new Set([...game.deck,...game.board,...game.burned,...game.players.flatMap(player => player.cards)].map(card => card.id)).size,52,name);
    assert.ok(game.players.every(player => rackValue(player.rack) === player.stack),name);
  }
  assert.ok(pokerScenario('win').result.awards[0] > 0);
  assert.equal(pokerScenario('loss').result.awards[0],0);
  assert.equal(pokerScenario('tie').result.winners.length,3);
  assert.deepEqual(pokerScenario('sidepots').result.payouts,[500,400,300,400]);
});

test('Blackjack developer scenarios use legal playable split and double states', () => {
  for (const name of Object.keys(BLACKJACK_SCENARIOS)) assert.ok(validBlackjack(blackjackScenario(name)),name);
  assert.ok(blackjackMoves(blackjackScenario('split')).split);
  assert.ok(blackjackMoves(blackjackScenario('double')).double);
});

test('all four AI opponents can decide legally without an undefined personality', () => {
  let game = deal(undefined,[],5);
  const seen = new Set();
  for (let turn=0;turn<100 && !game.result;turn++) {
    const seat = game.actor;
    seen.add(seat);
    const move = seat === 0 ? ['call'] : botAction(game);
    if (move[0] === 'raise') {
      const legal = options(game);
      assert.ok(move[1] >= legal.min && move[1] <= legal.max);
    }
    game = act(game,...move);
  }
  assert.ok(seen.has(4));
  assert.ok(game.result);
  assert.ok(validPoker(game));
});

test('audio controls preserve mute and per-channel volume across storage reload', () => {
  const values = new Map([['after-hours-sound','off'],['after-hours-table-volume','42']]);
  const storage = {getItem:key => values.get(key) ?? null,setItem:(key,value) => values.set(key,value)};
  assert.equal(readControls(storage).sound,false);
  assert.equal(readControls(storage).volume,42);
  const settings = {...DEFAULT_CONTROLS,cards:0,buttons:15,music:true};
  saveControls(settings,storage);
  assert.deepEqual(readControls(storage),settings);
  storage.setItem('after-hours-controls',JSON.stringify({cards:-5,chips:400,sound:'bad',volume:NaN}));
  const safe = readControls(storage);
  assert.equal(safe.cards,0);
  assert.equal(safe.chips,100);
  assert.equal(safe.sound,true);
  assert.equal(safe.volume,60);
});
