import assert from 'node:assert/strict';
import {test} from 'node:test';
import {act, botAction, deal, DECK, handHistory, nextCashHand, nextMatchHand, options, pokerMatchResult, rankName, reseatPoker, winningPattern} from '../src/poker.js';
import {createBlackjack} from '../src/blackjack.js';
import {makeRack, rackValue} from '../src/chipRack.js';
import {shuffledDeck} from '../src/shuffle.js';
import {validPoker} from '../src/tableSession.js';

const cards = text => text.split(' ').map(card => DECK[
  'shcd'.indexOf(card[1])*13 + '23456789TJQKA'.indexOf(card[0])
]);

function table(stacks) {
  const previous = deal();
  // Keep the next hand on the same starting positions for controlled examples.
  previous.smallBlind = 1;
  previous.bigBlind = 2;
  stacks.forEach((stack,seat) => {
    previous.players[seat].stack = stack;
    previous.players[seat].rack = makeRack(stack);
  });
  return deal(previous);
}

function setCards(game,holes,board) {
  const community = cards(board);
  const holeCards = holes.map(cards);
  const used = new Set([...community,...holeCards.flat()].map(card => card.id));
  const remainder = DECK.filter(card => !used.has(card.id));
  const draws = [remainder.pop(),...community.slice(0,3),remainder.pop(),community[3],remainder.pop(),community[4]];
  game.players.forEach((player,seat) => { player.cards = holeCards[seat]; });
  game.deck = [...remainder,...draws.reverse()];
  return game;
}

const call = game => act(game,'call');
test('four opponents plus the player deal, settle, and save as five seats', () => {
  const starting = deal(undefined,[],5);
  assert.ok(validPoker(starting));
  assert.equal(starting.players.length,5);
  assert.equal(starting.players[4].name,'Jordan Brooks');
  assert.equal(new Set(starting.players.flatMap(player => player.cards.map(card => card.id))).size,10);
  const ending = callUntil(starting,game => Boolean(game.result));
  assert.ok(validPoker(ending));
  assert.equal(ending.result.payouts.length,5);
  assert.equal(ending.players.reduce((total,player) => total+rackValue(player.rack),0),12500);
  starting.deck[0] = {...starting.deck[0],suit:4};
  assert.equal(validPoker(starting),false);
});

function callUntil(game,predicate) {
  for (let step=0;step<24 && !predicate(game);step++) game = call(game);
  assert.ok(predicate(game));
  return game;
}

test('secure shuffle rejects an out-of-range draw and preserves a complete deck', t => {
  let refills = 0;
  t.mock.method(crypto,'getRandomValues', values => {
    values.fill(0);
    values[0] = 0xffffffff;
    refills++;
    return values;
  });
  const draw = shuffledDeck(DECK);
  assert.equal(refills,1);
  assert.equal(draw.length,52);
  assert.equal(new Set(draw.map(card => card.id)).size,52);
  assert.equal(draw.at(-1),DECK[0]);
  assert.equal(DECK[0].id,0);
});

test('the dealer deals one at a time clockwise and burns before each board street', t => {
  t.mock.method(crypto,'getRandomValues', values => values.fill(7305719));
  const shuffled = shuffledDeck(DECK);
  const expected = [...shuffled.slice(26),...shuffled.slice(0,26)];
  let game = deal();
  assert.deepEqual(game.dealOrder,[2,3,0,1]);
  assert.equal(game.actor,0);
  const dealt = [[],[],[],[]];
  for (let round=0;round<2;round++) for (const seat of game.dealOrder) dealt[seat].push(expected.pop());
  assert.deepEqual(game.players.map(player => player.cards),dealt);
  game = callUntil(game,state => state.actor === state.bigBlind);
  assert.equal(game.street,0);
  assert.equal(options(game).call,0);
  game = callUntil(game,state => state.result);
  const burns = [expected.pop()];
  const board = [expected.pop(),expected.pop(),expected.pop()];
  burns.push(expected.pop()); board.push(expected.pop());
  burns.push(expected.pop()); board.push(expected.pop());
  assert.deepEqual(game.board,board);
  assert.deepEqual(game.burned,burns);
  assert.deepEqual(game.deck,expected);
  assert.equal(new Set([...game.deck,...game.burned,...game.board,...dealt.flat()].map(card => card.id)).size,52);
  assert.equal(game.result.revealOrder[0],2);
  assert.ok(game.result.winners.every(seat => game.result.revealOrder.includes(seat)));
});

test('the called river bettor shows first, and beaten and folded hands stay private', () => {
  const seeded = setCards(deal(),['7s 2c','As Ah','Ks Kh','Qs Qh'],'3s 4h 8c 9d Jd');
  let game = callUntil(seeded,state => state.street === 3);
  assert.equal(game.actor,2);
  game = call(game);
  assert.equal(game.actor,3);
  game = act(game,'raise',100);
  game = act(game,'fold');
  game = callUntil(game,state => state.result);
  assert.deepEqual(game.result.revealOrder,[3,1]);
  assert.deepEqual(handHistory(game)[0].seats.map(seat => seat.cards.length),[2,2,0,2]);
});

test('off-size raises are rejected and a legal short raise must use the entire stack', () => {
  const initial = deal();
  for (const target of [99,100.5,2501,Infinity,undefined]) assert.equal(act(initial,'raise',target),initial);
  assert.equal(act(initial,'raise',100).price,100);
  const short = table([94,500,500,500]);
  assert.equal(act(short,'raise',93),short);
  assert.equal(act(short,'raise',94).players[0].stack,0);
});

test('the winning highlight marks five cards when two ranks form trips', () => {
  const house = cards('As Ah Ad Ks Kh Kd 2h');
  assert.equal(winningPattern(house).ids.length,5);
  assert.equal(rankName(cards('As Ks Qs Js Ts 7h 2d')),'Royal flush');
});

test('a short all-in cannot reopen a raise, while cumulative short raises can', () => {
  let hand = act(table([500,130,500,500]),'raise',100);
  hand = act(hand,'raise',130);
  hand = call(call(hand));
  assert.equal(hand.actor,0);
  assert.equal(options(hand).toCall,30);
  assert.equal(options(hand).canRaise,false);
  assert.equal(act(hand,'raise',180),hand);

  hand = act(table([500,130,155,500]),'raise',100);
  hand = act(act(hand,'raise',130),'raise',155);
  hand = call(hand);
  assert.equal(hand.actor,0);
  assert.equal(options(hand).canRaise,true);
  assert.equal(options(hand).min,205);
});

test('the next big blind moves correctly across empty seats and into heads-up play', () => {
  let previous = deal();
  previous.players[previous.bigBlind].stack = 0;
  previous.players[previous.bigBlind].rack = makeRack(0);
  let hand = deal(previous);
  assert.equal(hand.bigBlind,0);
  assert.equal(hand.smallBlind,3);
  assert.equal(hand.dealer,2);
  assert.deepEqual(hand.blinds.map(blind => blind.seat),[0]);
  previous = deal();
  for (const seat of [1,2]) {
    previous.players[seat].stack = 0;
    previous.players[seat].rack = makeRack(0);
  }
  hand = deal(previous);
  assert.equal(hand.bigBlind,0);
  assert.equal(hand.dealer,3);
  assert.equal(hand.actor,3);
  assert.deepEqual(hand.dealOrder,[0,3]);
  hand = callUntil(hand,state => state.street === 1);
  assert.equal(hand.actor,0);
});

test('a short big blind keeps the full preflop opening amount with other funded players', () => {
  const game = table([500,500,500,15]);
  assert.equal(game.players[3].bet,15);
  assert.equal(options(game).call,50);
  assert.equal(options(game).min,100);
});

test('all-in side pots go to eligible hands and excess chips return to the bettor', () => {
  let game = setCards(table([900,100,200,400]),['7s 2c','As Ah','Ks Kh','Qs Qh'],'3s 4h 8c 9d Jd');
  game = act(game,'raise',900);
  game = callUntil(game,state => state.result);
  assert.equal(game.runout,true);
  assert.deepEqual(game.result.revealOrder,[2,3,0,1]);
  assert.deepEqual(game.result.awards,[0,400,300,400]);
  assert.deepEqual(game.result.payouts,[500,400,300,400]);
  assert.deepEqual(game.players.map(player => rackValue(player.rack)),[500,400,300,400]);
  assert.deepEqual(game.result.transfers.map(transfer => rackValue(transfer.chips)),game.result.payouts);
});

test('a hand beaten in the main pot still tables its cards to win the side pot', () => {
  const seeded = setCards(table([100,500,500,500]),['As Ah','Ks Kh','Js Jh','Qs Qh'],'3s 4h 8c 9d Td');
  let game = callUntil(act(seeded,'raise',100),state => state.street === 3);
  assert.equal(game.actor,2);
  game = call(call(act(game,'raise',50)));
  assert.deepEqual(game.result.revealOrder,[2,3,0,1]);
  assert.deepEqual(game.result.awards,[400,150,0,0]);
  assert.equal(handHistory(game)[0].seats[1].cards.length,2);
});

test('split pots award the odd chip clockwise from the dealer button', () => {
  let game = setCards(table([101,101,101,101]),['As 5s','Ah 5h','Qc 8c','7d Td'],'2c 3d 4h 9s Kh');
  game = act(game,'raise',101);
  game = call(call(game));
  game = act(game,'fold');
  assert.deepEqual(game.result.awards,[177,176,0,0]);
  assert.deepEqual(game.result.patterns.map(pattern => pattern.reason),['Straight · A–2–3–4–5','Straight · A–2–3–4–5']);
  assert.equal(winningPattern(cards('Js Jh Jd 2c 3c 8s Kh')).ids.length,3);
});

test('cash-table top-ups only happen between hands and keep the other stacks', () => {
  let hand = deal();
  assert.equal(nextCashHand(hand,true),hand);
  hand = act(call(hand),'raise',100);
  for (let seat=0;seat<3;seat++) hand = act(hand,'fold');
  assert.deepEqual(hand.players.map(player => player.stack),[2450,2625,2475,2450]);
  const regular = nextCashHand(hand);
  assert.equal(regular.players[0].stack,2400);
  const toppedUp = nextCashHand(hand,true);
  assert.equal(toppedUp.number,2);
  assert.deepEqual(toppedUp.players.map(player => player.stack),[2450,2625,2475,2425]);
  assert.deepEqual(toppedUp.players.map(player => rackValue(player.rack)),toppedUp.players.map(player => player.stack));
  assert.deepEqual(toppedUp.log[0],{type:'buy-in',seat:0,amount:50,street:0});
  assert.equal(handHistory(toppedUp)[0],handHistory(hand)[0]);
});

test('a rebuy refills busted seats and the finished hand keeps its actual showdown', () => {
  let hand = setCards(deal(),['7s 2c','As Ah','Ks Kh','Qs Qh'],'3s 4h 8c 9d Jd');
  hand = callUntil(act(hand,'raise',2500),state => state.result);
  assert.equal(nextCashHand(hand),hand);
  const next = nextCashHand(hand,true);
  assert.deepEqual(next.players.map(player => player.stack),[2450,10000,2500,2475]);
  const [previous] = handHistory(next);
  assert.deepEqual(previous.log.filter(entry => entry.type === 'street').map(entry => entry.street),[1,2,3]);
  assert.deepEqual(previous.seats.map(seat => seat.cards.length),[2,2,2,2]);
  assert.deepEqual(previous.seats.map(seat => seat.net),[-2500,7500,-2500,-2500]);
  assert.equal(previous.pot,10000);
});

test('hand history records exact blinds and wagers without exposing unseen hole cards', () => {
  let hand = act(deal(),'raise',137);
  for (let seat=0;seat<3;seat++) hand = act(hand,'fold');
  const [review] = handHistory(hand);
  assert.deepEqual(review.log.filter(entry => entry.type === 'blind').map(entry => entry.amount),[25,50]);
  assert.deepEqual(review.log.find(entry => entry.type === 'raise'),{
    type:'raise',seat:0,street:0,amount:137,to:137,allIn:false,
  });
  assert.deepEqual(review.seats.map(seat => seat.cards.length),[2,0,0,0]);
  assert.deepEqual(review.seats.map(seat => seat.returned),[87,0,0,0]);
  assert.equal(review.seats[0].net,75);
});

test('bots act without reading other hole cards or the live deck', () => {
  const game = call(deal());
  Object.defineProperty(game,'deck',{get() { throw new Error('Read live deck'); }});
  for (const [seat,player] of game.players.entries()) {
    if (seat !== game.actor) Object.defineProperty(player,'cards',{get() { throw new Error('Read hidden cards'); }});
  }
  assert.ok(['fold','call','raise'].includes(botAction(game)[0]));
  const [action,target] = botAction(game,'expert');
  assert.ok(['fold','call','raise'].includes(action));
  if (action === 'raise') assert.ok(target >= options(game).min && target <= options(game).max);
});

test('a fixed-stack match preserves chip totals, sits out busted seats and stops at its limit', () => {
  let hand = setCards(table([500,100,500,500]),['As Ah','7s 2c','Ks Kh','Qs Qh'],'3s 4h 8c 9d Jd');
  hand = callUntil(act(hand,'raise',100),state => state.result);
  assert.equal(hand.players[1].stack,0);
  assert.equal(pokerMatchResult(hand,0),null);
  assert.equal(nextMatchHand(hand,hand.number),hand);
  const next = nextMatchHand(hand,0);
  assert.ok(!next.dealOrder.includes(1));
  assert.equal(next.players.reduce((total,player) => total+player.stack+player.total,0),1600);
  assert.ok(next.log.every(entry => entry.type !== 'buy-in'));
});

test('Blackjack uses six standard decks with unique physical card identifiers', () => {
  const {shoe} = createBlackjack();
  assert.equal(shoe.length,312);
  assert.equal(new Set(shoe.map(card => card.id)).size,312);
  assert.equal(shoe.filter(card => card.rank === 14 && card.suit === 0).length,6);
});

test('two-seat Hold’em posts the small blind on the button and flips the order after the flop', () => {
  let hand = deal(undefined,[],2);
  assert.deepEqual(hand.dealOrder,[1,0]);
  assert.equal(hand.dealer,0);
  assert.equal(hand.smallBlind,0);
  assert.equal(hand.actor,0);
  hand = callUntil(hand,game => game.street === 1);
  assert.equal(hand.actor,1);
  hand = callUntil(hand,game => game.result);
  assert.equal(hand.result.awards.length,2);
  const next = nextCashHand(hand,false,3);
  assert.equal(next.players.length,3);
  assert.equal(handHistory(next)[0].seats.length,2);
  assert.equal(next.players[0].stack+next.players[0].total,hand.players[0].stack);
  assert.equal(next.players[2].stack+next.players[2].total,2500);
});

test('changing table size applies between hands and keeps remaining cash stacks', () => {
  let hand = deal();
  assert.equal(nextCashHand(hand,false,2),hand);
  hand = act(hand,'raise',100);
  for (let seat=1;seat<4;seat++) hand = act(hand,'fold');
  const next = nextCashHand(hand,false,2);
  assert.equal(next.players.length,2);
  assert.equal(next.players[0].stack+next.players[0].total,hand.players[0].stack);
  assert.equal(next.players[1].stack+next.players[1].total,hand.players[1].stack);
  assert.equal(next.bigBlind,0);
  assert.equal(next.dealer,1);
});

test('reseating an active hand refunds its wagers and posts the new table blinds', () => {
  const hand = act(deal(),'raise',125);
  const next = reseatPoker(hand,2,{buyIn:5000,stakes:[50,100]});
  assert.equal(next.players.length,2);
  assert.equal(next.players[0].stack+next.players[0].total,2500);
  assert.equal(next.price,100);
  assert.deepEqual(next.log.filter(entry => entry.type === 'blind').map(entry => entry.amount),[50,100]);
});
