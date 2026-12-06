import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Minus, Plus} from 'lucide-react';
import {TableChips, FLIGHT_MS} from './Chips.jsx';
import {takeChips} from './chipRack.js';
import {playerChipFlights, playerChipStacks} from './chipStacks.js';
import {TableScene} from './TableScene.jsx';
import {DealerStation, SHUFFLE_MS, TableCard} from './TableCards.jsx';
import {TableDialog} from './TableDialog.jsx';
import {TableOutcome, WinnerBadge, useTableOutcome} from './TableOutcome.jsx';
import {CARD_FLIP_MS, CARD_SLIDE_MS, CARD_ARRIVAL_MS, tableTime} from './tableTiming.js';
import {chips, NAMES} from './poker.js';
import {tableSound, unlockAudio} from './audio.js';
import {readSession,saveSession,useSavedTable,validBlackjack} from './tableSession.js';
import {tableSlot} from './gameSetup.js';
import {seatDirection} from './tableSeats.js';
import {BlackjackCoach} from './Coach.jsx';
import {MatchSummary} from './MatchSummary.jsx';
import {advanceBlackjack, blackjackMatchResult, blackjackMoves, blackjackWager, clearRound, createBlackjack, handValue,
  maxWager, MIN_WAGER, playerMove, reseatBlackjack, restoreBlackjack, startRound} from './blackjack.js';

const OUTCOME_SOUNDS = {
  win:'cash-in', blackjack:'cash-in', dealerBust:'cash-in',
  loss:'blackjack-loss', bust:'blackjack-bust', dealerBlackjack:'blackjack-dealer-natural', push:'blackjack-push',
};
const CARD_ARRIVAL = CARD_ARRIVAL_MS;
const PHASE_DELAY = {shuffle:SHUFFLE_MS+80,burn:480,deal:CARD_ARRIVAL,peek:CARD_SLIDE_MS+120+310+80,bots:CARD_ARRIVAL,
  split:CARD_ARRIVAL,reveal:CARD_ARRIVAL,dealer:CARD_ARRIVAL};
const MOVE_SOUNDS = {hit:'blackjack-hit', stand:'blackjack-stand', double:'blackjack-double', split:'blackjack-bet'};
const PLAYER_RACK = [[21,75],[79,75]];
const SPLIT_RACK = [[19,62],[81,62]];
const DEALER_RACK = [71,25];
const extraRows = (count,perRow) => Math.max(0,Math.ceil(count/perRow)-1);

function Hand({name,cards,kind,concealed,winner,badge,acting,wager,result,stack,peek,lastCard,motion,perRow = 7}) {
  const shown = concealed ? cards.slice(0,1) : cards;
  const {total,soft} = handValue(shown);
  return <div className={'bj-hand bj-hand-'+kind+(winner ? ' winning-hand' : '')+(acting ? ' active-box' : '')}>
    <div className="bj-hand-label">
      {badge && <WinnerBadge/>}
      <strong>{name}</strong>{shown.length > 0 && <span>{soft ? 'Soft ' : ''}{total > 21 ? 'Bust' : total}</span>}
    </div>
    <div className="bj-cards" style={{'--cards-per-row':Math.min(perRow,Math.max(2,cards.length))}} aria-label={name + ' cards'}>
      {cards.length ? cards.map((card,index) => {
        const faceDown = concealed && index === 1;
        const slide = motion && card.id === lastCard;
        return <TableCard key={card.id} card={card} concealed={faceDown} slide={slide}
          turn={motion && (slide || (kind === 'dealer' && index === 1))}
          highlighted={winner} peek={peek && faceDown}/>;
      }) : <><TableCard/><TableCard/></>}
    </div>
    {kind === 'guest' && (result || wager > 0) && <small className="bj-box-wager">{result?.label ?? chips(wager)}</small>}
    {stack !== undefined && <small className="bj-box-wager bj-guest-stack">{chips(stack)}</small>}
  </div>;
}

export function Blackjack({active,blocked,soundEnabled,seatCount,fresh,autoAdvance,buyIn,defaultWager,onBalance,showHistory,onCloseHistory,
  profile,matchRounds,showCoach,onCloseCoach,onRematch,onLobby,developmentTable}) {
  const competitive = profile === 'competitive';
  const slot = tableSlot('blackjack',profile);
  const [game,setGame,restored] = useSavedTable(slot,value => !fresh && Boolean(value.match) === competitive && validBlackjack(value),
    () => import.meta.env.DEV && developmentTable ? developmentTable : createBlackjack(buyIn,competitive ? {seats:seatCount,rounds:matchRounds,wager:defaultWager} : null),restoreBlackjack,!(import.meta.env.DEV && developmentTable));
  const [wager,setWager] = useState(() => fresh || competitive ? defaultWager :
    readSession(slot+'-wager',value => Number.isInteger(value) && value >= MIN_WAGER && value%MIN_WAGER === 0) ?? defaultWager);
  useLayoutEffect(() => {if (!(import.meta.env.DEV && developmentTable)) saveSession(slot+'-wager',wager);},[slot,wager,developmentTable]);
  const [cooldown,setCooldown] = useState(false);
  const [wagerFlight,setWagerFlight] = useState(null);
  const [paidResult,setPaidResult] = useState(restored?.result ?? null);
  const felt = useRef(null);
  const bettingSpot = useRef(null);
  const [wagerSpot,setWagerSpot] = useState([50,60]);
  const selectedSeats = useRef(seatCount);
  const selectedWager = useRef(defaultWager);
  const {phase,boxes,dealer} = game;
  const max = maxWager(game.bank);
  const bet = game.match?.wager ?? Math.min(wager,max);
  const isBet = phase === 'bet';
  const result = game.result;
  const outcome = result ? result.net > 0 ? 'win' : result.net < 0 ? 'loss' : 'even' : undefined;
  const paid = result && paidResult === result;
  const matchResult = blackjackMatchResult(game);
  const readyResult = paid && result !== restored?.result ? result : null;
  const resumeBetting = useCallback(() => {
    setWager(defaultWager);
    setGame(previous => previous === game ? clearRound(previous,buyIn) : previous);
  },[game,buyIn,defaultWager]);
  const showOutcome = useTableOutcome(readyResult,active,soundEnabled,OUTCOME_SOUNDS[result?.outcome],
    autoAdvance && !blocked && !matchResult && max >= MIN_WAGER ? resumeBetting : null);
  const rack = result && !paid ? result.rackBeforePayout : game.rack;
  const hero = boxes.filter(box => box.seat === 0);
  const guests = isBet ? Array.from({length:seatCount-1},(_,index) => ({seat:index+1,cards:[],wager:0})) : boxes.filter(box => box.seat > 0);
  const heroResult = result?.boxResults?.filter(box => box.seat === 0) ?? [];
  const legal = blackjackMoves(game);
  const split = hero.length > 1;
  const perRow = split ? 4 : 7;
  const longest = Math.max(0,...hero.map(box => box.cards.length));
  const rackPositions = split || longest > 5 ? SPLIT_RACK : PLAYER_RACK;
  const yourTurn = phase === 'player' && !cooldown;
  const concealDealer = phase !== 'dealer' && !result;
  const paidChips = result?.paidChips ?? (result?.payout ? result.chips : null);
  const lostChips = result?.lostChips ?? (result && !result.payout ? result.chips : null);
  const balance = result && !paid ? game.bank-result.payout : game.bank;
  const win = Boolean(readyResult && readyResult.net > 0);

  useLayoutEffect(() => {
    if (selectedSeats.current === seatCount) return;
    selectedSeats.current = seatCount;
    setGame(previous => reseatBlackjack(previous,seatCount));
    setCooldown(false);
    setWagerFlight(null);
  },[seatCount,setGame]);

  useLayoutEffect(() => {
    if (selectedWager.current === defaultWager) return;
    selectedWager.current = defaultWager;
    setWager(defaultWager);
  },[defaultWager]);

  useLayoutEffect(() => {
    if (active) onBalance({amount:balance,rack,countFrom:win ? game.bank-result.payout : null,
      delta:showOutcome ? result.net : 0,ready:Boolean(isBet || yourTurn || paid),round:isBet ? game.index+1 : game.index});
  },[active,balance,rack,win,showOutcome,result,onBalance,isBet,yourTurn,paid,game.index]);

  function sound(kind) {
    unlockAudio().then(() => { if (soundEnabled && active) tableSound(kind); });
  }

  // The engine advances one card at a time; do not unlock a player action
  // on the same frame that the final deal/split/hit card starts moving.
  useLayoutEffect(() => {
    if (game === restored || phase !== 'player' || game.lastCard == null) {
      setCooldown(false);
      return;
    }
    setCooldown(true);
    const timer = setTimeout(() => setCooldown(false),tableTime(CARD_ARRIVAL_MS));
    return () => clearTimeout(timer);
  },[game,phase,restored]);

  useEffect(() => {
    if (!wagerFlight) return;
    const timer = setTimeout(() => setWagerFlight(null),tableTime(FLIGHT_MS));
    return () => clearTimeout(timer);
  },[wagerFlight]);

  useEffect(() => {
    if (!result || paid) return;
    const timer = setTimeout(() => setPaidResult(result),tableTime(FLIGHT_MS));
    return () => clearTimeout(timer);
  },[result,paid]);

  useEffect(() => {
    if (!active || blocked || !PHASE_DELAY[phase]) return;
    const timer = setTimeout(() => {
      const next = advanceBlackjack(game,profile);
      if (soundEnabled) {
        if (next.result) tableSound(next.result.net < 0 ? 'sweep' : 'award');
        else if (phase === 'reveal') tableSound('blackjack-reveal');
        else if (phase === 'shuffle') tableSound('burn');
        else if (phase === 'burn') tableSound('shoe-release');
        else if (next.lastCard !== game.lastCard && next.lastCard !== null)
          tableSound(next.dealer.length > game.dealer.length ? 'blackjack-deal-dealer' : 'blackjack-deal-player');
      }
      setGame(previous => previous === game ? next : previous);
    },tableTime(PHASE_DELAY[phase]));
    return () => clearTimeout(timer);
  },[active,blocked,game,phase,soundEnabled,profile]);

  function move(action) {
    if (!yourTurn) return;
    const next = playerMove(game,action);
    if (next === game) return;
    sound(MOVE_SOUNDS[action]);
    if (action === 'double' || action === 'split') setWagerFlight(takeChips(game.rack,boxes[game.turn].wager).moved);
    setGame(previous => previous === game ? next : previous);
  }

  function selectWager(amount) {
    if (amount === bet) return;
    setWager(amount);
  }

  function playRound() {
    if (result) {
      if (!matchResult) resumeBetting();
      return;
    }
    const next = startRound(game,bet,seatCount);
    if (next === game) return;
    sound(next.phase === 'shuffle' ? 'shuffle' : 'blackjack-bet');
    setWagerFlight(takeChips(game.rack,bet).moved);
    setGame(previous => previous === game ? next : previous);
  }

  const displayHands = hero.length ? hero : [{seat:0,cards:[],wager:0}];
  const guestColumns = Math.min(4,guests.length);
  const extra = extraRows(longest,perRow)+extraRows(dealer.length,7)+extraRows(guests.length,4)+
    Math.max(0,...guests.map(box => extraRows(box.cards.length,4)));
  const motion = game !== restored;
  const showHost = (isBet ? seatCount : game.seatCount) < 5;
  const lastSeat = boxes.find(box => box.cards.some(card => card.id === game.lastCard))?.seat;
  const dealDirection = lastSeat === undefined ? 0 : seatDirection(lastSeat,game.seatCount);
  const dealerCue = motion && (phase === 'shuffle' ? {kind:'shuffle'} : phase === 'burn' ? {kind:'burn',direction:-1} :
    result ? {kind:paid ? 'rest' : 'push',direction:result.net < 0 ? 1 : 0} :
    phase === 'dealer' && game.lastCard === null ? {kind:'turn',id:game.index,direction:0} :
    game.lastCard != null ? {kind:'pitch',id:game.lastCard,direction:dealDirection} : null);
  useLayoutEffect(() => {
    if (!active) return;
    function alignChips() {
      const table = felt.current.getBoundingClientRect();
      const spot = bettingSpot.current.getBoundingClientRect();
      if (!table.width || !table.height) return;
      const x = 100*(spot.left + spot.width/2 - table.left)/table.width;
      const y = 100*(spot.top + spot.height/2 - table.top)/table.height;
      setWagerSpot(previous => Math.abs(previous[0]-x)+Math.abs(previous[1]-y) < .05 ? previous : [x,y]);
    }
    alignChips();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(alignChips);
    observer.observe(felt.current);
    return () => observer.disconnect();
  },[active,phase,extra,longest,dealer.length,guests.length,split]);
  const stacks = playerChipStacks(rack,rackPositions);
  if (!isBet && !result) stacks.push({name:'Wager chips',position:wagerSpot,pile:true,
    rack:game.wagerRack.map((count,index) => count-(wagerFlight?.[index] ?? 0))});
  const flights = [];
  if (wagerFlight) flights.push(...playerChipFlights(game.index+':bet:'+game.bank,wagerFlight,rackPositions,wagerSpot));
  if (result && !paid && paidChips) flights.push(...playerChipFlights(game.index+':payout',paidChips,rackPositions,wagerSpot,true));
  if (result && !paid && lostChips) flights.push({id:game.index+':house',rack:lostChips,from:wagerSpot,to:DEALER_RACK});
  return <main className="layout blackjack-layout" hidden={!active}>
    <section className="game" aria-label="Blackjack table">
      <div className="stage bj-stage" data-outcome={outcome} data-guests={guests.length}
        data-shuffling={phase === 'shuffle'} data-dealer-visible={showHost} style={{'--extra-card-rows':extra}}>
        {active && <TableScene variant="blackjack" stacks={stacks} flights={flights}/>}
        <DealerStation blackjack showHost={showHost} shuffling={phase === 'shuffle'} cue={dealerCue} hand={game.index} watching={isBet || yourTurn}/>
        <div className="felt-area bj-felt" ref={felt}>
        <div className="bj-lanes">
          <div className="bj-dealer-zone">
            <Hand name="Dealer" cards={dealer} kind="dealer" concealed={concealDealer} winner={outcome === 'loss'} badge={paid && outcome === 'loss'}
              peek={phase === 'peek'} lastCard={game.lastCard} motion={motion}/>
          </div>
          {guests.length > 0 ? <div className="bj-guests" style={{'--guests':guestColumns}}>
            {guests.map((box,index) => {
              const finish = result?.boxResults?.[index];
              const firstBox = !index || guests[index-1].seat !== box.seat;
              return <Hand key={box.seat+':'+index} name={NAMES[box.seat].split(' ')[0]} cards={box.cards} kind="guest" perRow={4}
                acting={boxes[game.turn] === box} wager={box.wager} result={finish} winner={finish?.net > 0} badge={paid && finish?.net > 0}
                stack={competitive && firstBox ? game.guestBanks[box.seat] : undefined}
                lastCard={game.lastCard} motion={motion}/>;
            })}
          </div> : null}
          <div className="bj-bet-slot"><div className="bj-wager-circle" ref={bettingSpot}>
            {!isBet && !result && <span className="bj-wager-amount"><span className="sr-only">Wager </span>{chips(blackjackWager(game))}</span>}
          </div></div>
          <div className={'bj-player-zone'+(split ? ' split-hands' : '')}>
            {displayHands.map((box,index) => <Hand name={split ? 'Hand '+(index+1) : 'You'} key={index} cards={box.cards}
              kind="player" perRow={perRow} acting={yourTurn && boxes[game.turn] === box}
              winner={split ? heroResult[index]?.net > 0 : outcome === 'win'}
              badge={paid && (split ? heroResult[index]?.net > 0 : outcome === 'win')} lastCard={game.lastCard} motion={motion}/>)}
          </div>
        </div>
        <TableChips stacks={stacks} flights={flights}/>
        <TableOutcome net={result?.net ?? 0} visible={showOutcome} evenLabel="Push"/>
        </div>
      </div>
    </section>
    <section className="action-area poker-controls" aria-label="Blackjack controls">
      <div className="action-panel bj-actions">
        {isBet && <div className="bj-wager-caption"><span>Round wager</span><strong>{chips(bet)}</strong><small>{competitive ? 'Fixed match wager' : 'Min '+chips(MIN_WAGER)+' · Max '+chips(max)}</small></div>}
        {isBet && !competitive && <div className="bj-wager">
          <button data-chip-adjust="down" aria-label="Decrease wager" disabled={bet <= MIN_WAGER} onClick={() => selectWager(bet-MIN_WAGER)}><Minus size={17}/></button>
          {[25,50,100,250].map(size => <button key={size} data-chip-adjust={size >= bet ? 'up' : 'down'} className="bj-wager-preset"
            aria-pressed={bet === size} disabled={size > max} onClick={() => selectWager(size)}>{chips(size)}</button>)}
          <button data-chip-adjust="up" aria-label="Increase wager" disabled={bet >= max} onClick={() => selectWager(bet+MIN_WAGER)}><Plus size={17}/></button>
        </div>}
        {matchResult && paid ? showOutcome ? <p className="match-finishing" role="status">Match complete</p> :
          <MatchSummary result={matchResult} onRematch={onRematch} onLobby={onLobby}/> :
          isBet || result ? <div className="action-buttons after-hand"><button className="raise-button" data-feedback="success" disabled={Boolean(result && !paid) || (isBet && bet < MIN_WAGER)} onClick={playRound}>
          {result ? max < MIN_WAGER ? 'Start a new table' : 'Next round' : 'Deal · '+chips(bet)}
        </button></div> : <div className={'action-buttons poker-moves'+(legal.split ? ' four-actions' : '')}>
          <button className="call-button" disabled={!yourTurn} onClick={() => move('hit')}>Hit</button>
          <button className="fold-button" disabled={!yourTurn} onClick={() => move('stand')}>Stand</button>
          <button className="choose-wager" disabled={!yourTurn || !legal.double} onClick={() => move('double')}>Double</button>
          {legal.split && <button className="choose-wager" disabled={!yourTurn} onClick={() => move('split')}>Split</button>}
        </div>}
      </div>
    </section>
    {showCoach && <TableDialog title="Blackjack coach" onClose={onCloseCoach}>
      <BlackjackCoach game={game} concealDealer={concealDealer} legal={legal}/>
    </TableDialog>}
    {showHistory && <TableDialog title="Round history" onClose={onCloseHistory}>
      {game.history.length ? <ol className="bj-history">
        {game.history.map(({index,label,net}) => <li key={index}>
          <div><small>Round {index}</small><strong>{label}</strong></div>
          <span className={net > 0 ? 'gain' : ''}>{net ? (net > 0 ? '+' : '−')+chips(Math.abs(net)) : 'Even'}</span>
        </li>)}
      </ol> : <p>Completed rounds appear here.</p>}
    </TableDialog>}
  </main>;
}
