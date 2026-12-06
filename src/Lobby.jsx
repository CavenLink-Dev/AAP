import {readControls} from './userSettings.js';
import {useEffect, useId, useRef, useState} from 'react';
import {Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Coins, GraduationCap, SlidersHorizontal, Trophy} from 'lucide-react';
import {BrandLogo} from './BrandLogo.jsx';
import {chips} from './poker.js';
import {APPEARANCES, BACKGROUNDS, DIFFICULTY, lengths, PROFILES, readPreferences, savedTable, seatOptions, STACKS, STAKES, WAGERS} from './gameSetup.js';
import {setTableChannels,setTableVolume,setTableSoundEnabled, tableSound, unlockAudio} from './audio.js';
import {TableDialog} from './TableDialog.jsx';
import {BlackjackRules, PokerRules} from './GameRules.jsx';
import {RangeSlider} from './RangeSlider.jsx';

const GAMES = {poker:'Poker',blackjack:'Blackjack',slots:'Slots',roulette:'Roulette',baccarat:'Baccarat',craps:'Craps'};
const SLOT_THEMES = {fireworks:'Lucky Fireworks',desert:'Desert Caravan',underwater:'Deep Sea Treasure'};
const ICONS = {learning:GraduationCap,normal:Coins,competitive:Trophy};

function menuSound(kind) {
  const controls = readControls();
  if (!controls.sound) return;
  setTableVolume(controls.volume);
  setTableChannels(controls);
  setTableSoundEnabled(true);
  unlockAudio().then(() => tableSound(kind));
}

function GamePicture({game,preview = false,onClick}) {
  return <button className="game-tile" type="button" disabled={preview} onClick={onClick}>
    <img src={'/lobby/'+game+'.webp'} alt="" draggable="false"/>
    <span className="tile-label"><strong>{GAMES[game] ?? SLOT_THEMES[game]}</strong>
      {(preview || game === 'slots') && <small>{preview ? 'Coming soon' : 'Theme preview'}</small>}
    </span>
    {!preview && <ChevronRight size={20} aria-hidden="true"/>}
  </button>;
}

function Preference({label,detail,value,choices,onChange}) {
  const id = useId();
  return <div className="lobby-choice">
    <label htmlFor={id}>{label}</label>
    <small id={id+'-description'}>{detail}</small>
    {choices ? <select id={id} aria-describedby={id+'-description'} value={value} onChange={event => onChange(event.target.value)}>
      {choices.map(([key,name]) => <option key={key} value={key}>{name}</option>)}
    </select> : <label className="preference-switch">
      <input className="sr-only" id={id} type="checkbox" role="switch" aria-describedby={id+'-description'}
        checked={value} onChange={event => onChange(event.target.checked)}/>
      <span className="switch-track" aria-hidden="true"/>
    </label>}
  </div>;
}

function OpponentCount({game,value,onChange}) {
  const id = useId();
  const counts = seatOptions(game);
  return <fieldset className="lobby-choice lobby-player-choice" aria-describedby={id+'-description'}>
    <legend>Opponents</legend>
    <div className="player-count" style={{'--options':counts.length}}>
      {counts.map(count => <label key={count}>
        <input className="sr-only" type="radio" name={id} value={count} checked={value === count}
          aria-label={count === 1 ? 'Solo' : (count-1)+(count === 2 ? ' opponent' : ' opponents')}
          onChange={() => onChange(count)}/>
        <span><Check size={13} aria-hidden="true"/>{count === 1 ? 'Solo' : count-1}</span>
      </label>)}
    </div>
    <small id={id+'-description'}>{value === 1 ? 'Just you and the dealer.' : value+' players at the table, including you.'}</small>
  </fieldset>;
}

function StartingChips({value,onChange}) {
  const id = useId();
  return <div className="lobby-choice starting-chips">
    <label htmlFor={id}>Starting chips</label>
    <strong aria-hidden="true">{chips(value)}</strong>
    <RangeSlider id={id} max={STACKS.length-1} value={STACKS.indexOf(value)}
      aria-valuetext={chips(value)+' per player'} aria-describedby={id+'-description'}
      onChange={index => onChange(STACKS[index])}/>
    <small id={id+'-description'}>Play chips per player at a new table.</small>
  </div>;
}

export function Lobby({entry,onStart,offlineReady}) {
  const [game,setGame] = useState(entry?.game ?? null);
  const [profile,setProfile] = useState(entry?.profile ?? null);
  const [draft,setDraft] = useState(() => entry?.profile ? readPreferences(entry.game,entry.profile) : null);
  const [dialog,setDialog] = useState(null);
  const preferenceSnapshot = useRef(null);
  const slots = game === 'slots';
  const title = profile ? 'Table preferences' : slots ? 'Slot previews' : game ? 'Choose a mode' : 'Choose a game';
  const heading = useRef(null);
  const previousTitle = useRef(title);
  const competitive = profile === 'competitive';
  const poker = game === 'poker';
  const saved = profile && savedTable(game,profile);
  const stored = profile && readPreferences(game,profile);
  const stakeFields = poker ? ['stakes'] : competitive ? ['wager'] : [];
  const tableFields = ['seats','buyIn',...stakeFields,...(competitive ? ['rounds'] : [])];
  const resume = saved && tableFields.every(key => draft[key] === stored[key]);
  const gameHelp = 'How To Play '+GAMES[game]+'?';
  const context = profile ? GAMES[game]+' · '+PROFILES[profile].label : GAMES[game];

  useEffect(() => {
    if (previousTitle.current !== title) heading.current.focus();
    previousTitle.current = title;
  },[title]);

  function chooseGame(next) {
    setGame(next);
  }

  function chooseProfile(next) {
    setProfile(next);
    setDraft(readPreferences(game,next));
  }

  function setChoice(key,value) {
    setDraft(previous => ({...previous,[key]:value}));
  }

  function back() {
    if (profile) setProfile(null);
    else setGame(null);
  }

  function start(fresh) {
    onStart({game,profile,prefs:draft,fresh});
  }

  return <main className="lobby" data-high-contrast={draft?.highContrast || false} onClickCapture={event => {
    const control = event.target.closest('button:not(:disabled)');
    if (control) menuSound(control.dataset.menuSound ?? (control.getAttribute('aria-haspopup') === 'dialog' ? 'sheet-up' : 'tap'));
  }} onChangeCapture={() => menuSound('tap')}>
    <div className="lobby-inner">
      <header className="lobby-header" data-landing={!game}>
        {game && <button className="lobby-back" type="button" onClick={back} aria-label="Back" data-menu-sound="sheet-down"><ChevronLeft size={23}/></button>}
        <BrandLogo/>
      </header>
      <section className={'lobby-screen'+(profile ? ' lobby-setup' : '')} key={title} aria-labelledby="lobby-title">
        <div className={'lobby-heading'+(!game ? ' lobby-hero' : '')}>
          {game && !slots && <p className="lobby-context">{context}</p>}
          <h1 id="lobby-title" ref={heading} tabIndex={-1}>{title}</h1>
          {slots && <p className="lobby-context">Three themes for future slot games.</p>}
        </div>
        {!game && <>
          <div className="playable-games">
            {['poker','blackjack','slots'].map(name => <GamePicture key={name} game={name} onClick={() => chooseGame(name)}/>)}
          </div>
          <details className="future-games" onToggle={event => { if (event.currentTarget.open) menuSound('dice-preview'); }}>
            <summary>Coming soon <ChevronDown size={18} aria-hidden="true"/></summary>
            <div className="preview-games">
              {['roulette','baccarat','craps'].map(name => <GamePicture key={name} game={name} preview/>)}
            </div>
          </details>
        </>}
        {slots && <div className="slot-themes">
          {Object.keys(SLOT_THEMES).map(theme => <GamePicture key={theme} game={theme} preview/>)}
        </div>}
        {game && !slots && !profile && <>
          <div className="lobby-modes">
            {Object.entries(PROFILES).map(([key,{label,description}]) => {
              const Icon = ICONS[key];
              return <button type="button" key={key} onClick={() => chooseProfile(key)}>
                <Icon size={24} aria-hidden="true"/>
                <span><strong>{label}</strong><small>{description}</small></span>
                <ChevronRight size={18} aria-hidden="true"/>
              </button>;
            })}
          </div>
          <button className="lobby-help" type="button" aria-haspopup="dialog" onClick={() => setDialog('rules')}>
            <CircleHelp size={19} aria-hidden="true"/> {gameHelp}
          </button>
        </>}
        {profile && <>
          <div className="lobby-preferences">
            <OpponentCount game={game} value={draft.seats} onChange={value => setChoice('seats',value)}/>
            <StartingChips value={draft.buyIn} onChange={value => setChoice('buyIn',value)}/>
            {competitive && <Preference label="Match length" detail={poker ? 'Limit the hands or play until one player remains.' : 'Rounds before the final chip count.'}
              value={draft.rounds} choices={lengths(game).map(value => [value,value ? value+(poker ? ' hands' : ' rounds') : 'Until cleared'])}
              onChange={value => setChoice('rounds',Number(value))}/>}
          </div>
          <button className="lobby-help advanced-trigger" type="button" aria-haspopup="dialog" onClick={() => {preferenceSnapshot.current = draft;setDialog('advanced');}}>
            <SlidersHorizontal size={18} aria-hidden="true"/> More settings <ChevronRight size={18} aria-hidden="true"/>
          </button>
          <div className="lobby-actions">
            <button className="lobby-start" type="button" data-menu-sound="button-success" onClick={() => saved && !resume ? setDialog('confirm') : start(!resume)}>
              {resume ? 'Resume table' : 'Start table'}
            </button>
            {resume && <button className="lobby-new" type="button" onClick={() => setDialog('confirm')}>Start a new table</button>}
          </div>
        </>}
      </section>
      {!game && <p className="lobby-note">{offlineReady ? 'Ready offline · Play chips' : 'Single player · Play chips'}</p>}
    </div>
    {dialog === 'rules' && <TableDialog title={gameHelp} onClose={() => setDialog(null)}>
      {poker ? <PokerRules/> : <BlackjackRules/>}
    </TableDialog>}
    {dialog === 'advanced' && <TableDialog title={GAMES[game]+' settings'} className="advanced-sheet" onClose={() => {setDraft(preferenceSnapshot.current);setDialog(null);}}>
      <div className="lobby-preferences advanced-fields">
        <p className="settings-note">Changes apply when you start or resume the table. Changing table rules may require a new table.</p>
        <h3 className="settings-heading">Gameplay</h3>
        {poker ? <Preference label="Blinds" detail="The two forced bets that open each hand." value={draft.stakes}
          choices={Object.entries(STAKES).map(([key,value]) => [key,value.map(chips).join(' / ')])}
          onChange={value => setChoice('stakes',value)}/> :
          <Preference label={competitive ? 'Match wager' : 'Default wager'}
            detail={competitive ? 'The same starting bet for every seat and round.' : 'The bet selected when the next round opens.'}
            value={draft.wager} choices={WAGERS.map(value => [value,chips(value)])} onChange={value => setChoice('wager',Number(value))}/>}
        {profile === 'normal' && poker && <Preference label="Opponent difficulty" detail="Changes how the AI bets and responds to raises."
          value={draft.difficulty} choices={Object.entries(DIFFICULTY)} onChange={value => setChoice('difficulty',value)}/>}
        {profile === 'learning' && <Preference label="Table coach"
          detail={poker ? 'See your hand rank and Poker tips as you play.' : 'See your hand total and Blackjack tips as you play.'}
          value={draft.tips} onChange={value => setChoice('tips',value)}/>}
        <h3 className="settings-heading">Appearance</h3>
        <Preference label="Background" detail="Choose a quiet colour or a casino room." value={draft.background}
          choices={Object.entries(BACKGROUNDS)} onChange={value => setChoice('background',value)}/>
        <Preference label="Table lighting" detail="Changes the lighting on the table." value={draft.appearance}
          choices={Object.entries(APPEARANCES)} onChange={value => setChoice('appearance',value)}/>
        <h3 className="settings-heading">Accessibility &amp; pace</h3>
        <Preference label="Table motion" detail="Gentle motion reduces movement; your device’s reduced-motion preference is always respected." value={draft.motion}
          choices={[[ 'device','Follow device'],['gentle','Gentle'],['full','Full']]} onChange={value => setChoice('motion',value)}/>
        <Preference label="High contrast controls" detail="Make controls, borders and text easier to distinguish." value={draft.highContrast}
          onChange={value => setChoice('highContrast',value)}/>
        <Preference label={poker ? 'Auto-deal next hand' : 'Auto-open betting'}
          detail={poker ? 'Deals the next hand after the result.' : 'Returns to betting after the result.'}
          value={draft.autoAdvance} onChange={value => setChoice('autoAdvance',value)}/>
        <div className="settings-actions">
          <button className="fold-button" type="button" onClick={() => {setDraft(preferenceSnapshot.current);setDialog(null);}}>Cancel</button>
          <button className="lobby-start" type="button" onClick={() => setDialog(null)}>Save preferences</button>
        </div>
      </div>
    </TableDialog>}
    {dialog === 'confirm' && <TableDialog title="Start a new table?" onClose={() => setDialog(null)}>
      <p>This starts a fresh balance and history for {GAMES[game]} in {PROFILES[profile].label} mode.</p>
      <button className="lobby-start" type="button" data-menu-sound="table-ready" onClick={() => start(true)}>Start new table</button>
    </TableDialog>}
  </main>;
}
