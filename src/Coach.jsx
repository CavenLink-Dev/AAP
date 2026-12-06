import {basicBlackjackMove, handValue} from './blackjack.js';
import {cardName} from './Card.jsx';
import {chips, DECK, options, pot, winningPattern} from './poker.js';

function CardsReadout({label,cards}) {
  if (!cards.length) return null;
  return <div className="coach-cards">{label}<ul>{cards.map(card => <li key={card.id}>{cardName(card)}</li>)}</ul></div>;
}

function pokerDraw(cards, roomToDraw) {
  if (!roomToDraw) return '';
  const suits = [0,0,0,0];
  const ranks = new Set();
  for (const card of cards) {
    suits[card.suit]++;
    ranks.add(card.rank);
    if (card.rank === 14) ranks.add(1);
  }
  if (suits.includes(4)) return 'Four cards share a suit. One more of that suit can make a flush.';
  for (let rank=1;rank<=10;rank++) {
    if ([0,1,2,3,4].every(offset => ranks.has(rank+offset))) return '';
  }
  for (let rank=2;rank<=10;rank++) {
    if ([0,1,2,3].every(offset => ranks.has(rank+offset)) && !ranks.has(rank-1) && !ranks.has(rank+4))
      return 'Four ranks are in sequence. Either end can complete an open-ended straight.';
  }
  for (let rank=1;rank<=10;rank++) {
    if ([0,1,2,3,4].filter(offset => ranks.has(rank+offset)).length === 4)
      return 'One missing rank could complete a straight. The board is shared with every player.';
  }
  return '';
}

export function PokerCoach({game,faces,boardCount}) {
  const own = game.players[0].cards.slice(0,faces);
  const board = game.board.slice(0,boardCount);
  const known = [...own,...board];
  const pair = own.length === 2 && own[0].rank === own[1].rank;
  const suited = own.length === 2 && own[0].suit === own[1].suit;
  const hand = known.length >= 5 ? winningPattern(known).reason :
    pair ? 'Pocket pair' : suited ? 'Suited starting cards' : own.length === 2 ? 'Unpaired starting cards' : 'Waiting for the deal';
  const draw = known.length >= 5 ? pokerDraw(known,board.length < 5) : '';
  const legal = options(game,0);
  const callOdds = game.actor === 0 && legal.call > 0 ? Math.ceil(100*legal.call/(pot(game)+legal.call)) : null;
  return <div className="coach-content">
    <strong>{hand}</strong>
    <CardsReadout label="Your cards" cards={own}/>
    <CardsReadout label="Community cards" cards={board}/>
    {draw && <p>{draw}</p>}
    {callOdds !== null ? <p>Calling costs {chips(legal.call)}. Immediate pot odds need roughly <b>{callOdds}%</b> equity to break even, before future bets or side pots.</p> :
      game.actor === 0 && <p>Check to see the next action without adding chips, or bet if you want to set the price.</p>}
    <p>Make your best five-card hand using any combination of your cards and the board.</p>
  </div>;
}

function bustRisk(hand, known) {
  const ranks = Array(15).fill(24);
  for (const card of known) ranks[card.rank]--;
  const total = ranks.slice(2).reduce((sum,count) => sum+count,0);
  const fail = DECK.slice(0,13).reduce((sum,card) => handValue([...hand,card]).total > 21 ? sum+ranks[card.rank] : sum,0);
  return Math.round(100*fail/total);
}

const MOVES = {hit:'Hit',stand:'Stand',double:'Double',split:'Split'};
export function BlackjackCoach({game,concealDealer,legal}) {
  const current = game.boxes[game.turn]?.seat === 0 ? game.boxes[game.turn] : game.boxes.find(box => box.seat === 0);
  const hand = current?.cards ?? [];
  const dealer = concealDealer ? game.dealer.slice(0,1) : game.dealer;
  const {total,soft} = handValue(hand);
  const turn = game.phase === 'player' && dealer.length > 0 && hand.length > 0;
  const recommended = turn ? basicBlackjackMove(hand,dealer[0],legal) : null;
  const known = [...dealer,...game.boxes.flatMap(box => box.cards)];
  return <div className="coach-content">
    <strong>{hand.length ? (soft ? 'Soft ' : 'Total ')+total : 'Get closer to 21'}</strong>
    <CardsReadout label="Your cards" cards={hand}/>
    <CardsReadout label={concealDealer ? 'Dealer upcard' : 'Dealer cards'} cards={dealer}/>
    {soft && <p>An Ace counts as 11 here. It can count as 1 if you draw a card.</p>}
    {recommended && <p>Basic strategy suggests <b>{MOVES[recommended]}</b> for this total and dealer upcard. Drawing one card has an estimated <b>{bustRisk(hand,known)}%</b> bust chance, based on the current visible cards in a six-deck shoe.</p>}
    <p>The dealer stands on all 17s. A natural Blackjack pays 3:2.</p>
  </div>;
}
