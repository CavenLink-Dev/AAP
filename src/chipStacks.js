import {CHIP_ORDER, rackValue} from './chipRack.js';

const MAX_LAYOUT_STACKS = 9;
const MAX_STACKS_PER_VALUE = 4;

export function splitChipRack(rack) {
  const sides = [rack.map(() => 0),rack.map(() => 0)];
  CHIP_ORDER.forEach((index,slot) => {
    const count = rack[index] ?? 0;
    const half = Math.floor(count/2);
    sides[slot%2][index] = count-half;
    sides[1-slot%2][index] = half;
  });
  return sides;
}

export function playerChipStacks(rack,positions) {
  return splitChipRack(rack).map((part,side) => ({
    name:side ? 'Your right stack' : 'Your left stack',
    rack:part,position:positions[side],
  }));
}

export function playerChipFlights(id,rack,positions,spot,award = false) {
  return splitChipRack(rack).flatMap((part,side) => rackValue(part) ? [{
    id:id+':'+side,rack:part,award,
    from:award ? spot : positions[side],
    to:award ? positions[side] : spot,
  }] : []);
}

export function chipRows(rack, pile = false) {
  const maxLayers = pile ? 5 : 8;
  const values = CHIP_ORDER.filter(index => rack[index] > 0).map(index => ({
    index,count:rack[index],stacks:1,
  }));

  // Reserve one stack for each value, then give the largest piles more room.
  for (let slots=values.length;slots<MAX_LAYOUT_STACKS;slots++) {
    const largest = values.filter(({count,stacks}) => stacks < MAX_STACKS_PER_VALUE && count > stacks*maxLayers)
      .reduce((best,value) => !best || value.count/value.stacks > best.count/best.stacks ? value : best,null);
    if (!largest) break;
    largest.stacks++;
  }

  const stacks = values.flatMap(({index,count,stacks}) => Array.from({length:stacks},(_,number) => {
    const remaining = count-number*maxLayers;
    return {
      index,number,
      count:number === stacks-1 ? remaining : maxLayers,
      layers:Math.min(remaining,maxLayers),
    };
  }));
  const rows = Math.ceil(stacks.length/3);
  return Array.from({length:rows},(_,row) => {
    const base = Math.floor(stacks.length/rows);
    const extra = stacks.length%rows;
    const start = row*base+Math.min(row,extra);
    return stacks.slice(start,start+base+Number(row<extra));
  });
}
