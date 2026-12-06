import {useLayoutEffect, useState} from 'react';
import {DENOMINATIONS, LEGACY_RACK_SIZE} from './chipRack.js';
import {POKER_SEATS} from './poker.js';
import {BLACKJACK_SEATS} from './blackjack.js';

const SESSION_VERSION = 1;
const key = name => 'after-hours-session-' + name;

export function readSession(name, validate) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(name)));
    if (saved?.version === SESSION_VERSION && validate(saved.data)) return saved.data;
  } catch {
    // A blocked or damaged save leaves the table playable.
  }
  return null;
}

export function saveSession(name,data) {
  try {
    localStorage.setItem(key(name),JSON.stringify({version:SESSION_VERSION,data}));
  } catch {
    // The current game can still be played when browser storage is unavailable.
  }
}

export function useSavedTable(name,validate,create,restore,persist = true) {
  const [restored] = useState(() => {
    const saved = readSession(name,validate);
    return saved && restore ? restore(saved) : saved;
  });
  const [game,setGame] = useState(() => restored ?? create());
  useLayoutEffect(() => { if (persist) saveSession(name,game); }, [name,game,persist]);
  return [game,setGame,restored];
}

const validAmount = value => Number.isFinite(value) && value >= 0;
const validCount = value => Number.isSafeInteger(value) && value >= 0;
const validRack = rack => Array.isArray(rack) && (rack.length === LEGACY_RACK_SIZE || rack.length === DENOMINATIONS.length) && rack.every(validCount);
const validCards = cards => Array.isArray(cards) && cards.every(card => card &&
  validCount(card.id) && Number.isInteger(card.rank) && card.rank >= 2 && card.rank <= 14 && validCount(card.suit) && card.suit < 4);

function validPokerResult(result,count) {
  const occupied = seat => validCount(seat) && seat < count;
  return result === null || Boolean(result &&
    Array.isArray(result.winners) && result.winners.every(occupied) &&
    Array.isArray(result.awards) && result.awards.length === count && result.awards.every(validAmount) &&
    Array.isArray(result.payouts) && result.payouts.length === count && result.payouts.every(validAmount) &&
    Array.isArray(result.patterns) && result.patterns.every(pattern => pattern && occupied(pattern.seat) &&
      typeof pattern.reason === 'string' && Array.isArray(pattern.ids)) &&
    Array.isArray(result.revealOrder) && result.revealOrder.every(occupied));
}

export function validPoker(table) {
  const count = table?.players?.length;
  const occupied = seat => validCount(seat) && seat < count;
  return Boolean(table &&
    Array.isArray(table.players) && POKER_SEATS.includes(count) && table.players.every(player => player &&
      typeof player.name === 'string' && validCount(player.stack) && validCount(player.bet) && validCount(player.total) &&
      validRack(player.rack) && validRack(player.committed) && validCards(player.cards)) &&
    validCards(table.deck) && validCards(table.board) && validCards(table.burned) &&
    occupied(table.dealer) && occupied(table.smallBlind) && occupied(table.bigBlind) &&
    (table.result ? table.actor === -1 : occupied(table.actor)) && validCount(table.number) &&
    validCount(table.street) && table.street < 4 && validCount(table.price) && validCount(table.increment) &&
    Array.isArray(table.events) && table.events.every(event => event) && validPokerResult(table.result,count));
}

export function validBlackjack(table) {
  if (!table || !validAmount(table.bank) || !validCount(table.index) ||
    !validRack(table.rack) || !validRack(table.wagerRack) || !validCards(table.shoe) || !validCards(table.dealer) ||
    !Array.isArray(table.history) || !table.history.every(result => result && Number.isFinite(result.net))) return false;
  const result = table.phase === 'result' ? Boolean(table.result && validAmount(table.result.payout) && Number.isFinite(table.result.net)) : table.result === null;
  if (!result) return false;
  if (!table.boxes) return validCards(table.hand) && validAmount(table.wager) &&
    ['bet','deal','player','reveal','dealer','result'].includes(table.phase);
  const count = table.seatCount;
  const current = table.boxes[table.turn];
  const match = table.match;
  if (match && (match.seats !== count || !validCount(match.rounds) || !match.rounds || !validAmount(match.buyIn) ||
    !validCount(match.wager) || !match.wager || !Array.isArray(table.guestBanks) ||
    table.guestBanks.length !== count || !table.guestBanks.every(validAmount))) return false;
  return Boolean(BLACKJACK_SEATS.includes(count) && validCount(table.dealStep) && validCount(table.discarded) &&
    Array.isArray(table.boxes) && (table.phase === 'bet' ? table.boxes.length === 0 :
      match ? table.boxes.length >= 1 && table.boxes.length <= count*2 : table.boxes.length >= count && table.boxes.length <= count+1) &&
    table.boxes.every(box => box && validCount(box.seat) && box.seat < count && validCards(box.cards) && validAmount(box.wager)) &&
    ['bet','shuffle','burn','deal','peek','split','bots','player','reveal','dealer','result'].includes(table.phase) &&
    (!['split','bots','player'].includes(table.phase) || current));
}
