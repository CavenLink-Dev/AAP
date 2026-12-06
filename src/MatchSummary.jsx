import {Trophy} from 'lucide-react';
import {chips, NAMES} from './poker.js';

export function MatchSummary({result,onRematch,onLobby}) {
  const places = result.stacks.map((stack,seat) => ({stack,seat})).sort((a,b) => b.stack-a.stack);
  const ties = places.filter(entry => entry.stack === places[0].stack);
  const won = !result.eliminated && (result.target !== undefined ? places[0].stack > result.target :
    ties.length === 1 && ties[0].seat === 0);
  const tied = !result.eliminated && (result.target !== undefined ? places[0].stack === result.target :
    ties.length > 1 && ties.some(entry => entry.seat === 0));
  const leaders = ties.map(entry => NAMES[entry.seat]).join(' & ');
  const lead = result.target !== undefined ? 'Target '+chips(result.target) : result.eliminated ? leaders+' leading' :
    ties.length > 1 ? leaders+' tied' : leaders+(ties[0].seat === 0 ? ' win' : ' wins');
  return <section className="match-summary" aria-label="Match result">
    <div className="match-title"><Trophy aria-hidden="true"/><div>
      <h2>{won ? 'Match won!' : tied ? 'Match tied' : result.eliminated ? 'Eliminated' : 'Match complete'}</h2>
      <p>{result.reason} · {lead}</p>
    </div></div>
    <ol>{places.map(({stack,seat}) => <li key={seat}><span>{NAMES[seat]}</span><strong>{chips(stack)}</strong></li>)}</ol>
    <div className="match-actions">
      <button className="raise-button" type="button" data-feedback="success" onClick={onRematch}>Rematch</button>
      <button className="fold-button" type="button" onClick={onLobby}>Lobby</button>
    </div>
  </section>;
}
