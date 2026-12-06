import {useEffect,useRef,useState} from 'react';
import {SCENARIOS,BLACKJACK_SCENARIOS,pokerScenario,blackjackScenario} from './scenarios.js';
import {PokerTable} from '../PokerTable.jsx';
import {Blackjack} from '../Blackjack.jsx';
import {HandReview} from '../HandReview.jsx';
import {handHistory} from '../poker.js';
import {useTablePace} from '../useTablePace.js';
import {TableExperience} from '../TableExperience.jsx';
import {setTablePace,TABLE_SPEED} from '../tableTiming.js';
import {tableSound,unlockAudio,setTableSoundEnabled} from '../audio.js';
import './dev.css';

function PokerScene({name,sound}) {
  const [game] = useState(() => pokerScenario(name));
  const playSound = useRef(kind => {if (sound) tableSound(kind);});
  playSound.current = kind => {if (sound) tableSound(kind);};
  const pace = useTablePace(game,playSound,null);
  return <>
    <section className="dev-table"><PokerTable pace={pace} active showOutcome={!pace.animating && Boolean(game.result)}/></section>
    <p role="status">{pace.animating ? 'Animation running' : 'Animation complete'} · {game.players.length} seats</p>
    {game.result && <details><summary>Inspect hand and payouts</summary><HandReview hands={handHistory(game)}/></details>}
  </>;
}
export default function DevPanel() {
  const [selection,setSelection] = useState('deal');
  const [replay,setReplay] = useState(0);
  const [motion,setMotion] = useState('full');
  const [graphics,setGraphics] = useState('auto');
  const [sound,setSound] = useState(false);
  const [fps,setFps] = useState(0);
  const [errors,setErrors] = useState([]);
  const blackjack = selection.startsWith('bj-');
  const [bank,setBank] = useState(null);
  useEffect(() => {
    setTablePace('normal');
    let frame,frames = 0,started = performance.now();
    function measure(now) {
      frames++;
      if (now-started >= 1000) {
        if (!document.hidden) setFps(Math.round(frames*1000/(now-started)));
        frames = 0;
        started = now;
      }
      frame = requestAnimationFrame(measure);
    }
    frame = requestAnimationFrame(measure);
    const error = event => setErrors(previous => [...previous,String(event.message ?? event.reason)].slice(-10));
    window.addEventListener('error',error);
    window.addEventListener('unhandledrejection',error);
    return () => {cancelAnimationFrame(frame);window.removeEventListener('error',error);window.removeEventListener('unhandledrejection',error);};
  },[]);
  return <TableExperience value={{graphics,motion}}>
    <main className="app dev-panel" data-background="charcoal" data-deal-motion={motion} style={{'--table-speed':TABLE_SPEED}}>
      <header><h1>Table test panel</h1><a href="/">Return to game</a></header>
      <p>Development scenes use isolated play chips. Saved tables stay separate.</p>
      <div className="dev-controls">
        <label>Scene <select value={selection} onChange={event => {setSelection(event.target.value);setReplay(replay+1);}}>
          <optgroup label="Poker">{Object.entries(SCENARIOS).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</optgroup>
          <optgroup label="Blackjack">{Object.entries(BLACKJACK_SCENARIOS).map(([id,name]) => <option key={id} value={'bj-'+id}>{name}</option>)}</optgroup>
        </select></label>
        <button onClick={() => setReplay(replay+1)}>Replay scene</button>
        <label>Graphics <select value={graphics} onChange={event => setGraphics(event.target.value)}>
          <option value="auto">Automatic</option><option value="high">High</option><option value="low">Low power</option>
        </select></label>
        <label>Motion <select value={motion} onChange={event => setMotion(event.target.value)}>
          <option value="full">Full</option><option value="gentle">Gentle</option>
        </select></label>
        <button aria-pressed={sound} onClick={async () => {await unlockAudio();setTableSoundEnabled(!sound);setSound(!sound);}}>Sound {sound ? 'on' : 'off'}</button>
        <span>Observed frames {fps} FPS</span>
      </div>
      <div className="dev-scene" key={selection+':'+replay}>
        {blackjack ? <Blackjack developmentTable={blackjackScenario(selection.slice(3))} active fresh
          blocked={false} soundEnabled={sound} seatCount={1} autoAdvance={false} buyIn={2500} defaultWager={50}
          onBalance={setBank} profile="normal"/> : <PokerScene name={selection} sound={sound}/>}
      </div>
      {blackjack && bank && <p>Balance {bank.amount}</p>}
      <details><summary>Audio previews</summary><div className="dev-controls">
        {['tap','shuffle','card-pitch','chip','cash-in','poker-loss'].map(cue => <button key={cue} onClick={async () => {
          await unlockAudio();setTableSoundEnabled(true);setSound(true);tableSound(cue);
        }}>{cue}</button>)}
      </div></details>
      <details open={errors.length > 0}><summary>Errors ({errors.length})</summary>
        <ul>{errors.map((error,index) => <li key={index}>{error}</li>)}</ul>
      </details>
    </main>
  </TableExperience>;
}
