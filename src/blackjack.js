import {BUY_IN, DECK} from './poker.js';
import {addRacks, makeRack, takeChips} from './chipRack.js';
import {shuffledDeck} from './shuffle.js';

export const MIN_WAGER = 25;
export const BLACKJACK_SEATS = [1,2,3,4,5];
const SHOE_SIZE = 6;
const CUT_REMAINDER = 78;
export const maxWager = bank => Math.floor(bank / MIN_WAGER) * MIN_WAGER;

function shoe() {
  return shuffledDeck(Array.from({length:SHOE_SIZE}, (_,deck) => DECK.map(card => ({
    ...card, id:card.id + DECK.length * deck,
  }))).flat());
}

const cardValue = card => card.rank === 14 ? 1 : Math.min(card.rank, 10);
export function handValue(cards) {
  let total = cards.reduce((sum, card) => sum + cardValue(card), 0);
  const soft = total <= 11 && cards.some(card => card.rank === 14);
  if (soft) total += 10;
  return {total, soft};
}

const natural = cards => cards.length === 2 && handValue(cards).total === 21;
const newBox = (seat, wager) => ({seat, wager, cards:[], done:false, split:false});
export const blackjackWager = game => game.boxes.reduce((sum,box) => box.seat === 0 ? sum+box.wager : sum,0);

export const createBlackjack = (buyIn = BUY_IN, match = null) => ({
  bank:buyIn, rack:makeRack(buyIn), wagerRack:makeRack(0), shoe:shoe(),
  shoeReady:false, discarded:0, phase:'bet', dealer:[], boxes:[], seatCount:match?.seats ?? 1,
  dealStep:0, turn:-1, lastCard:null, index:0, result:null, history:[],
  ...(match && {match:{...match,buyIn},guestBanks:Array.from({length:match.seats},(_,seat) => seat ? buyIn : 0)}),
});

export function restoreBlackjack(saved) {
  if (saved.boxes) return saved;
  const {hand, wager, playerNatural, ...game} = saved;
  const boxes = game.phase === 'bet' ? [] : [{
    ...newBox(0,wager), cards:hand, done:!['deal','player'].includes(game.phase),
  }];
  return {...game, boxes, seatCount:1, shoeReady:true, lastCard:null,
    dealStep:hand.length+game.dealer.length, turn:game.phase === 'player' ? 0 : -1,
    discarded:Math.max(0,SHOE_SIZE*DECK.length-game.shoe.length-hand.length-game.dealer.length)};
}

export function startRound(game, wager, seatCount = game.seatCount) {
  if (game.phase !== 'bet' || !BLACKJACK_SEATS.includes(seatCount) ||
    wager < MIN_WAGER || wager > maxWager(game.bank) || wager % MIN_WAGER ||
    (game.match && (wager !== game.match.wager || seatCount !== game.match.seats))) return game;
  const {remaining,moved} = takeChips(game.rack,wager);
  const replace = game.shoe.length <= CUT_REMAINDER;
  const freshShoe = replace || !game.shoeReady;
  const guestBanks = game.guestBanks?.map((bank,seat) => seat && bank >= wager ? bank-wager : bank);
  const roundBoxes = Array.from({length:seatCount-1},(_,index) => index+1)
    .filter(seat => !game.match || game.guestBanks[seat] >= wager)
    .map(seat => newBox(seat,game.match ? wager : 50));
  roundBoxes.push(newBox(0,wager));
  return {...game, bank:game.bank-wager, rack:remaining, wagerRack:moved,
    shoe:replace ? shoe() : game.shoe, discarded:freshShoe ? 0 : game.discarded, shoeReady:!freshShoe,
    boxes:roundBoxes, seatCount, dealer:[], phase:freshShoe ? 'shuffle' : 'deal',
    ...(game.match && {guestBanks}),
    dealStep:0, turn:-1, lastCard:null, index:game.index+1, result:null};
}

function nextPlayer(game, after = -1) {
  const turn = game.boxes.findIndex((box,index) => index > after && !box.done);
  const phase = turn < 0 ? 'reveal' : game.boxes[turn].seat === 0 ? 'player' : 'bots';
  return {...game, turn, phase};
}

function drawCard(game, target) {
  const shoe = [...game.shoe];
  const card = shoe.pop();
  const lastCard = card.id;
  if (target === -1) return {...game, shoe, lastCard, dealer:[...game.dealer,card]};
  const boxes = game.boxes.map((box,index) => index === target ? {...box,cards:[...box.cards,card]} : box);
  return {...game, shoe, boxes, lastCard};
}

function dealNext(game) {
  const boxesPerPass = game.boxes.length + 1;
  const position = game.dealStep % boxesPerPass;
  let next = drawCard(game, position === game.boxes.length ? -1 : position);
  next.dealStep++;
  if (next.dealStep < boxesPerPass*2) return next;
  next.boxes = next.boxes.map(box => natural(box.cards) ? {...box,done:true} : box);
  const up = cardValue(next.dealer[0]);
  return up === 1 || up === 10 ? {...next,phase:'peek'} : nextPlayer(next);
}

export function blackjackMoves(game) {
  if (game.phase !== 'player') return {double:false,split:false};
  return boxOptions(game.boxes[game.turn],game.bank);
}

function boxOptions(box, bank) {
  const firstTwo = box?.cards.length === 2 && bank >= box.wager;
  return {double:Boolean(firstTwo),split:Boolean(firstTwo && !box.split && box.cards[0].rank === box.cards[1].rank)};
}

function addWager(game, amount) {
  const {remaining,moved} = takeChips(game.rack,amount);
  return {...game, bank:game.bank-amount, rack:remaining, wagerRack:addRacks(game.wagerRack,moved)};
}

function addBoxWager(game, box) {
  if (!box.seat) return addWager(game,box.wager);
  return {...game,guestBanks:game.guestBanks.map((bank,seat) => seat === box.seat ? bank-box.wager : bank)};
}

function finishBox(game) {
  const boxes = game.boxes.map((box,index) => index === game.turn ? {...box,done:true} : box);
  return nextPlayer({...game,boxes},game.turn);
}

function moveBox(game, move) {
  if (move === 'stand') return finishBox(game);
  const next = drawCard(game,game.turn);
  const box = next.boxes[next.turn];
  if (move === 'double') {
    const paid = addBoxWager(next,box);
    const boxes = paid.boxes.map((hand,index) => index === paid.turn ? {...hand,wager:hand.wager*2} : hand);
    return finishBox({...paid,boxes});
  }
  return handValue(box.cards).total >= 21 ? finishBox(next) : next;
}

export function playerMove(game, move) {
  if (game.phase !== 'player') return game;
  const legal = blackjackMoves(game);
  if (move === 'split' && legal.split) return splitBox(game);
  if (move === 'hit' || move === 'stand' || (move === 'double' && legal.double)) return moveBox(game,move);
  return game;
}

function splitBox(game) {
  const box = game.boxes[game.turn];
  const [first,second] = box.cards.map(card => ({...box,cards:[card],split:true}));
  const boxes = [...game.boxes.slice(0,game.turn),first,second,...game.boxes.slice(game.turn+1)];
  return {...addBoxWager(game,box),boxes,phase:'split',lastCard:null};
}

function dealSplit(game) {
  const first = game.boxes[game.turn];
  const target = first.cards.length === 1 ? game.turn : game.turn+1;
  const next = drawCard(game,target);
  const box = next.boxes[target];
  if (box.cards[0].rank === 14 || handValue(box.cards).total === 21) box.done = true;
  return target === game.turn ? next : nextPlayer(next,game.turn-1);
}

export function basicBlackjackMove(cards, upCard, legal) {
  const up = cardValue(upCard);
  const {total,soft} = handValue(cards);
  const pair = cardValue(cards[0]);
  if (legal.split && (pair === 1 || pair === 8 ||
    (pair === 9 && [2,3,4,5,6,8,9].includes(up)) || (pair === 7 && up >= 2 && up <= 7) ||
    (pair === 6 && up >= 2 && up <= 6) || (pair === 4 && [5,6].includes(up)) ||
    ([2,3].includes(pair) && up >= 2 && up <= 7))) return 'split';
  if (legal.double) {
    const doubleSoft = total >= 13 && total <= 18 && up >= (total < 15 ? 5 : total < 17 ? 4 : 3) && up <= 6;
    const doubleHard = total === 11 && up !== 1 || total === 10 && up >= 2 && up <= 9 || total === 9 && up >= 3 && up <= 6;
    if (soft ? doubleSoft : doubleHard) return 'double';
  }
  if (soft) return total >= 19 || (total === 18 && up >= 2 && up <= 8) ? 'stand' : 'hit';
  return total >= 17 || total >= 12 && up >= (total === 12 ? 4 : 2) && up <= 6 ? 'stand' : 'hit';
}

function botMove(game, profile) {
  const box = game.boxes[game.turn];
  if (game.match) {
    const action = basicBlackjackMove(box.cards,game.dealer[0],boxOptions(box,game.guestBanks[box.seat]));
    return action === 'split' ? splitBox(game) : moveBox(game,action);
  }
  const {total,soft} = handValue(box.cards);
  const up = cardValue(game.dealer[0]);
  if (profile === 'learning') return moveBox(game,total >= 17 ? 'stand' : 'hit');
  const stand = soft ? total >= 18 : total >= 17 || (up >= (total === 12 ? 4 : 2) && up <= 6 && total >= 12);
  return moveBox(game,stand ? 'stand' : 'hit');
}

function compareBox(box,dealer) {
  const yours = handValue(box.cards).total, theirs = handValue(dealer).total;
  const ownNatural = !box.split && natural(box.cards);
  const dealerNatural = natural(dealer);
  let outcome = 'loss', label = 'Dealer wins', factor = 0;
  if (yours > 21) {outcome = 'bust'; label = 'Bust';}
  else if (ownNatural && !dealerNatural) {outcome = 'blackjack'; label = 'Blackjack'; factor = 2.5;}
  else if (dealerNatural && !ownNatural) {outcome = 'dealerBlackjack'; label = 'Dealer blackjack';}
  else if (yours === theirs) {outcome = 'push'; label = 'Push'; factor = 1;}
  else if (theirs > 21) {outcome = 'dealerBust'; label = 'Dealer busts'; factor = 2;}
  else if (yours > theirs) {outcome = 'win'; label = 'Win'; factor = 2;}
  return {seat:box.seat, outcome, label, payout:box.wager*factor, net:box.wager*(factor-1), wager:box.wager};
}

function dealerMove(game) {
  const dealerPlays = game.boxes.some(box => handValue(box.cards).total <= 21 && (box.split || !natural(box.cards)));
  if (handValue(game.dealer).total < 17 && dealerPlays) return drawCard(game,-1);
  const boxResults = game.boxes.map(box => compareBox(box,game.dealer));
  const own = boxResults.filter(result => result.seat === 0);
  const payout = own.reduce((sum,result) => sum+result.payout,0);
  const net = payout-blackjackWager(game);
  const returned = own.reduce((sum,result) => sum+(result.payout ? result.wager : 0),0);
  const {remaining:lostChips,moved:returnedChips} = takeChips(game.wagerRack,returned);
  const paidChips = addRacks(returnedChips,makeRack(payout-returned));
  const outcome = own.length === 1 ? own[0].outcome : net === 0 ? 'push' : net > 0 ? 'win' : 'loss';
  const label = own.length > 1 ? net === 0 ? 'Split hands break even' : net > 0 ? 'You win' : 'Dealer wins' : own[0].label;
  const result = {index:game.index, outcome, label, payout, net, boxResults, paidChips, lostChips, rackBeforePayout:game.rack};
  const guestBanks = game.guestBanks?.map((bank,seat) => bank + boxResults.reduce((sum,box) => seat && box.seat === seat ? sum+box.payout : sum,0));
  return {...game, bank:game.bank+payout, rack:addRacks(game.rack,paidChips), phase:'result', result,
    ...(game.match && {guestBanks}),
    history:[{index:game.index,label,net},...game.history].slice(0,8)};
}

export function advanceBlackjack(game, profile = 'normal') {
  switch (game.phase) {
    case 'shuffle': return {...game, shoe:game.shoe.slice(0,-1), discarded:1, phase:'burn', shoeReady:true};
    case 'burn': return {...game, phase:'deal'};
    case 'deal': return dealNext(game);
    case 'peek': return natural(game.dealer) ? {...game,phase:'reveal'} : nextPlayer(game);
    case 'bots': return botMove(game,profile);
    case 'split': return dealSplit(game);
    case 'reveal': return {...game,phase:'dealer',lastCard:null};
    case 'dealer': return dealerMove(game);
    default: return game;
  }
}

function clearLayout(game) {
  const discarded = game.discarded + game.dealer.length + game.boxes.reduce((sum,box) => sum+box.cards.length,0);
  return {...game, phase:'bet', dealer:[], boxes:[], wagerRack:makeRack(0), discarded,
    lastCard:null, dealStep:0, turn:-1, result:null};
}

export function clearRound(game,buyIn = BUY_IN) {
  if (game.phase !== 'result') return game;
  if (game.match) return blackjackMatchResult(game) ? game : clearLayout(game);
  if (maxWager(game.bank) < MIN_WAGER) return createBlackjack(buyIn);
  return clearLayout(game);
}

export function blackjackMatchResult(game) {
  if (!game.match || !game.result) return null;
  const {wager,rounds,seats,buyIn} = game.match;
  const stacks = [game.bank,...game.guestBanks.slice(1)];
  if (game.bank < wager) return {stacks,reason:'Your stack is below the match wager',eliminated:true,target:seats === 1 ? buyIn : undefined};
  if (seats > 1 && stacks.slice(1).every(stack => stack < wager)) return {stacks,reason:'Last player with chips to wager'};
  if (game.index >= rounds) return {stacks,reason:'Round limit reached',target:seats === 1 ? buyIn : undefined};
  return null;
}

export function reseatBlackjack(game,seatCount) {
  if (game.match || !BLACKJACK_SEATS.includes(seatCount) || game.seatCount === seatCount) return game;
  const table = {...clearLayout(game),seatCount};
  if (!game.result) {
    table.bank += blackjackWager(game);
    table.rack = addRacks(game.rack,game.wagerRack);
  }
  return table;
}
