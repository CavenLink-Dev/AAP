import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chipClusterCenter,chipSlide,insideFelt} from '../src/chipMotion.js';
import {addRacks, DENOMINATIONS, makeRack} from '../src/chipRack.js';
import {chipRows, playerChipFlights, splitChipRack} from '../src/chipStacks.js';

test('chip centers stay inside the inset felt ring and the straight blackjack rail', () => {
  for (const blackjack of [false,true]) {
    for (const [x,z] of [[0,0],[20,1],[-20,-15],[2,19],[.4,-30]]) {
      const [a,b] = insideFelt(x,z,.22,.22,blackjack);
      if (blackjack) assert.ok(b >= -3.17*.52+.22);
      assert.ok(Math.hypot((Math.abs(a)/(5.29-.22))**(1/.82),(Math.abs(b)/(3.17-.22))**(1/(blackjack ? .87 : .9))) <= 1+1e-12);
    }
  }
});

test('sliding chips slow down and settle without crossing through the felt', () => {
  assert.deepEqual(chipSlide(-.1),chipSlide(0));
  const samples = Array.from({length:11},(_,index) => chipSlide(index/10));
  assert.ok(samples[2].slide-samples[1].slide > samples[8].slide-samples[7].slide);
  assert.ok(samples.some(frame => frame.lift > 0));
  assert.ok(samples.every(frame => frame.lift >= 0));
  assert.deepEqual(chipSlide(1),{slide:1,lift:0,tilt:0});
  assert.equal(chipSlide(1.25).slide,1);
});

test('a starting rack spreads matching chips across short stacks', () => {
  const rows = chipRows(makeRack(2000));
  assert.deepEqual(rows.map(row => row.length),[3,2]);
  assert.deepEqual(rows.flat().map(({index,layers}) => [DENOMINATIONS[index],layers]),
    [[100,8],[100,2],[50,8],[50,8],[50,4]]);
});

test('the two player positions conserve exact play chips before and after a transfer', () => {
  const rack = [23,39,8,5,2,3];
  const [left,right] = splitChipRack(rack);
  assert.deepEqual(addRacks(left,right).slice(0,6),rack);
  assert.ok(rack.every((_,index) => Math.abs(left[index]-right[index]) <= 1));

  const positions = [[19,76],[81,76]];
  const pot = [50,63];
  const bets = playerChipFlights('move',rack,positions,pot);
  assert.deepEqual(bets.map(flight => flight.from),positions);
  assert.ok(bets.every(flight => flight.to === pot));
  const awards = playerChipFlights('award',rack,positions,pot,true);
  assert.deepEqual(awards.map(flight => flight.to),positions);
  assert.ok(awards.every(flight => flight.from === pot));
  assert.deepEqual(addRacks(...bets.map(flight => flight.rack)),addRacks(...awards.map(flight => flight.rack)));
  assert.equal(playerChipFlights('single',makeRack(10),positions,pot).length,1);
});

test('large racks keep every denomination and exact totals with limited visible layers', () => {
  const rack = [100,200,300,40,20,50,8,100];
  for (const pile of [false,true]) {
    const rows = chipRows(rack,pile);
    const stacks = rows.flat();
    assert.ok(rows.length <= 3);
    assert.ok(rows.every(row => row.length <= 3));
    assert.ok(stacks.every(stack => stack.layers <= (pile ? 5 : 8)));
    const counts = rack.map((_,index) => stacks.filter(stack => stack.index === index)
      .reduce((total,stack) => total+stack.count,0));
    assert.deepEqual(counts,rack);
  }
  assert.deepEqual(chipRows([]),[]);
});

test('chip clusters keep a shared footprint inside the rail', () => {
  const extentX = .91, extentZ = .46, marginX = .44, marginZ = .21;
  for (const blackjack of [false,true]) {
    for (const [x,z] of [[0,0],[4.8,2.9],[-4.1,-2.2],[.2,-2.9],[4.8,0]]) {
      const center = chipClusterCenter(x,z,extentX,extentZ,marginX,marginZ,blackjack);
      for (const dx of [-extentX,extentX]) {
        for (const dz of [-extentZ,extentZ]) {
          const corner = [center[0]+dx,center[1]+dz];
          const [fx,fz] = insideFelt(...corner,marginX,marginZ,blackjack);
          assert.ok(Math.hypot(fx-corner[0],fz-corner[1])<1e-10);
        }
      }
    }
  }
});
