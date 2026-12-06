import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceBlackjack, blackjackMatchResult, blackjackMoves, blackjackWager, clearRound, createBlackjack, playerMove, reseatBlackjack, restoreBlackjack, startRound} from '../src/blackjack.js';
import {makeRack, rackValue} from '../src/chipRack.js';
import {DECK} from '../src/poker.js';
import {validBlackjack} from '../src/tableSession.js';

const cards = text => text.split(' ').map(card => DECK[
  'shcd'.indexOf(card[1])*13 + '23456789TJQKA'.indexOf(card[0])
]);
const readyShoe = text => {
  const draws = cards(text);
  const game = createBlackjack();
  game.shoe = [...game.shoe.filter(card => !draws.some(draw => draw.id === card.id)),...draws.reverse()];
  game.shoeReady = true;
  return game;
};
function toPhase(game,...phases) {
  for (let i=0; !phases.includes(game.phase) && i<36; i++) game = advanceBlackjack(game);
  assert.ok(phases.includes(game.phase),game.phase);
  return game;
}

test('the dealer shuffles a new six-deck shoe and burns once, then keeps the same shoe', () => {
  let game = startRound(createBlackjack(),50,1);
  assert.equal(game.phase,'shuffle');
  const burn = game.shoe.at(-1);
  game = advanceBlackjack(game);
  assert.equal(game.phase,'burn');
  assert.equal(game.shoe.length,311);
  assert.ok(!game.shoe.some(card => card.id === burn.id));
  game = toPhase(game,'player','result');
  if (game.phase === 'player') game = toPhase(playerMove(game,'stand'),'result');
  const remaining = game.shoe;
  const table = clearRound(game);
  game = startRound(table,50,1);
  assert.equal(game.phase,'deal');
  assert.equal(game.shoe,remaining);
  game = startRound({...table,shoe:remaining.slice(0,78)},50,1);
  assert.equal(game.phase,'shuffle');
  assert.equal(game.shoe.length,312);
});

test('four positions and the dealer receive two clockwise passes from the same shoe', () => {
  let game = startRound(readyShoe('4s Ts 9s 8s 6s 7s 7h 8h 9h Tc 5s'),50,4);
  const order = cards('4s Ts 9s 8s 6s 7s 7h 8h 9h Tc').map(card=>card.id);
  for (const id of order) {
    game = advanceBlackjack(game);
    assert.equal(game.lastCard,id);
  }
  assert.deepEqual(game.boxes.map(box=>box.seat),[1,2,3,0]);
  assert.deepEqual(game.boxes.map(box=>box.cards.map(card=>card.id)),[[order[0],order[5]],[order[1],order[6]],[order[2],order[7]],[order[3],order[8]]]);
  assert.deepEqual(game.dealer.map(card=>card.id),[order[4],order[9]]);
  game = toPhase(game,'player');
  game = toPhase(playerMove(game,'stand'),'result');
  assert.equal(game.result.boxResults.length,4);
  assert.equal(rackValue(game.rack),game.bank);
});

test('a fifth Blackjack seat receives cards and settles without affecting the player rack', () => {
  const initial = readyShoe('Ts 9s 8s 7s Js 8h Th 9h 8c 8d 7h 9c');
  let game = startRound(initial,50,5);
  assert.ok(validBlackjack(game));
  assert.deepEqual(game.boxes.map(box => box.seat),[1,2,3,4,0]);
  for (let step=0;step<12;step++) game = advanceBlackjack(game);
  assert.equal(game.dealer.length,2);
  assert.ok(game.boxes.every(box => box.cards.length === 2));
  game = toPhase(game,'player');
  game = toPhase(playerMove(game,'stand'),'result');
  assert.ok(validBlackjack(game));
  assert.equal(game.result.boxResults.length,5);
  assert.equal(rackValue(game.rack),game.bank);
});

test('an Ace or ten up triggers a hole-card check before any players move', () => {
  let game = toPhase(startRound(readyShoe('7s Ts 8s Ah'),50),'peek');
  assert.equal(playerMove(game,'hit'),game);
  game = advanceBlackjack(game);
  assert.equal(game.phase,'reveal');
  game = toPhase(game,'result');
  assert.equal(game.result.outcome,'dealerBlackjack');
  assert.equal(game.result.net,-50);
});

test('the dealer stands on soft 17 and a natural pays 3:2', () => {
  let game = toPhase(startRound(readyShoe('9s Ah 8s 6h 2d'),50),'player');
  game = toPhase(playerMove(game,'stand'),'result');
  assert.equal(game.dealer.length,2);
  assert.equal(game.result.outcome,'push');
  game = toPhase(startRound(readyShoe('As Ts Kh 7s'),25),'result');
  assert.equal(game.result.outcome,'blackjack');
  assert.equal(game.result.payout,62.5);
  assert.equal(game.result.net,37.5);
  assert.equal(rackValue(game.rack),game.bank);
});

test('a split takes a second wager, plays two hands, and pays them individually', () => {
  let game = toPhase(startRound(readyShoe('8s 6s 8h Td 3c Kd Ts 5s'),50),'player');
  assert.equal(blackjackMoves(game).split,true);
  game = playerMove(game,'split');
  assert.equal(blackjackWager(game),100);
  game = toPhase(game,'player');
  assert.equal(blackjackMoves(game).split,false);
  assert.equal(game.turn,0);
  game = playerMove(game,'double');
  assert.equal(game.turn,1);
  game = toPhase(playerMove(game,'stand'),'result');
  assert.deepEqual(game.result.boxResults.map(box=>box.outcome),['push','loss']);
  assert.equal(game.result.net,-50);
  assert.equal(game.result.payout,100);
  assert.equal(rackValue(game.result.lostChips),50);
  assert.equal(rackValue(game.result.paidChips),100);
  assert.equal(rackValue(game.rack),game.bank);
});

test('split aces draw one card apiece and pay as regular wins', () => {
  let game = toPhase(startRound(readyShoe('As 9s Ah 9h Td Tc'),50),'player');
  game = toPhase(playerMove(game,'split'),'result');
  assert.deepEqual(game.boxes.map(box=>box.cards.length),[2,2]);
  assert.deepEqual(game.result.boxResults.map(box=>box.outcome),['win','win']);
  assert.equal(game.result.net,100);
});

test('a saved solo hand continues with its original wager, cards, and shoe', () => {
  const legacy = {bank:2450,rack:makeRack(2450),wagerRack:makeRack(50),shoe:readyShoe('8s 2s').shoe,
    phase:'player',dealer:cards('6c Td'),hand:cards('4h Qc'),wager:50,playerNatural:false,index:3,result:null,history:[]};
  const game = restoreBlackjack(legacy);
  assert.deepEqual(game.boxes[0].cards,legacy.hand);
  assert.equal(game.shoe,legacy.shoe);
  assert.equal(game.turn,0);
  const completed = toPhase(playerMove(game,'stand'),'result');
  assert.equal(completed.result.index,3);
  assert.equal(rackValue(completed.rack),completed.bank);
});

test('changing blackjack seats returns an unfinished wager and clears the boxes', () => {
  const game = advanceBlackjack(startRound(readyShoe('4s 5h'),50,1));
  const table = reseatBlackjack(game,3);
  assert.equal(table.phase,'bet');
  assert.equal(table.seatCount,3);
  assert.deepEqual(table.boxes,[]);
  assert.equal(table.bank,2500);
  assert.equal(rackValue(table.rack),2500);
  assert.equal(table.discarded,1);
});

test('competitive guests can split without debiting the hero, and the match stops at the round limit', () => {
  const match = createBlackjack(500,{seats:2,wager:50,rounds:1});
  match.shoe = readyShoe('8s Th 6c 8h 7h Td Tc Ts Kd').shoe;
  match.shoeReady = true;
  assert.equal(startRound(match,100,2),match);
  let game = toPhase(startRound(match,50,2),'bots');
  assert.equal(game.guestBanks[1],450);
  game = advanceBlackjack(game);
  assert.equal(game.phase,'split');
  assert.equal(game.guestBanks[1],400);
  assert.equal(game.bank,450);
  assert.equal(blackjackWager(game),50);
  game = toPhase(game,'player');
  game = toPhase(playerMove(game,'stand'),'result');
  assert.equal(game.guestBanks[1],600);
  assert.equal(game.bank,550);
  assert.deepEqual(blackjackMatchResult(game).stacks,[550,600]);
  assert.equal(clearRound(game),game);
});

test('competitive setup uses the same unbiased six-deck shoe as the regular table', t => {
  t.mock.method(crypto,'getRandomValues',values => values.fill(2178533));
  const classic = createBlackjack(1000);
  const match = createBlackjack(1000,{seats:3,wager:50,rounds:10});
  assert.deepEqual(match.shoe,classic.shoe);
  assert.equal(new Set(match.shoe.map(card => card.id)).size,312);
});
