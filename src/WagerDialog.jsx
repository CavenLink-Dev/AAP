import React, {useEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';
import {chips, clampWager, pot} from './poker.js';
import {dismissDialog} from './TableDialog.jsx';
import {RangeSlider} from './RangeSlider.jsx';

export function WagerDialog({game, legal, selected, onClose, onConfirm}) {
  const dialog = useRef(null);
  const {min, max, call} = legal;
  const [entry, setEntry] = useState(String(selected));
  const clamp = value => clampWager(value,legal);
  const amount = clamp(Number(entry));
  const label = game.price ? 'Raise' : 'Bet';
  const potAfterCall = pot(game) + call;
  const presets = [['Min', min], ['½ pot', clamp(game.price + potAfterCall / 2)],
    ['Pot', clamp(game.price + potAfterCall)], ['All in', max]];

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function close() {
    dismissDialog(dialog.current,onClose);
  }

  return <dialog className="wager-dialog table-sheet" ref={dialog} aria-labelledby="wager-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-content">
      <header>
        <h2 id="wager-title">{label}</h2>
        <button className="icon-button" type="button" data-feedback="exit" aria-label={'Cancel ' + label.toLowerCase()} onClick={close}><X size={20}/></button>
      </header>
      {min < max && <>
        <div className="wager-field">
          <label htmlFor="wager-amount">{game.price ? 'Raise to' : 'Bet amount'}</label>
          <div className="wager-input"><span aria-hidden="true">$</span>
            <input id="wager-amount" type="text" inputMode="numeric" enterKeyHint="done" value={entry}
              onFocus={event => event.currentTarget.select()}
              onChange={event => setEntry(event.target.value.replace(/\D/g, '').slice(0, 16))}
              onBlur={() => setEntry(String(amount))}
              onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
              aria-describedby="wager-limits"/>
          </div>
        </div>
        <RangeSlider min={min} max={max} value={amount} aria-label={label+' amount slider'}
          aria-valuetext={chips(amount)} onChange={value => setEntry(String(value))}/>
        <p className="wager-limits" id="wager-limits"><span>Min {chips(min)}</span><span>Max {chips(max)}</span></p>
        <div className="wager-nudge" role="group" aria-label="Adjust wager by fifty">
          <button type="button" data-chip-adjust="down" disabled={amount === min} aria-label="Subtract $50 from the wager"
            onClick={() => setEntry(String(clamp(amount-50)))}>−$50</button>
          <button type="button" data-chip-adjust="up" disabled={amount === max} aria-label="Add $50 to the wager"
            onClick={() => setEntry(String(clamp(amount+50)))}>+$50</button>
        </div>
        <div className="wager-presets" role="group" aria-label="Quick amounts">
          {presets.map(([name, value]) => <button key={name} type="button"
            aria-pressed={amount === value && (name === 'Min' || name === 'All in' || (value > min && value < max))}
            onClick={() => setEntry(String(value))}>{name}</button>)}
        </div>
      </>}
      <button className="raise-button wager-submit" type="button" data-feedback="success" onClick={() => {
        dismissDialog(dialog.current,() => { onClose(); onConfirm(amount); });
      }}>
        Use {chips(amount)}
      </button>
    </div>
  </dialog>;
}
