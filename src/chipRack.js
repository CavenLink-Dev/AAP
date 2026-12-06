// Keep the first six positions stable for saved hands and chip transfers.
export const LEGACY_RACK_SIZE = 6;
export const DENOMINATIONS = [100, 50, 25, 5, 1, .5, 500, 10];
export const CHIP_ORDER = DENOMINATIONS.map((_,index) => index).sort((a,b) => DENOMINATIONS[b]-DENOMINATIONS[a]);
const empty = () => DENOMINATIONS.map(() => 0);

export function rackValue(rack) {
  return rack.reduce((sum,count,index) => sum + count*DENOMINATIONS[index],0);
}

export const addRacks = (a,b) => DENOMINATIONS.map((_,index) => (a[index] ?? 0)+(b[index] ?? 0));
export const sumRacks = racks => racks.reduce(addRacks,empty());

function fill(rack, amount, order) {
  for (const index of order) {
    const count = Math.floor(amount/DENOMINATIONS[index]);
    rack[index] += count;
    amount -= count*DENOMINATIONS[index];
  }
  return rack;
}

export function makeRack(amount) {
  const rack = empty();
  const [large, hundred, ...change] = CHIP_ORDER;
  rack[large] = Math.floor(Math.max(0,amount-2000)/500);
  const balance = amount-rack[large]*500;
  rack[hundred] = Math.floor(balance/200);
  return fill(rack,balance-rack[hundred]*100,change);
}

export function takeChips(rack, amount) {
  const remaining = DENOMINATIONS.map((_,index) => rack[index] ?? 0);
  const moved = empty();
  let needed = amount;
  for (const index of CHIP_ORDER) {
    const value = DENOMINATIONS[index];
    const count = Math.min(remaining[index],Math.floor(needed/value));
    remaining[index] -= count;
    moved[index] += count;
    needed -= count*value;
  }
  if (needed) {
    const position = CHIP_ORDER.findLastIndex(index => remaining[index] > 0);
    const index = CHIP_ORDER[position];
    const change = CHIP_ORDER.slice(position+1);
    remaining[index]--;
    fill(remaining,DENOMINATIONS[index]-needed,change);
    fill(moved,needed,change);
  }
  return {remaining,moved};
}
