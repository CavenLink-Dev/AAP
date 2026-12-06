import {useId,useState} from 'react';
import {APPEARANCES,BACKGROUNDS} from './gameSetup.js';
import {DEFAULT_CONTROLS,DEFAULT_VIEW} from './userSettings.js';
import {RangeSlider} from './RangeSlider.jsx';

function Toggle({label,value,onChange}) {
  return <button className="toggle-group" type="button" role="switch" aria-label={label}
    aria-checked={value} onClick={() => onChange(!value)}>
    <span>{label}</span><span className="switch-track" aria-hidden="true"/>
  </button>;
}
function Select({label,value,choices,onChange}) {
  return <label className="setup-select"><span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)}>
      {Object.entries(choices).map(([key,name]) => <option value={key} key={key}>{name}</option>)}
    </select>
  </label>;
}
function Volume({label,value,onChange}) {
  const id = useId();
  return <div className="volume-setting"><label htmlFor={id}>{label}</label><span aria-hidden="true">{value}%</span>
    <RangeSlider id={id} max={100} value={value} aria-valuetext={value+'%'} onChange={onChange}/>
  </div>;
}

export function TableSettings({preferences,controls,onSave,onCancel,onHistory,onSetup,poker}) {
  const [view,setView] = useState(preferences);
  const [audio,setAudio] = useState(controls);
  const updateView = (key,value) => setView(previous => ({...previous,[key]:value}));
  const updateAudio = (key,value) => setAudio(previous => ({...previous,[key]:value}));
  return <form onSubmit={event => {event.preventDefault();onSave(view,audio);}}>
    <p className="settings-note">Save to apply your changes. Cancel keeps your current settings.</p>
    <section className="settings-group" aria-label="Sound">
      <h3 className="settings-heading">Sound</h3>
      <Toggle label="Table sounds" value={audio.sound} onChange={value => updateAudio('sound',value)}/>
      <Toggle label="Lounge music" value={audio.music} onChange={value => updateAudio('music',value)}/>
      <Volume label="Volume" value={audio.volume} onChange={value => updateAudio('volume',value)}/>
      <details className="audio-channels"><summary>Individual sounds</summary>
        {Object.entries({cards:'Cards',chips:'Chips',buttons:'Buttons',notifications:'Results and balance',ambience:'Music'}).map(([key,label]) =>
          <Volume key={key} label={label} value={audio[key]} onChange={value => updateAudio(key,value)}/>)}
      </details>
    </section>
    <section className="settings-group" aria-label="Appearance">
      <h3 className="settings-heading">Appearance</h3>
      <Select label="Background" value={view.background} choices={BACKGROUNDS} onChange={value => updateView('background',value)}/>
      <Select label="Table lighting" value={view.appearance} choices={APPEARANCES} onChange={value => updateView('appearance',value)}/>
      <Select label="Graphics quality" value={view.graphics} choices={{auto:'Automatic',high:'High',low:'Low power'}} onChange={value => updateView('graphics',value)}/>
      <p className="settings-note">Low power uses a simpler table and fewer effects.</p>
    </section>
    <section className="settings-group" aria-label="Accessibility and pace">
      <h3 className="settings-heading">Accessibility and pace</h3>
      <Select label="Table motion" value={view.motion} choices={{device:'Follow device',full:'Full animation',gentle:'Gentle animation'}} onChange={value => updateView('motion',value)}/>
      <Select label="Animation speed" value={view.pace} choices={{relaxed:'Relaxed',normal:'Normal',quick:'Quick'}} onChange={value => updateView('pace',value)}/>
      <Toggle label="High contrast controls" value={view.highContrast} onChange={value => updateView('highContrast',value)}/>
      <Toggle label="Auto advance" value={view.autoAdvance} onChange={value => updateView('autoAdvance',value)}/>
      <p className="settings-note">Your device’s reduced-motion setting is respected. Speed changes apply to the next movement.</p>
    </section>
    <div className="settings-links">
      <button type="button" onClick={onHistory}>{poker ? 'Hand history' : 'Round history'}</button>
      <button type="button" onClick={onSetup}>Table preferences</button>
    </div>
    <p className="settings-note">Player count, starting chips and betting rules are chosen before starting a new table.</p>
    <button className="wager-cancel" type="button" onClick={() => {setView({...view,...DEFAULT_VIEW});setAudio({...DEFAULT_CONTROLS});}}>Restore defaults</button>
    <div className="settings-actions">
      <button className="fold-button" type="button" onClick={onCancel}>Cancel</button>
      <button className="raise-button" type="submit" data-feedback="success">Save settings</button>
    </div>
  </form>;
}
