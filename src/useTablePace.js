import {useEffect, useState} from 'react';
import {FLIGHT_MS} from './Chips.jsx';
import {SHUFFLE_MS} from './TableCards.jsx';
import {CARD_FLIP_MS, CARD_SLIDE_MS, CARD_PITCH_MS, pokerDealPlan, tableTime} from './tableTiming.js';
import {seatDirection} from './tableSeats.js';

const BOARD_SIZE = [0, 3, 4, 5];
const cue = (kind,id,direction = 0) => ({kind,id,direction});

function firstFrame(game) {
  const action = game.events.find(event => event.action);
  const street = game.events.find(event => event.street)?.street;
  const boardCount = street ? BOARD_SIZE[street-1] : game.board.length;
  const moving = Boolean(action?.chips?.some(Boolean));
  const folding = action?.kind === 'fold';
  const gesture = folding ? cue('muck',0,1) : moving ? cue('count',0) : action?.action === 'Check' ? cue('check',0) : null;
  const dealt = game.players.map(player => action ? player.cards.length : 0);
  return {game,action,dealt,heroFaces:dealt[0],boardCount,faceCount:boardCount,
    burns:street ? street-1 : game.burned.length,revealedSeats:[],moving,
    mucking:folding ? action.seat : null,cue:gesture,
    busy:!action || Boolean(street || game.result || moving || folding),shuffling:!action};
}

export function useTablePace(game, playSound, restored) {
  const [frame, setFrame] = useState(() => restored ? null : firstFrame(game));

  useEffect(() => {
    if (game === restored) return;
    const first = firstFrame(game);
    const timers = [];
    const step = (ms, update, sound) => timers.push(setTimeout(() => {
      if (sound) playSound.current(sound);
      setFrame(previous => ({...(previous?.game === game ? previous : first), ...update}));
    },tableTime(ms)));
    setFrame(first);
    let time = 0;
    if (!first.action) {
      step(30,{},'dealer-grip');
      step(65,{},'shuffle');
      step(190,{},'blinds-in');
      step(390,{},'dealer-button');
      step(FLIGHT_MS,{blindsDone:true});
      step(SHUFFLE_MS,{shuffling:false,cue:cue('square',SHUFFLE_MS)},'square');
      step(SHUFFLE_MS+215,{cutting:true},'cut');
      step(SHUFFLE_MS+605,{cutting:false,cue:null},'cut-land');
      const dealt = [...first.dealt];
      const start = SHUFFLE_MS+675;
      const plan = pokerDealPlan(game.dealOrder);
      for (const {seat,at} of plan.pitches) {
        dealt[seat]++;
        const direction = seatDirection(seat,game.players.length);
        step(start+at,{dealt:[...dealt],cue:cue('pitch',start+at,direction)},'card-pitch');
      }
      step(start+plan.revealAt,{heroFaces:dealt[0],cue:null},'reveal');
      time = start+plan.readyAt;
    } else {
      playSound.current(first.moving ? 'chip' : first.action.action === 'Fold' ? 'fold' : 'check');
      if (first.moving) {
        step(FLIGHT_MS,{moving:false,cue:null});
        time = FLIGHT_MS;
      } else if (first.mucking !== null) {
        time = 420;
        step(time,{mucking:null,cue:null},'muck-land');
      } else if (first.cue?.kind === 'check' && !game.result && !game.events.some(event => event.street)) {
        step(250,{cue:null});
      }
    }

    const revealOrder = game.result?.revealOrder ?? [];
    function showHands() {
      let revealed = [];
      for (const seat of revealOrder) {
        if (seat === 0) continue; // Your hand is face up from the deal.
        revealed = [...revealed,seat];
        const direction = seatDirection(seat,game.players.length);
        step(time+120,{revealedSeats:revealed,cue:cue('read',time+120,direction)},'reveal');
        step(time+120+CARD_FLIP_MS,{},'reveal');
        time += 2*CARD_FLIP_MS;
      }
      time += 220;
    }

    // In an all-in runout, table live hands before dealing remaining streets.
    const streets = game.events.filter(event => event.street);
    const earlyShow = game.runout && revealOrder.length > 0 && streets.length > 0;
    if (earlyShow) showHands();
    let boardCount = first.boardCount;
    for (const {street} of streets) {
      step(time+120,{burns:street,cue:cue('burn',time+120,-1)},'burn');
      time += 495;
      while (boardCount < BOARD_SIZE[street]) {
        step(time,{boardCount:++boardCount,flop:street === 1 ? 'stack' : null,cue:cue('pitch',time)},'card-pitch');
        time += CARD_PITCH_MS;
      }
      time += 100;
      if (street === 1) {
        step(time,{flop:'spread',cue:cue('spread',time)},'spread');
        time += 310;
      }
      const previousCount = BOARD_SIZE[street-1];
      for (let card=previousCount+1;card<=boardCount;card++) {
        step(time,{faceCount:card,cue:cue('turn',time)},'reveal');
        time += CARD_FLIP_MS;
      }
      step(time,{},'board-land');
      time += 100;
    }

    if (game.result) {
      if (revealOrder.length && !earlyShow) showHands();
      const collectingTime = time + 430;
      const direction = game.result.winners.length === 1 ? seatDirection(game.result.winners[0],game.players.length) : 0;
      step(collectingTime,{collecting:true,cue:cue('push',collectingTime,direction)},'award');
      step(collectingTime + FLIGHT_MS-120,{},'pot-land');
      step(collectingTime + FLIGHT_MS,{busy:false,collecting:false,cue:cue('rest',collectingTime+FLIGHT_MS)});
      step(collectingTime + FLIGHT_MS+520,{cue:null});
    } else if (time) step(time,{busy:false,cue:null});
    return () => timers.forEach(clearTimeout);
  }, [game, playSound, restored]);

  if (game === restored) return {
    view:game, dealt:game.players.map(player => player.cards.length), revealedSeats:game.result?.revealOrder ?? [],
    heroFaces:game.players[0].cards.length, faceCount:game.board.length, burns:game.burned.length,
    bets:[], collecting:null, motion:false,
  };
  const visible = frame?.game === game ? frame : firstFrame(game);
  const {dealt,heroFaces,revealedSeats,faceCount,burns,shuffling,cutting} = visible;
  const common = {
    dealt,heroFaces,revealedSeats,faceCount,burns,shuffling,cutting,motion:true,
    dealerCue:visible.cue,flop:visible.flop,mucking:visible.mucking,
    bets:visible.moving ? [visible.action] : !visible.action && !visible.blindsDone ? game.blinds : [],
    collecting:visible.collecting ? game.result : null,
  };
  if (!visible.busy) return {view:game,...common};

  const board = game.board.slice(0,visible.boardCount);
  const street = Math.max(0,faceCount-2);
  const players = game.result ? game.players.map((player,seat) => ({
    ...player, stack:player.stack - game.result.payouts[seat], rack:game.result.racksBeforePayout[seat],
  })) : game.players;
  return {
    view:{...game,board,players,street,actor:-1,result:null},
    animating:true, ...common,
  };
}
