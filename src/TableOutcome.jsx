import React, {useEffect, useRef, useState} from 'react';
import {chips} from './poker.js';
import {tableSound} from './audio.js';
import {tableTime} from './tableTiming.js';

const APPEAR = tableTime(320);
const DISPLAY = 3150;
const DISAPPEAR = tableTime(340);
const DURATION = APPEAR + DISPLAY + DISAPPEAR;

export function useTableOutcome(result, active, soundEnabled, cue, resume) {
  const [finished, setFinished] = useState(null);
  const [foreground, setForeground] = useState(() => !document.hidden);
  const heard = useRef(null);
  const visible = Boolean(result && active && foreground && finished !== result);

  useEffect(() => {
    const changed = () => setForeground(!document.hidden);
    document.addEventListener('visibilitychange',changed);
    return () => document.removeEventListener('visibilitychange',changed);
  },[]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setFinished(result),DURATION);
    return () => clearTimeout(timer);
  },[result,visible]);

  useEffect(() => {
    if (!visible || heard.current === result) return;
    heard.current = result;
    if (soundEnabled && cue) tableSound(cue);
  },[result,visible,soundEnabled,cue]);

  useEffect(() => {
    if (!active || !foreground || !result || finished !== result || !resume) return;
    const timer = setTimeout(() => { if (!document.hidden) resume(); },tableTime(180));
    return () => clearTimeout(timer);
  },[active,foreground,result,finished,resume]);

  return visible;
}

export function TableOutcome({net, visible, evenLabel = 'Even hand'}) {
  const tone = net > 0 ? 'win' : net < 0 ? 'loss' : 'even';
  const label = net > 0 ? 'You Won!' : net < 0 ? 'You Lost!' : evenLabel;
  const readableAmount = net > 0 ? 'plus ' : net < 0 ? 'minus ' : '';
  const amount = chips(Math.abs(net));
  const badge = tone === 'win' ? 'won' : 'lost';
  return <>
    <span className="sr-only" role="status" aria-atomic="true">{visible ? label+' '+readableAmount+amount : ''}</span>
    {visible && <div className="table-outcome" data-tone={tone} aria-hidden="true"
      style={{'--appear':APPEAR+'ms','--display':DISPLAY+'ms','--disappear':DISAPPEAR+'ms'}}>
      {net > 0 && <span className="win-lights"/>}
      <div className="outcome-text">
        {net ? <div className="outcome-medallion">
          <img className="outcome-art" src={'/result-'+badge+'.webp'} width={760}
            height={net > 0 ? 420 : 434} alt={label} decoding="async" draggable="false"/>
        </div> : <span className="outcome-title">{label}</span>}
        <strong className="outcome-value">{net > 0 ? '+' : net < 0 ? '−' : ''}{amount}</strong>
      </div>
    </div>}
  </>;
}

export function WinnerBadge() {
  return <span className="winner-badge">Winner!</span>;
}
