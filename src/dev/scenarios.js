import {DECK,act,deal} from '../poker.js';
import {makeRack} from '../chipRack.js';
import {advanceBlackjack,createBlackjack,startRound} from '../blackjack.js';

const cards = text => text.split(' ').map(value => DECK['shcd'.indexOf(value[1])*13+'23456789TJQKA'.indexOf(value[0])]);

export const SCENARIOS = {
  deal:'Clockwise deal',
  win:'You win at showdown',
  loss:'You lose at showdown',
  tie:'Split pot',
  sidepots:'All-in side pots',
  fold:'Fold and collect',
};

export function pokerScenario(name) {
  if (name === 'deal') return deal(undefined,[],3);
  const holes = name === 'win' ? ['As Ah','Ks Kh','Qs Qh'] :
    name === 'sidepots' ? ['7s 2c','As Ah','Ks Kh','Qs Qh'] : ['7s 2c','As Ah','Ks Kh'];
  const stacks = name === 'sidepots' ? [900,100,200,400] : holes.map(() => 500);
  const previous = deal(undefined,[],holes.length);
  previous.smallBlind = 1;
  previous.bigBlind = 2;
  previous.players.forEach((player,index) => {player.stack = stacks[index];player.rack = makeRack(stacks[index]);});
  let game = deal(previous);
  const board = cards(name === 'tie' ? 'Ts Js Qs Ks As' : '3s 4h 8c 9d Jd');
  const hands = holes.map(cards);
  const used = new Set([...board,...hands.flat()].map(card => card.id));
  const remainder = DECK.filter(card => !used.has(card.id));
  const draws = [remainder.pop(),...board.slice(0,3),remainder.pop(),board[3],remainder.pop(),board[4]];
  game.players.forEach((player,index) => {player.cards = hands[index];});
  game.deck = [...remainder,...draws.reverse()];
  if (name === 'fold') {
    while (!game.result) game = act(game,'fold');
  } else {
    game = act(game,'raise',stacks[0]);
    for (let step=0;step<30 && !game.result;step++) game = act(game,'call');
  }
  return game;
}

export const BLACKJACK_SCENARIOS = {
  natural:'Blackjack natural',
  split:'Split eights',
  double:'Double on eleven',
  dealerNatural:'Dealer natural',
};
export function blackjackScenario(name) {
  const draws = cards({natural:'As Ts Kh 7s',split:'8s 6s 8h Td 3c Kd Ts 5s',
    double:'5s 6s 6h Td Ts 5h',dealerNatural:'7s Ts 8s Ah'}[name]);
  const table = createBlackjack();
  table.shoe = [...table.shoe.filter(card => !draws.some(draw => draw.id === card.id)),...draws.slice().reverse()];
  table.shoeReady = true;
  let game = startRound(table,50,1);
  // Start in the player's decision phase so split/double can be tested immediately.
  if (name === 'split' || name === 'double') {
    for (let step=0;step<25 && game.phase !== 'player';step++) game = advanceBlackjack(game);
  }
  return game;
}
