import {addRacks, makeRack, sumRacks, takeChips} from './chipRack.js';
import {shuffledDeck} from './shuffle.js';

export const BLINDS = [25, 50];
export const BUY_IN = 2500;
export const NAMES = ['You', 'Maya Chen', 'Victor Kane', 'Sasha Reyes', 'Jordan Brooks'];
export const POKER_SEATS = [2,3,4,5];
export const STREETS = ['Pre-flop', 'Flop', 'Turn', 'River'];
export const HAND_NAMES = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
export const DECK = Array.from({length: 52}, (_, id) => ({id, rank: 2 + id % 13, suit: Math.floor(id / 13)}));
export const chips = amount => '$' + amount.toLocaleString('en-US', {
  minimumFractionDigits:Number.isInteger(amount) ? 0 : 2,
  maximumFractionDigits:2,
});

function sampleUnknownCards(list,limit) {
  for (let i = 0; i < limit; i++) {
    const j = i + Math.floor(Math.random() * (list.length - i));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function straight(ranks) {
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every(offset => ranks.includes(high - offset === 1 ? 14 : high - offset))) return high;
  }
  return 0;
}

function encode(kind, ranks) {
  let score = kind;
  for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] ?? 0);
  return score;
}

export function evaluate(cards) {
  const suits = [[], [], [], []];
  const counts = Array(15).fill(0);
  for (const {rank, suit} of cards) {
    counts[rank]++;
    suits[suit].push(rank);
  }
  const ranks = [], pairs = [], trips = [], quads = [];
  for (let rank = 14; rank >= 2; rank--) {
    if (counts[rank]) ranks.push(rank);
    if (counts[rank] >= 2) pairs.push(rank);
    if (counts[rank] >= 3) trips.push(rank);
    if (counts[rank] === 4) quads.push(rank);
  }
  const flush = suits.find(suit => suit.length >= 5)?.sort((a,b) => b-a);
  const straightFlush = flush && straight(flush);
  if (straightFlush) return encode(8, [straightFlush]);
  if (quads.length) return encode(7, [quads[0], ranks.find(rank => rank !== quads[0])]);
  const housePair = pairs.find(rank => rank !== trips[0]);
  if (trips.length && housePair) return encode(6, [trips[0], housePair]);
  if (flush) return encode(5, flush);
  const run = straight(ranks);
  if (run) return encode(4, [run]);
  if (trips.length) return encode(3, [trips[0], ...ranks.filter(rank => rank !== trips[0]).slice(0, 2)]);
  if (pairs.length >= 2) return encode(2, [...pairs.slice(0, 2), ranks.find(rank => !pairs.slice(0, 2).includes(rank))]);
  if (pairs.length) return encode(1, [pairs[0], ...ranks.filter(rank => rank !== pairs[0]).slice(0, 3)]);
  return encode(0, ranks);
}
export const rankName = cards => {
  const score = evaluate(cards);
  const kind = Math.floor(score / 15 ** 5);
  return kind === 8 && Math.floor(score / 15 ** 4) % 15 === 14 ? 'Royal flush' : HAND_NAMES[kind];
};
const RANK_LABELS = ['','','Twos','Threes','Fours','Fives','Sixes','Sevens','Eights','Nines','Tens','Jacks','Queens','Kings','Aces'];
const SUIT_LABELS = ['Spades','Hearts','Clubs','Diamonds'];
const RANK_SHORT = ['','','2','3','4','5','6','7','8','9','10','J','Q','K','A'];

export function winningPattern(cards, comparisonScore = null) {
  const score = evaluate(cards);
  const digits = [];
  let remaining = score;
  for (let i=0;i<5;i++) {
    digits.unshift(remaining%15);
    remaining = Math.floor(remaining/15);
  }
  const [top,second] = digits;
  const kind = remaining === 8 && top === 14 ? 'Royal flush' : HAND_NAMES[remaining];
  let selected, reason=kind;
  if (remaining === 4 || remaining === 8) {
    const ranks = Array.from({length:5}, (_,i) => top-i === 1 ? 14 : top-i);
    const suit = remaining === 8 ? [0,1,2,3].find(suit => ranks.every(rank => cards.some(card => card.suit === suit && card.rank === rank))) : undefined;
    selected = ranks.map(rank => cards.find(card => card.rank === rank && (suit === undefined || card.suit === suit)));
    reason += ' · ' + [...ranks].reverse().map(rank => RANK_SHORT[rank]).join('–');
  } else if (remaining === 5) {
    const suit = [0,1,2,3].find(suit => cards.filter(card => card.suit === suit).length >= 5);
    selected = digits.map(rank => cards.find(card => card.rank === rank && card.suit === suit));
    reason += ' · ' + SUIT_LABELS[suit];
  } else {
    const groups = [2,6].includes(remaining) ? [top,second] : [top];
    selected = remaining === 6 ? [
      ...cards.filter(card => card.rank === top).slice(0,3),
      ...cards.filter(card => card.rank === second).slice(0,2),
    ] : cards.filter(card => groups.includes(card.rank));
    reason = remaining === 0 ? 'High card · ' + RANK_SHORT[top] :
      remaining === 1 ? 'Pair of ' + RANK_LABELS[top] :
      [3,7].includes(remaining) ? (remaining === 3 ? 'Three ' : 'Four ') + RANK_LABELS[top] :
      kind + ' · ' + groups.map(rank => RANK_LABELS[rank]).join(' & ');
    if (comparisonScore !== null && Math.floor(comparisonScore/15**5) === remaining) {
      const decidingIndex = digits.findIndex((digit,index) => digit !== Math.floor(comparisonScore/15**(4-index))%15);
      if (decidingIndex >= groups.length) {
        const kicker = digits[decidingIndex];
        selected.push(cards.find(card => card.rank === kicker));
        reason += ' · ' + RANK_SHORT[kicker] + ' kicker';
      }
    }
  }
  return {reason, ids:selected.map(card => card.id)};
}
const live = player => !player.folded;
const funded = player => live(player) && player.stack > 0;
const clockwise = (start, players, predicate) => {
  for (let step = 1; step <= players.length; step++) {
    const seat = (start + step) % players.length;
    if (predicate(players[seat], seat)) return seat;
  }
  return -1;
};
function seatOrder(after,players,include) {
  return Array.from({length:players.length},(_,index) => (after+index+1)%players.length)
    .filter(seat => include(players[seat]));
}

const pushChips = (player, amount) => {
  const {remaining,moved} = takeChips(player.rack,amount);
  player.rack = remaining;
  player.committed = addRacks(player.committed,moved);
  player.stack -= amount;
  player.bet += amount;
  player.total += amount;
  return moved;
};

export function deal(previous, buyIns = [], seatCount = previous?.players.length ?? 4, rules = previous?.rules) {
  const {buyIn = BUY_IN, stakes = BLINDS} = rules ?? {};
  const shuffled = shuffledDeck(DECK);
  const cut = shuffled.length / 2;
  const deck = [...shuffled.slice(cut),...shuffled.slice(0,cut)];
  const players = NAMES.slice(0,seatCount).map((name, seat) => ({
    name, stack: previous?.players[seat]?.stack ?? buyIn, cards: [],
    rack: previous?.players[seat]?.rack ?? makeRack(buyIn), committed:makeRack(0),
    folded: false, bet: 0, total: 0, actedAt: null, last: '',
  }));
  const seated = players.filter(funded).length;
  const big = previous ? clockwise(Math.min(previous.bigBlind,players.length-1),players,funded) : players.length-1;
  const occupied = seatOrder(big,players,funded);
  const sameSize = previous?.players.length === seatCount;
  const small = seated === 2 ? occupied[0] : sameSize ? previous.bigBlind : occupied.at(-2);
  const dealer = seated === 2 ? small : sameSize ? previous.smallBlind : occupied.at(-3);
  const dealOrder = seatOrder(dealer,players,funded);
  for (const player of players) player.folded = !player.stack;
  for (let round=0;round<2;round++) {
    for (const seat of dealOrder) players[seat].cards.push(deck.pop());
  }
  const blinds = [];
  const log = buyIns.map(({seat,amount}) => ({type:'buy-in',seat,amount,street:0}));
  for (const [seat,label,amount] of [[small,'Small blind',stakes[0]],[big,'Big blind',stakes[1]]]) {
    if (!funded(players[seat])) continue;
    const player = players[seat];
    const posted = Math.min(player.stack,amount);
    blinds.push({seat,chips:pushChips(player,posted)});
    log.push({type:'blind',seat,amount:posted,label,street:0});
    player.last = label;
  }
  log.push({type:'deal',street:0});
  const game = {
    history:previous ? handHistory(previous) : [], log, fullLog:true, players, dealer, smallBlind:small, bigBlind:big, deck, burned:[], dealOrder,
    number:(previous?.number ?? 0)+1, blinds, rules, price:stakes[1], increment:stakes[1],
    board:[], street:0, actor:-1, aggressor:-1, runout:false, result:null, events:[],
  };
  advance(game, big);
  return game;
}

export function nextCashHand(previous,topUp = false,seatCount = previous.players.length,rules = previous.rules) {
  if (!previous.result || (!topUp && previous.players[0].stack === 0)) return previous;
  if (!POKER_SEATS.includes(seatCount)) return previous;
  return continueCashHand(previous,topUp,seatCount,rules);
}

export function pokerMatchResult(game, limit) {
  if (!game.result) return null;
  const stacks = game.players.map(player => player.stack);
  const remaining = stacks.filter(stack => stack > 0).length;
  if (remaining === 1) return {stacks, reason:'Table cleared'};
  if (!stacks[0]) return {stacks, reason:'No chips remaining', eliminated:true};
  if (limit && game.number >= limit) return {stacks, reason:'Hand limit reached'};
  return null;
}

export function nextMatchHand(game, limit) {
  if (!game.result || pokerMatchResult(game,limit)) return game;
  return deal(game);
}

function continueCashHand(previous,topUp,seatCount,rules) {
  const buyIns = [];
  const buyIn = rules?.buyIn ?? BUY_IN;
  const history = handHistory(previous);
  const players = previous.players.map((player,seat) => {
    if (seat >= seatCount) return player;
    const add = seat === 0 ? (topUp ? Math.max(0,buyIn-player.stack) : 0) :
      (player.stack === 0 ? buyIn : 0);
    if (!add) return player;
    buyIns.push({seat,amount:add});
    return {...player,stack:player.stack+add,rack:addRacks(player.rack,makeRack(add))};
  });
  for (let seat=players.length;seat<seatCount;seat++) buyIns.push({seat,amount:buyIn});
  return deal({...previous,players,history},buyIns,seatCount,rules);
}

export function reseatPoker(previous,seatCount,rules) {
  if (!POKER_SEATS.includes(seatCount) || seatCount === previous.players.length) return previous;
  if (previous.result) return nextCashHand(previous,previous.players[0].stack === 0,seatCount,rules);
  const players = previous.players.map(player => ({...player, stack:player.stack+player.total,
    rack:addRacks(player.rack,player.committed)}));
  return continueCashHand({...previous,players},false,seatCount,rules);
}

function reviewHand(game) {
  const {result} = game;
  return {
    number:game.number, board:game.board, pot:result.amount, log:game.log ?? [], fullLog:game.fullLog ?? false,
    headline:result.headline, patterns:result.patterns,
    seats:game.players.map((player,seat) => ({
      name:player.name, seat, folded:player.folded,
      cards:seat === 0 || result.revealOrder.includes(seat) ? player.cards : [],
      award:result.awards[seat], returned:result.payouts[seat]-result.awards[seat],
      net:result.payouts[seat]-player.total,
    })),
  };
}

export function handHistory(game) {
  return game.history ?? (game.result ? [reviewHand(game)] : []);
}

export const pot = game => game.players.reduce((sum, player) => sum + player.total, 0);

export const clampWager = (amount,{min,max}) => Math.max(min,Math.min(max,Math.round(amount)));

export function options(game, seat = game.actor) {
  const player = game.players[seat];
  if (!player) return null;
  const toCall = Math.max(0, game.price - player.bet);
  const call = Math.min(player.stack, toCall);
  const max = player.stack + player.bet;
  const min = Math.min(max, game.price + game.increment);
  const reopened = player.actedAt === null || game.price - player.actedAt >= game.increment;
  const canRaise = funded(player) && max > game.price && reopened && game.players.some((other, i) => i !== seat && funded(other));
  return {call, toCall, min, max, canRaise};
}

export function act(previous, action, target) {
  if (previous.actor < 0) return previous;
  const game = structuredClone(previous);
  const seat = game.actor;
  const player = game.players[seat];
  const legal = options(game);
  game.events = [];
  const previousBet = player.bet;
  const opening = game.price === 0;
  let wagerChips;
  if (action === 'fold') {
    player.folded = true;
    player.last = 'Fold';
  } else if (action === 'raise' && legal.canRaise && Number.isSafeInteger(target) && target >= legal.min && target <= legal.max) {
    const increase = target - game.price;
    wagerChips = pushChips(player, target - player.bet);
    game.price = target;
    game.aggressor = seat;
    if (increase >= game.increment) game.increment = increase;
    player.last = player.stack ? 'Raise' : 'All in';
  } else if (action === 'call') {
    wagerChips = pushChips(player, legal.call);
    player.last = !player.stack ? 'All in' : legal.call ? 'Call' : 'Check';
  } else {
    return previous;
  }
  player.actedAt = game.price;
  game.events.push({seat, kind:action, action:player.last, amount: action === 'raise' ? game.price : action === 'call' ? legal.call : 0, chips:wagerChips});
  (game.log ??= []).push({
    type:action === 'raise' ? opening ? 'bet' : 'raise' : action === 'call' && !legal.call ? 'check' : action,
    seat, street:game.street, amount:player.bet-previousBet, to:player.bet, allIn:!player.stack,
  });
  advance(game, seat);
  return game;
}

function showdownOrder(game,scores,contested) {
  const beforeAggressor = (game.aggressor + game.players.length - 1) % game.players.length;
  const called = game.aggressor >= 0 && live(game.players[game.aggressor]);
  const order = seatOrder(called ? beforeAggressor : game.dealer,game.players,live);
  if (game.runout) return order;

  // A hand can be behind in the main pot and still be live in a side pot.
  const bestShown = contested.map(() => -1);
  return order.filter((seat,index) => {
    const inContention = contested.map(eligible => eligible.includes(seat));
    if (index > 0 && !inContention.some((eligible,pot) => eligible && scores[seat] >= bestShown[pot])) return false;
    inContention.forEach((eligible,pot) => {
      if (eligible) bestShown[pot] = Math.max(bestShown[pot],scores[seat]);
    });
    return true;
  });
}

function settle(game, show) {
  const payouts = game.players.map(() => 0);
  const awards = game.players.map(() => 0);
  const comparisons = game.players.map(() => null);
  const contested = [];
  const levels = [...new Set(game.players.map(player => player.total).filter(Boolean))].sort((a,b) => a-b);
  const scores = game.players.map(player => show && live(player) ? evaluate([...player.cards, ...game.board]) : 0);
  const seatCount = game.players.length;
  const orderFromButton = seat => (seat - game.dealer - 1 + seatCount) % seatCount;
  let lower = 0;
  for (const level of levels) {
    const members = game.players.map((_, seat) => seat).filter(seat => game.players[seat].total >= level);
    const size = (level - lower) * members.length;
    lower = level;
    const eligible = members.filter(seat => live(game.players[seat]));
    if (members.length === 1 || eligible.length === 0) {
      for (const seat of members) payouts[seat] += size / members.length;
      continue;
    }
    contested.push(eligible);
    const best = Math.max(...eligible.map(seat => scores[seat]));
    const runnerUp = Math.max(-1,...eligible.filter(seat => scores[seat] < best).map(seat => scores[seat]));
    const winners = eligible.filter(seat => scores[seat] === best)
      .sort((a,b) => orderFromButton(a) - orderFromButton(b));
    winners.forEach((seat, index) => {
      const share = Math.floor(size / winners.length) + Number(index < size % winners.length);
      payouts[seat] += share;
      awards[seat] += share;
      if (runnerUp >= 0) comparisons[seat] = Math.max(comparisons[seat] ?? -1,runnerUp);
    });
  }
  const winners = awards.flatMap((amount, seat) => amount ? [seat] : []);
  const description = winners.map(seat => NAMES[seat]).join(' & ');
  const revealOrder = show ? showdownOrder(game,scores,contested) : [];
  const primary = winners.reduce((best, seat) => awards[seat] > (awards[best] ?? -1) ? seat : best, -1);
  const patterns = winners.map(seat => ({
    seat, ...(show ? winningPattern([...game.players[seat].cards,...game.board],comparisons[seat]) : {reason:'Everyone else folded',ids:[]}),
  }));
  const racksBeforePayout = game.players.map(player => player.rack);
  let pool = sumRacks(game.players.map(player => player.committed));
  const transfers = [];
  game.players.forEach((player,seat) => {
    const amount = payouts[seat];
    if (!amount) return;
    const {remaining,moved} = takeChips(pool,amount);
    pool = remaining;
    player.rack = addRacks(player.rack,moved);
    player.stack += amount;
    transfers.push({seat,chips:moved});
  });
  game.actor = -1;
  game.result = {
    winners, show, revealOrder, primary, payouts, awards, patterns, transfers, racksBeforePayout, amount: awards.reduce((sum, amount) => sum + amount, 0),
    headline: winners.length === 1 ? (primary === 0 ? 'You win the pot' : description + ' wins') : description + ' split the pots',
    detail: show && primary >= 0 ? rankName([...game.players[primary].cards, ...game.board]) : 'Everyone else folded',
  };
  game.history = [reviewHand(game),...(game.history ?? [])].slice(0,8);
}

function advance(game, from) {
  while (!game.result) {
    if (game.players.filter(live).length === 1) {
      settle(game, false);
      return;
    }
    const multiple = game.players.filter(funded).length > 1;
    if (!multiple) game.price = Math.max(...game.players.filter(live).map(player => player.bet));
    game.actor = clockwise(from, game.players, player =>
      funded(player) && (player.bet < game.price || (multiple && player.actedAt === null)));
    if (game.actor !== -1) return;
    if (!multiple) game.runout = true;
    if (game.street === 3) {
      settle(game, true);
      return;
    }
    game.street++;
    game.burned.push(game.deck.pop());
    const cards = game.street === 1 ? 3 : 1;
    for (let i = 0; i < cards; i++) game.board.push(game.deck.pop());
    game.price = 0;
    game.increment = (game.rules?.stakes ?? BLINDS)[1];
    game.aggressor = -1;
    game.players.forEach(player => { player.bet = 0; player.actedAt = null; player.last = ''; });
    game.events.push({street: game.street});
    (game.log ??= []).push({type:'street',street:game.street});
    from = game.dealer;
  }
}

export const OPPONENT_STYLES = ['', 'Patient', 'Cautious', 'Aggressive', 'Balanced'];
const PERSONALITIES = [
  null,
  {risk: .035, bluff: .055, sizing: .48},
  {risk: -.015, bluff: .025, sizing: .62},
  {risk: .075, bluff: .125, sizing: .75},
  {risk: .01, bluff: .075, sizing: .57},
];

export function botAction(game,difficulty = 'standard') {
  const {actor, players, board} = game;
  const hero = players[actor].cards;
  const rivals = players.filter((player, seat) => seat !== actor && live(player)).length;
  const visible = new Set([...hero, ...board].map(card => card.id));
  const unseen = DECK.filter(card => !visible.has(card.id));
  const missing = 5 - board.length;
  let equity = 0;
  const trials = difficulty === 'expert' ? 256 : difficulty === 'tough' ? 128 : ['casual','learning'].includes(difficulty) ? 32 : 64;
  for (let run = 0; run < trials; run++) {
    sampleUnknownCards(unseen, missing + 2 * rivals);
    const finalBoard = [...board, ...unseen.slice(0, missing)];
    const ownScore = evaluate([...hero, ...finalBoard]);
    let split = 1;
    for (let i = missing; i < missing + rivals * 2; i += 2) {
      const enemyScore = evaluate([...finalBoard, unseen[i], unseen[i + 1]]);
      if (enemyScore > ownScore) { split = 0; break; }
      if (enemyScore === ownScore) split++;
    }
    if (split) equity += 1 / split / trials;
  }
  const legal = options(game);
  const style = PERSONALITIES[actor];
  const pressure = legal.call / (pot(game) + legal.call);
  if (difficulty === 'learning') {
    if (legal.call && equity < Math.max(.14,pressure-.04)) return ['fold'];
    if (legal.canRaise && equity > .73 && Math.random() < .25) return ['raise',legal.min];
    return ['call'];
  }
  if (difficulty === 'expert') {
    const opponents = players.filter((player,seat) => seat !== actor && live(player));
    const inPosition = actor === game.dealer;
    const edge = equity-1/(rivals+1);
    const risk = legal.call/Math.max(1,players[actor].stack);
    const thinValue = edge > (inPosition ? .11 : .16) && equity > pressure+.11;
    const bluff = inPosition && rivals === 1 && game.street >= 2 && !legal.call && edge < -.12 && Math.random() < .13;
    if (legal.canRaise && (bluff || (thinValue && Math.random() < .78))) {
      const effective = Math.min(players[actor].stack,Math.max(...opponents.map(player => player.stack)));
      const size = Math.round((pot(game)+legal.call)*(edge > .31 ? .72 : .48));
      const target = game.price + Math.min(effective,Math.max(game.increment,size));
      return ['raise',Math.min(legal.max,Math.max(legal.min,target))];
    }
    return legal.call && equity < pressure+(risk > .5 ? .08 : .025) ? ['fold'] : ['call'];
  }
  const noise = (Math.random() - .5) * (difficulty === 'tough' ? .055 : difficulty === 'casual' ? .30 : .13);
  const strength = equity + style.risk + noise;
  const bluff = Math.random() < style.bluff && legal.call <= (game.rules?.stakes ?? BLINDS)[1] * 2;
  if (legal.canRaise && (bluff || (strength > .43 + .25 / rivals && Math.random() < .72))) {
    const raise = Math.max(game.increment, Math.round(pot(game) * style.sizing / 25) * 25);
    return ['raise',Math.min(legal.max,game.price+raise)];
  }
  if (legal.call && strength < Math.max(pressure + .025, .65 / (rivals + 1) - .035)) return ['fold'];
  return ['call'];
}
