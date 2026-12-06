import {useState} from 'react';
import {ChevronLeft, ChevronRight, RotateCcw} from 'lucide-react';
import {Card} from './Card.jsx';
import {chips, NAMES, STREETS} from './poker.js';

const BOARD_COUNT = [0,3,4,5];

function actionLabel(entry) {
  if (!entry) return 'Before the deal';
  const name = NAMES[entry.seat];
  const allIn = entry.allIn ? ' · All in' : '';
  switch (entry.type) {
    case 'buy-in': return name + ' added ' + chips(entry.amount);
    case 'blind': return name + ' posted ' + chips(entry.amount) + ' · ' + entry.label;
    case 'deal': return 'Hole cards dealt';
    case 'street': return STREETS[entry.street] + ' dealt';
    case 'bet': return name + ' bet ' + chips(entry.amount) + allIn;
    case 'raise': return name + ' raised to ' + chips(entry.to) + allIn;
    case 'call': return name + ' called ' + chips(entry.amount) + allIn;
    case 'check': return name + ' checked';
    case 'fold': return name + ' folded';
    default: return 'Table action';
  }
}

function HandSteps({hand}) {
  const last = hand.log.length+1;
  const [step,setStep] = useState(last);
  const result = step === last;
  const shownEvents = hand.log.slice(0,step);
  const action = shownEvents.at(-1);
  const board = result ? hand.board : hand.board.slice(0,BOARD_COUNT[action?.street ?? 0]);
  const dealt = result || !hand.fullLog || shownEvents.some(entry => entry.type === 'deal');
  const highlights = new Set(result ? hand.patterns.flatMap(pattern => pattern.ids) : []);
  const pot = result ? hand.pot : shownEvents.reduce((sum,event) =>
    event.type === 'buy-in' ? sum : sum+(event.amount ?? 0),0);
  return <>
    <div className="review-board" aria-label="Community cards">
      {Array.from({length:5},(_,i) => <Card key={i} card={board[i]} highlighted={highlights.has(board[i]?.id)}/>)}
    </div>
    <div className="review-meta"><span>{result ? 'Result' : STREETS[action?.street ?? 0]}</span>
      {(result || hand.fullLog) && <strong>Pot {chips(pot)}</strong>}
    </div>
    <div className="review-action" role="status">{result ? hand.headline : actionLabel(action)}</div>
    {result && hand.seats[0].net !== 0 && <div className="review-meta">
      <span>{hand.seats[0].net > 0 ? 'You won' : 'You lost'}</span>
      <strong>{hand.seats[0].net > 0 ? '+' : '−'}{chips(Math.abs(hand.seats[0].net))}</strong>
    </div>}
    {!hand.fullLog && <p className="review-incomplete">Earlier actions are unavailable for this hand.</p>}
    <div className="review-seats">
      {hand.seats.map(seat => {
        const winner = result && hand.patterns.find(pattern => pattern.seat === seat.seat);
        const show = seat.seat === 0 ? dealt : result;
        const folded = result ? seat.folded : shownEvents.some(event => event.seat === seat.seat && event.type === 'fold');
        return <div className="review-seat" key={seat.seat} data-winner={Boolean(winner)}>
          <div><strong>{seat.name}</strong>
            {winner ? <small>{winner.reason} · {chips(seat.award)} won</small> : folded && <small>Folded</small>}
            {result && seat.returned > 0 && <small>{chips(seat.returned)} returned</small>}
          </div>
          <div className="review-hole" aria-label={seat.name + ' cards'}>
            {show && seat.cards.length ? seat.cards.map(card => <Card key={card.id} card={card} highlighted={highlights.has(card.id)}/>) :
              dealt && !folded && !result && <><Card back/><Card back/></>}
          </div>
        </div>;
      })}
    </div>
    {result && hand.fullLog && <details className="review-log"><summary>All actions and payouts</summary>
      <ol>{hand.log.map((entry,index) => <li key={index}>{actionLabel(entry)}</li>)}</ol>
      <ul>{hand.seats.filter(seat => seat.award || seat.returned).map(seat => <li key={seat.seat}>
        {seat.name} received {chips((seat.award ?? 0)+(seat.returned ?? 0))}
        {hand.patterns.find(pattern => pattern.seat === seat.seat)?.reason && ' · '+hand.patterns.find(pattern => pattern.seat === seat.seat).reason}
      </li>)}</ul>
    </details>}
    {hand.log.length > 0 && <div className="review-steps">
      <button type="button" className="fold-button" onClick={() => setStep(0)} disabled={!step}><RotateCcw size={13}/> Replay</button>
      <button type="button" className="fold-button" onClick={() => setStep(step-1)} disabled={!step}><ChevronLeft size={15}/> Back</button>
      <button type="button" className="call-button" onClick={() => setStep(step+1)} disabled={result}>Next <ChevronRight size={15}/></button>
      <output aria-label="Replay position">{step} / {last}</output>
    </div>}
  </>;
}

export function HandReview({hands}) {
  const [selection,setSelection] = useState(hands[0]?.number);
  const hand = hands.find(entry => entry.number === selection) ?? hands[0];
  if (!hand) return <p>Completed hands appear here.</p>;
  return <>
    <label className="review-select">Hand
      <select value={hand.number} onChange={event => setSelection(Number(event.target.value))}>
        {hands.map(entry => <option key={entry.number} value={entry.number}>Hand #{entry.number}</option>)}
      </select>
    </label>
    <HandSteps key={hand.number} hand={hand}/>
  </>;
}
