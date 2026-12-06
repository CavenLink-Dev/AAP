import React, {useEffect, useRef, useState} from 'react';
import {chips, pot, OPPONENT_STYLES} from './poker.js';
import {TableScene} from './TableScene.jsx';
import {DealerStation, MuckFlight, TableCard} from './TableCards.jsx';
import {TableChips} from './Chips.jsx';
import {sumRacks} from './chipRack.js';
import {playerChipFlights, playerChipStacks} from './chipStacks.js';
import {TableOutcome, WinnerBadge} from './TableOutcome.jsx';
import {CARD_FLIP_MS} from './tableTiming.js';
import {OPPONENT_SEATS} from './tableSeats.js';

const PORTRAITS = ['','maya','victor','sasha','jordan'];
const POKER_POT = [50,66];
const PLAYER_CHIPS = [[21,79],[79,79]];

function Seat({player,x,seat,acting,button,winner}) {
  return <div className={'seat' + (acting ? ' acting' : '') + (player.folded ? ' folded' : '') + (winner ? ' winner' : '')}
    data-center={x === 50} style={{left:x+'%','--seat-delay':seat*45+'ms'}}>
    {winner && <WinnerBadge/>}
    <span className="sr-only">{OPPONENT_STYLES[seat]} opponent. {acting ? 'Thinking' : player.last}</span>
    <div className="seat-profile">
      <img className="avatar" src={'/' + PORTRAITS[seat] + '.webp'} alt="" draggable="false"/>
      <div className="seat-label">
        <strong title={player.name+' · '+OPPONENT_STYLES[seat]}>{player.name.split(' ')[0]}</strong><span aria-label={chips(player.stack)+' left'}>{chips(player.stack)}</span>
      </div>
      {button && <i className="dealer" title="Dealer button">D</i>}
    </div>
  </div>;
}

function OpponentCards({player,seat,x,highlights,dealt,revealed,mucked,motion}) {
  return <div className="opponent-cards" style={{left:x+'%'}} data-hole-lane={seat} data-revealed={revealed} data-mucked={mucked}
      role="group" aria-label={player.name + ' cards'} aria-hidden={mucked || player.folded}>
      {!player.folded && player.cards.slice(0,dealt).map((card,index) => <TableCard key={card.id} card={card} concealed={!revealed}
        slide={motion} turn={motion} delay={index*CARD_FLIP_MS} highlighted={highlights.has(card.id)}/>)}
  </div>;
}

function HoleCards({cards,dealt,faces,motion,highlights}) {
  return <div className="hero-cards" data-hole-lane="0" role="group" aria-label="Your cards">
      {Array.from({length:2},(_,index) => {
        const card = index < dealt ? cards[index] : undefined;
        return <TableCard key={index} card={card} concealed={index >= faces}
          slide={motion} turn={motion} delay={index*CARD_FLIP_MS} highlighted={highlights.has(card?.id)}/>;
      })}
  </div>;
}

function PotAmount({hand,amount}) {
  const previous = useRef({hand,amount});
  const [addition,setAddition] = useState(null);
  useEffect(() => {
    const last = previous.current;
    previous.current = {hand,amount};
    if (last.hand === hand && amount > last.amount) setAddition({total:amount,amount:amount-last.amount});
    else setAddition(null);
  },[hand,amount]);
  useEffect(() => {
    if (!addition) return;
    const timer = setTimeout(() => setAddition(null),1650);
    return () => clearTimeout(timer);
  },[addition]);
  return <div className="center-pot" aria-label={'Pot '+chips(amount)} role="group"
    style={{left:POKER_POT[0]+'%',top:(POKER_POT[1]+6)+'%'}}>
    <strong aria-hidden="true">{chips(amount)}</strong>
    {addition && <b key={addition.total} className="pot-delta" aria-hidden="true">+{chips(addition.amount)}</b>}
  </div>;
}

export function PokerTable({pace, active, showOutcome}) {
  const {view:game,dealt,heroFaces,revealedSeats,faceCount,burns,shuffling,cutting,motion,bets,collecting,dealerCue,flop,mucking} = pace;
  const hero = game.players[0];
  const profit = game.result ? game.result.payouts[0] - hero.total : 0;
  const outcome = game.result ?? collecting;
  const highlights = new Set(outcome?.patterns.flatMap(pattern => pattern.ids));
  const mucked = game.players.filter((player,seat) => player.cards.length && (player.folded ||
    (game.result?.show && !game.result.revealOrder.includes(seat)))).length - Number(mucking != null);
  const incoming = sumRacks(bets.map(bet => bet.chips));
  const pool = sumRacks(game.players.map(player => player.committed)).map((count,index) => count-incoming[index]);
  const chairs = OPPONENT_SEATS[game.players.length];
  const showHost = chairs.length < 4;
  const cardXs = chairs.map(x => 50+(x-50)*.83);
  const opponentRacks = cardXs.map(x => [x === 50 ? 61 : x,18]);
  const stacks = [...playerChipStacks(hero.rack,PLAYER_CHIPS),...game.players.slice(1).map((player,index) => ({
    name:player.name+' stack', rack:player.rack, position:opponentRacks[index], small:true,
  }))];
  if (!outcome) stacks.push({name:'Pot chips',rack:pool,position:POKER_POT,pile:true});
  const flights = [
    ...bets.flatMap(({seat,chips:rack}) => {
      const id = game.number+':'+seat+':'+game.players[seat].total;
      return seat ? [{id,rack,from:opponentRacks[seat-1],to:POKER_POT}] :
        playerChipFlights(id,rack,PLAYER_CHIPS,POKER_POT);
    }),
    ...(collecting?.transfers ?? []).flatMap(({seat,chips:rack}) => {
      const id = game.number+':payout:'+seat;
      return seat ? [{id,rack,from:POKER_POT,to:opponentRacks[seat-1],award:true}] :
        playerChipFlights(id,rack,PLAYER_CHIPS,POKER_POT,true);
    }),
  ];
  return <div className="stage poker-stage" data-dealer-visible={showHost} data-opponents={chairs.length}
    data-outcome={profit > 0 ? 'win' : profit < 0 ? 'loss' : undefined}>
    {active && <TableScene stacks={stacks} flights={flights}/>}
    <DealerStation shuffling={shuffling} cutting={cutting} discarded={burns} burning={motion}
      showHost={showHost} cue={dealerCue} mucked={mucked} hand={game.number} watching={game.actor === 0 && !game.result}/>
    {game.players.slice(1).map((player,index) => {
      const seat = index+1;
      return <Seat key={seat} player={player} x={chairs[index]} seat={seat} acting={game.actor === seat}
        button={game.dealer === seat} winner={game.result?.winners.includes(seat)}/>;
    })}
    <div className="felt-area poker-lanes">
      {game.players.slice(1).map((player,index) => {
        const seat = index+1;
        return <OpponentCards key={seat} player={player} seat={seat} x={cardXs[index]} highlights={highlights}
          dealt={dealt[seat]} revealed={revealedSeats.includes(seat)}
          mucked={Boolean(game.result?.show && !revealedSeats.includes(seat))} motion={motion}/>;
      })}
      <div className="board">
        <div className="community" aria-label="Community cards">
          {Array.from({length:5},(_,index) => {
            const card = game.board[index];
            return <TableCard key={game.number+':'+index} card={card} concealed={index >= faceCount}
              slide={motion} turn={motion} delay={index*CARD_FLIP_MS} highlighted={highlights.has(card?.id)}
              gathered={index < 3 && flop === 'stack'} spreading={index < 3 && flop === 'spread'}/>;
          })}
        </div>
      </div>
      <div className="hero-seat">
        <HoleCards key={game.number} cards={hero.cards} dealt={dealt[0]} faces={heroFaces} motion={motion} highlights={highlights}/>
        {profit > 0 && <WinnerBadge/>}
        {game.dealer === 0 && <i className="dealer hero-button" title="Dealer button">D</i>}
      </div>
      <TableChips stacks={stacks} flights={flights}/>
      <PotAmount hand={game.number+':'+hero.cards.map(card => card.id).join(':')} amount={game.result?.amount ?? pot(game)}/>
      <TableOutcome net={profit} visible={showOutcome} evenLabel={hero.folded ? 'You Folded' : 'Even hand'}/>
    </div>
    <div className="pov-hands" aria-hidden="true"/>
    {mucking != null && <MuckFlight seat={mucking}/>}
  </div>;
}
