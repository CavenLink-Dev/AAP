export const TABLE_SPEED = .75;
let pace = 1;
export function setTablePace(value) { pace = {relaxed:.7,normal:1,quick:1.35}[value] ?? 1; }
export const tableTime = milliseconds => Math.round(milliseconds / (TABLE_SPEED*pace));
export const CARD_SLIDE_MS = 300;
export const CARD_FLIP_MS = 680;

// One physical pitch at a time, then turn the player's two cards after the deal.
export const CARD_PITCH_MS = CARD_SLIDE_MS + 70;
export const CARD_ARRIVAL_MS = CARD_SLIDE_MS + CARD_FLIP_MS;
export function pokerDealPlan(seats) {
  const pitches = [];
  for (let round = 0; round < 2; round++) {
    for (const seat of seats) pitches.push({seat,round,at:pitches.length*CARD_PITCH_MS});
  }
  const revealAt = (pitches.at(-1)?.at ?? 0)+CARD_SLIDE_MS;
  return {pitches,revealAt,readyAt:revealAt+2*CARD_FLIP_MS};
}
