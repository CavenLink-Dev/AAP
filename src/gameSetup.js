import {DEFAULT_VIEW} from './userSettings.js';
import {BLINDS, BUY_IN, POKER_SEATS} from './poker.js';
import {BLACKJACK_SEATS} from './blackjack.js';
import {readSession, saveSession, validBlackjack, validPoker} from './tableSession.js';

export const STACKS = [500,1000,2500,5000,10000];
export const STAKES = {low:[10,20],standard:BLINDS,high:[50,100]};
export const DIFFICULTY = {casual:'Casual',standard:'Standard',tough:'Tough'};
export const WAGERS = [25,50,100,250];
export const APPEARANCES = {classic:'Classic',brass:'Warm brass',midnight:'Midnight'};
export const BACKGROUNDS = {charcoal:'Charcoal',forest:'Deep green',slate:'Slate blue',lounge:'Lounge',walnut:'Walnut room'};
export const PROFILES = {
  learning:{label:'Learning',description:'Recognise cards and patterns with a coach and relaxed opponents.'},
  normal:{label:'Normal',description:'The classic AfterHours table at your own pace.'},
  competitive:{label:'Competitive',description:'Face stronger opponents in a fixed-stack match.'},
};

const setting = (key,options,fallback) => readSession(key,value => options.includes(value)) ?? fallback;
export const seatOptions = game => game === 'poker' ? POKER_SEATS : BLACKJACK_SEATS;
export const lengths = game => game === 'poker' ? [0,5,10,20] : [5,10,20];
export const tableSlot = (game,profile) => profile === 'normal' ? game : game+'-'+profile;
const preferenceSlot = (game,profile) => tableSlot(game,profile)+'-preferences';

export function savedTable(game,profile) {
  return readSession(tableSlot(game,profile),game === 'poker' ? validPoker : validBlackjack);
}

export function readPreferences(game,profile) {
  const seats = seatOptions(game);
  const poker = game === 'poker';
  const normal = profile === 'normal';
  const competitive = profile === 'competitive';
  const legacy = normal ? savedTable(game,profile) : null;
  let autoAdvance = true, motion = 'device';
  try { autoAdvance = localStorage.getItem('after-hours-auto-advance') !== 'off';
    const savedMotion = localStorage.getItem('after-hours-deal-motion');
    if (['device','full','gentle'].includes(savedMotion)) motion = savedMotion;
  } catch {}
  const defaults = {
    seats:normal ? setting(game+'-seats',seats,poker ? legacy?.players.length ?? 4 : legacy?.seatCount ?? 1) :
      poker ? 3 : competitive ? 2 : 1,
    buyIn:normal ? setting(game+'-buy-in',STACKS,BUY_IN) : competitive ? 1000 : BUY_IN,
    stakes:normal ? setting('poker-stakes',Object.keys(STAKES),'standard') : competitive ? 'low' : 'standard',
    difficulty:normal ? setting('poker-difficulty',Object.keys(DIFFICULTY),'standard') : 'standard',
    wager:normal ? setting('blackjack-default-wager',WAGERS,50) : 50,
    rounds:poker ? 0 : 10,
    ...DEFAULT_VIEW,
    tips:true,
    autoAdvance,
    motion,
    highContrast:false,
    appearance:'classic',
    background:'charcoal',
  };
  const saved = readSession(preferenceSlot(game,profile),value => value && seats.includes(value.seats) &&
    STACKS.includes(value.buyIn) && Object.hasOwn(STAKES,value.stakes) && Object.hasOwn(DIFFICULTY,value.difficulty) &&
    WAGERS.includes(value.wager) && lengths(game).includes(value.rounds) && typeof value.tips === 'boolean');
  if (!saved) return defaults;
  return {...defaults,...saved,
    autoAdvance:typeof saved.autoAdvance === 'boolean' ? saved.autoAdvance : autoAdvance,
    graphics:['auto','low','high'].includes(saved.graphics) ? saved.graphics : 'auto',
    pace:['relaxed','normal','quick'].includes(saved.pace) ? saved.pace : 'normal',
    motion:['device','full','gentle'].includes(saved.motion) ? saved.motion : motion,
    highContrast:saved.highContrast === true,
    appearance:Object.hasOwn(APPEARANCES,saved.appearance) ? saved.appearance : defaults.appearance,
    background:Object.hasOwn(BACKGROUNDS,saved.background) ? saved.background : defaults.background,
  };
}

export function savePreferences(game,profile,prefs) {
  saveSession(preferenceSlot(game,profile),prefs);
}
