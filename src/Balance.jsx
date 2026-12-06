import {TableExperience} from './TableExperience.jsx';
import React, {useContext, useLayoutEffect, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {chips} from './poker.js';
import {tableSound} from './audio.js';

export function Balance({amount, countFrom = null, delta = 0, onViewChips}) {
  const {motion} = useContext(TableExperience);
  const [shown,setShown] = useState(countFrom ?? amount);
  const [counting,setCounting] = useState(false);

  useLayoutEffect(() => {
    if (countFrom === null || amount <= countFrom || document.hidden || motion === 'gentle') {
      setShown(amount);
      setCounting(false);
      return;
    }
    setShown(countFrom);
    setCounting(true);
    const precision = Number.isInteger(countFrom) && Number.isInteger(amount) ? 1 : 2;
    const units = Math.round((amount-countFrom)*precision);
    const steps = Math.max(1,Math.min(units,64));
    const duration = Math.min(2450,850+steps*40);
    let step = 0;
    let lastBeat = -1;
    let timer;

    function finish(withSound) {
      clearTimeout(timer);
      setShown(amount);
      setCounting(false);
      if (withSound) tableSound('balance-complete');
    }

    function tick() {
      if (document.hidden) {
        finish(false);
        return;
      }
      step++;
      if (step === steps) {
        finish(true);
        return;
      }
      setShown(countFrom+Math.floor(units*step/steps)/precision);
      const position = step/steps;
      const beat = Math.floor(position*10);
      if (beat !== lastBeat) {
        lastBeat = beat;
        tableSound('balance-coin',position);
      }
      scheduleStep();
    }

    function scheduleStep() {
      // Equal increments are farther apart early in the count and closer together at the end.
      const current = Math.sqrt(step/steps);
      const next = Math.sqrt((step+1)/steps);
      timer = setTimeout(tick,duration*(next-current));
    }

    scheduleStep();
    return () => clearTimeout(timer);
  },[amount,countFrom,motion]);

  const total = chips(amount);
  const width = total.length > 12 ? 'long' : total.length > 8 ? 'wide' : 'standard';
  return <button type="button" className="masthead-balance" data-counting={counting} data-width={width}
    data-feedback="open" aria-haspopup="dialog" aria-label={'Balance '+total+'. View chips'} onClick={onViewChips}>
    <span className="balance-chip" aria-hidden="true"/>
    <span className="balance-readout" aria-hidden="true">
      <span className="balance-label">Balance <ChevronDown size={12}/></span>
      <strong className="balance-amount" data-total={total}><span>{chips(shown)}</span></strong>
    </span>
    {delta !== 0 && <b className="balance-delta" data-tone={delta > 0 ? 'gain' : 'loss'} aria-hidden="true">
      {delta > 0 ? '+' : '−'}{chips(Math.abs(delta))}
    </b>}
  </button>;
}
