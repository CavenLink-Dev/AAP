import {useDialog} from './useDialog.js';
import React, {useRef, useState} from 'react';
import {X} from 'lucide-react';
import {chips, clampWager} from './poker.js';
import {dismissDialog} from './TableDialog.jsx';
import {RangeSlider} from './RangeSlider.jsx';

export function WagerDialog({game, legal, selected, onClose, onConfirm}) {
  const dialog = useRef(null);
  const {min, max} = legal;
  const [subtract,setSubtract] = useState(false);
  const [entry, setEntry] = useState(String(selected));
  const valid = /^\d+$/.test(entry) && Number.isSafeInteger(Number(entry)) && Number(entry) >= min && Number(entry) <= max;
  const amount = valid ? Number(entry) : selected;
  const label = game.price ? 'Raise' : 'Bet';
  const added = amount - game.players[0].bet;
  const allIn = valid && amount === max;

  useDialog(dialog);

  const close = () => dismissDialog(dialog.current,onClose);
  const submit = event => {
    event.preventDefault();
    if (!valid) return;
    dismissDialog(dialog.current,() => { onClose(); onConfirm(amount); });
  };

  return <dialog className="wager-dialog table-sheet" ref={dialog} aria-labelledby="wager-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <form className="dialog-content" onSubmit={submit}>
      <header>
        <h2 id="wager-title">{label === 'Raise' ? 'Choose raise' : 'Choose bet'}</h2>
        <button className="icon-button" type="button" data-feedback="exit" aria-label="Cancel wager" onClick={close}><X size={20} aria-hidden="true"/></button>
      </header>
      <p className="settings-note">Play chips only. {game.price ? 'Raise to is your total contribution this betting round.' : 'Choose your total bet for this betting round.'}</p>
      <div className="wager-field">
        <label htmlFor="wager-amount">{game.price ? 'Raise to' : 'Bet amount'}</label>
        <div className="wager-input"><span aria-hidden="true">$</span>
          <input id="wager-amount" type="text" inputMode="numeric" autoFocus value={entry}
            onFocus={event => event.currentTarget.select()}
            onChange={event => setEntry(event.target.value)}
            aria-invalid={!valid} aria-describedby="wager-limits wager-error"/>
        </div>
      </div>
      {min < max && <RangeSlider min={min} max={max} value={amount} aria-label={label+' amount'}
        aria-valuetext={chips(amount)} onChange={value => setEntry(String(clampWager(value,legal)))}/>}
      <p className="wager-limits" id="wager-limits"><span>Min {chips(min)}</span><span>Max {chips(max)}</span></p>
      <p id="wager-error" className="wager-error" aria-live="polite">{valid ? '' : 'Enter a whole-chip amount within the displayed limits.'}</p>
      {min < max && <>
        <div className="wager-direction" role="group" aria-label="Wager adjustment direction">
          <button type="button" data-wager-direction="up" aria-pressed={!subtract} onClick={() => setSubtract(false)}>Add</button>
          <button type="button" data-wager-direction="down" aria-pressed={subtract} onClick={() => setSubtract(true)}>Subtract</button>
        </div>
        <div className="quick-raises" role="group" aria-label="Quick wager amounts">
          {[10,25,50,100].map(extra => <button className="quick-raise" key={extra} type="button"
            data-chip-adjust={subtract ? 'down' : 'up'} disabled={subtract ? amount <= min : amount >= max}
            aria-label={(subtract ? 'Subtract ' : 'Add ')+chips(extra)}
            onClick={() => setEntry(String(clampWager(amount+(subtract ? -extra : extra),legal)))}>
            {subtract ? '−' : '+'}{chips(extra)}
          </button>)}
        </div>
      </>}
      <div className="wager-summary" aria-live="polite">
        <span>Additional chips <strong>{valid ? chips(added) : '—'}</strong></span>
        <span>Stack after action <strong>{valid ? chips(game.players[0].stack-added) : '—'}</strong></span>
      </div>
      <button className="raise-button wager-submit" type="submit" disabled={!valid}>
        {valid ? (allIn ? 'Confirm all-in · ' : 'Confirm '+label.toLowerCase()+' · ')+chips(amount) : 'Enter a valid amount'}
      </button>
      <button className="wager-cancel" type="button" onClick={close}>Cancel</button>
    </form>
  </dialog>;
}
