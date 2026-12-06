import React, {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ChevronDown, ChevronUp, CircleHelp, GraduationCap, History, House, Settings, SlidersHorizontal, Volume2, VolumeX, X} from 'lucide-react';
import {act, BLINDS, botAction, chips, clampWager, deal, handHistory, nextCashHand, nextMatchHand, options, pokerMatchResult} from './poker.js';
import {Blackjack} from './Blackjack.jsx';
import {BlackjackRules, PokerRules} from './GameRules.jsx';
import {PokerTable} from './PokerTable.jsx';
import {TableDialog} from './TableDialog.jsx';
import {Balance} from './Balance.jsx';
import {ChipBreakdown} from './Chips.jsx';
import {makeRack} from './chipRack.js';
import {BrandLogo} from './BrandLogo.jsx';
import {HandReview} from './HandReview.jsx';
import {WagerDialog} from './WagerDialog.jsx';
import {useTableOutcome} from './TableOutcome.jsx';
import {TABLE_SPEED, tableTime} from './tableTiming.js';
import {setTableMusic, setTableSoundEnabled, setTableVolume, tableSound, unlockAudio} from './audio.js';
import {useTableView} from './useTableView.js';
import {useTablePace} from './useTablePace.js';
import {useSavedTable,validPoker} from './tableSession.js';
import {APPEARANCES, BACKGROUNDS, PROFILES, readPreferences, savePreferences, STAKES, tableSlot} from './gameSetup.js';
import {Lobby} from './Lobby.jsx';
import {MatchSummary} from './MatchSummary.jsx';
import {PokerCoach} from './Coach.jsx';
import {RangeSlider} from './RangeSlider.jsx';
import './styles.css';
import './tableEffects.css';
import './lobby.css';

const RAISE_STEPS = [10,25,50,100];
const blindLabel = stakes => stakes.map(chips).join(' / ');
const FEEDBACK_SOUNDS = {open:'sheet-up',exit:'sheet-down',success:'button-success'};

function ActionPanel({game, buyIn, onAction, onNext, competitive, match, showOutcome, onRematch, onLobby}) {
  const turn = game.actor === 0;
  const legal = options(game, 0);
  const [wagerDialog, setWagerDialog] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [draft, setDraft] = useState(null);
  const [subtract,setSubtract] = useState(false);
  const wagerButton = useRef(null);
  const canRaise = turn && legal.canRaise;
  const canAdjust = canRaise && legal.min < legal.max;
  const sizing = canRaise && expanded === game;
  const selected = draft?.game === game ? draft.value : legal.min;
  const wagerAction = canRaise && selected === legal.max ? 'All in' : game.price ? 'Raise' : 'Bet';
  const bust = !game.players[0].stack;
  const topUp = competitive ? 0 : Math.max(0,buyIn-game.players[0].stack);
  const allInCall = turn && legal.call > 0 && legal.call === game.players[0].stack;
  function adjustChips(extra) {
    setDraft(previous => ({game,value:clampWager((previous?.game === game ? previous.value : legal.min)+extra,legal)}));
  }

  return <section className="action-area poker-controls" aria-label="Betting controls">
    <div className="action-panel">
      {match ? showOutcome ? <p className="match-finishing" role="status">Match complete</p> :
        <MatchSummary result={match} onRematch={onRematch} onLobby={onLobby}/> : game.result ?
        <div className={'action-buttons after-hand' + (topUp && !bust ? ' cash-actions' : '')}>
          <button className="raise-button" data-feedback="success" onClick={() => onNext(bust)}>{bust ? 'Rebuy ' + chips(buyIn) + ' & deal' : 'Deal next hand'}</button>
          {topUp > 0 && !bust && <button className="fold-button" data-feedback="success" onClick={() => onNext(true)}>Top up {chips(topUp)} & deal</button>}
        </div>
      : <>
        <div className="action-buttons poker-moves" role="group" aria-label="Poker actions">
          <button className="fold-button" type="button" data-feedback="exit" disabled={!turn} onClick={() => onAction('fold')}>Fold</button>
          <button className="call-button" type="button" disabled={!turn} onClick={() => onAction('call')}>
            {allInCall ? 'Call all-in' : legal.call ? 'Call' : 'Check'}
            {turn && legal.call > 0 && <small>{' ' + chips(legal.call)}</small>}
          </button>
          <button ref={wagerButton} className="choose-wager" type="button" aria-expanded={canAdjust ? sizing : undefined}
            disabled={!canRaise}
            onClick={() => {
              if (sizing || !canAdjust) onAction('raise',selected);
              else {
                setSubtract(false);
                setExpanded(game);
              }
            }}>
            {sizing ? (game.price ? 'Confirm raise' : 'Place bet') : wagerAction}
            {legal.canRaise && <small>{' '+chips(selected)}</small>}
          </button>
        </div>
        {sizing && <div className="raise-panel" aria-label="Size your wager">
          <div className="raise-toolbar">
            <div className="wager-direction" role="group" aria-label="Wager adjustment direction">
              <button type="button" data-wager-direction="up" aria-pressed={!subtract} onClick={() => setSubtract(false)}>Add</button>
              <button type="button" data-wager-direction="down" aria-pressed={subtract} onClick={() => setSubtract(true)}>Subtract</button>
            </div>
            <button className="quick-raise" type="button" aria-label="Wager slider" aria-haspopup="dialog" data-feedback="open"
              onClick={() => setWagerDialog(game)}><SlidersHorizontal size={15} aria-hidden="true"/> Slider</button>
            <button className="quick-raise" type="button" data-feedback="exit" aria-label="Close wager controls" onClick={() => {
              setExpanded(null);
              setDraft(null);
              wagerButton.current?.focus();
            }}><X size={17} aria-hidden="true"/></button>
          </div>
          <div className="quick-raises" role="group" aria-label="Quick wager adjustments">
            {RAISE_STEPS.map(extra => <button className="quick-raise" type="button" key={extra} data-chip-adjust={subtract ? 'down' : 'up'}
              disabled={selected === (subtract ? legal.min : legal.max)} aria-label={(subtract ? 'Subtract ' : 'Add ')+chips(extra)}
              onClick={() => adjustChips(subtract ? -extra : extra)}>{subtract ? '−' : '+'}{chips(extra)}</button>)}
          </div>
          <span className="sr-only" role="status">Wager {chips(selected)}</span>
        </div>}
      </>}
    </div>
    {wagerDialog === game && canAdjust && <WagerDialog game={game} legal={legal} selected={selected} onClose={() => setWagerDialog(null)}
      onConfirm={value => setDraft({game,value})}/>}
  </section>;
}

function TableSettings({sound,onToggleSound,music,onToggleMusic,volume,onVolume,autoAdvance,onAutoAdvance,
  appearance,onAppearance,background,onBackground,onHistory,poker,onSetup,stakes,motion,onMotion}) {
  const volumeId = useId();
  return <>
    <section className="settings-group" aria-label="Audio">
      <button className="toggle-group" type="button" role="switch" aria-checked={sound} aria-label="Table sounds" onClick={onToggleSound}>
        <span>Table sounds</span><span className="switch-track" aria-hidden="true"/>
      </button>
      <button className="toggle-group" type="button" role="switch" aria-checked={music} aria-label="Lounge music" onClick={onToggleMusic}>
        <span>Lounge music</span><span className="switch-track" aria-hidden="true"/>
      </button>
      <div className="volume-setting">
        <label htmlFor={volumeId}>Volume</label><span aria-hidden="true">{volume}%</span>
        <RangeSlider id={volumeId} max={100} value={volume} aria-valuetext={volume+'%'} onChange={onVolume}/>
      </div>
    </section>
    <section className="settings-group" aria-label="Table">
      <label className="setup-select"><span>Background</span>
        <select value={background} onChange={event => onBackground(event.target.value)}>
          <optgroup label="Quiet colours">
            {Object.entries(BACKGROUNDS).slice(0,3).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </optgroup>
          <optgroup label="Casino rooms">
            {Object.entries(BACKGROUNDS).slice(3).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </optgroup>
        </select>
      </label>
      <label className="setup-select"><span>Table lighting</span>
        <select value={appearance} onChange={event => onAppearance(event.target.value)}>
          {Object.entries(APPEARANCES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="setup-select"><span>Table motion</span>
        <select value={motion} onChange={event => onMotion(event.target.value)}>
          <option value="device">Follow device</option>
          <option value="full">Full animation</option>
          <option value="gentle">Gentle animation</option>
        </select>
      </label>
      <button className="toggle-group" type="button" role="switch" aria-checked={autoAdvance} aria-label="Auto advance" onClick={onAutoAdvance}>
        <span>Auto advance</span><span className="switch-track" aria-hidden="true"/>
      </button>
      <button className="toggle-group" type="button" aria-haspopup="dialog" data-feedback="open" onClick={onHistory}>
        <span>{poker ? 'Hand history' : 'Round history'}</span><History size={18} aria-hidden="true"/>
      </button>
      <button className="toggle-group" type="button" onClick={onSetup}>
        <span>Table preferences</span><SlidersHorizontal size={18} aria-hidden="true"/>
      </button>
    </section>
    <p className="settings-stakes">{poker ? blindLabel(stakes)+' blinds' : 'Blackjack pays 3:2'} · Play chips</p>
  </>;
}

function TableNavigation({focused,onFullscreen,onLobby,onSettings,onHelp,coach,matchProgress,sound,onToggleSound}) {
  const HelpIcon = coach ? GraduationCap : CircleHelp;
  const SoundIcon = sound ? Volume2 : VolumeX;
  return <div className="table-navigation" data-expanded={!focused}>
    <div className="dock-drawer" id="table-drawer" inert={focused} aria-hidden={focused || undefined}>
      <div className="dock-drawer-content">
        {matchProgress && <div className="table-footer">{matchProgress}</div>}
        <nav className="bottom-dock" aria-label="Table controls">
          <button type="button" onClick={onLobby} data-feedback="exit"><House aria-hidden="true"/><span>Lobby</span></button>
          <button type="button" onClick={onSettings} aria-haspopup="dialog" data-feedback="open"><Settings aria-hidden="true"/><span>Settings</span></button>
          <button type="button" onClick={onToggleSound} aria-pressed={sound} aria-label="Table sound"><SoundIcon aria-hidden="true"/><span>{sound ? 'Sound on' : 'Sound off'}</span></button>
          <button type="button" onClick={onHelp} aria-haspopup="dialog" data-feedback="open" aria-label={coach ? 'Coach' : 'How to play'}><HelpIcon aria-hidden="true"/><span>{coach ? 'Coach' : 'How to play'}</span></button>
        </nav>
      </div>
    </div>
    <button className="dock-handle" type="button" aria-expanded={!focused} aria-controls="table-drawer"
      aria-label={focused ? 'Show table controls' : 'Hide table controls'} data-feedback={focused ? 'open' : 'exit'} onClick={onFullscreen}>
      {focused ? <ChevronUp size={20} aria-hidden="true"/> : <ChevronDown size={20} aria-hidden="true"/>}
    </button>
  </div>;
}

function TableApp({launch,onLobby}) {
  const {game:mode,profile} = launch;
  const competitive = profile === 'competitive';
  const poker = mode === 'poker';
  const [preferences,setPreferences] = useState(launch.prefs);
  const [inactivePreferences] = useState(() => readPreferences(poker ? 'blackjack' : 'poker',profile));
  const pokerPreferences = poker ? preferences : inactivePreferences;
  const blackjackPreferences = poker ? inactivePreferences : preferences;
  const {seats:pokerSeats,buyIn:pokerBuyIn,stakes,difficulty,rounds:pokerRounds} = pokerPreferences;
  const {seats:blackjackSeats,buyIn:blackjackBuyIn,wager:defaultWager,rounds:blackjackRounds} = blackjackPreferences;
  const [game,setGame,restored] = useSavedTable(tableSlot('poker',profile),value =>
    !(launch.fresh && launch.game === 'poker') && validPoker(value),
  () => deal(undefined,[],pokerSeats,{buyIn:pokerBuyIn,stakes:STAKES[stakes]}),undefined,poker);
  const [blackjackBalance,setBlackjackBalance] = useState(() => ({amount:blackjackBuyIn,rack:makeRack(blackjackBuyIn)}));
  const [blackjackReset,setBlackjackReset] = useState(0);
  const [sound,setSound] = useState(() => localStorage.getItem('after-hours-sound') !== 'off');
  const [music,setMusic] = useState(() => localStorage.getItem('after-hours-music') === 'on');
  const [motion,setMotion] = useState(() => localStorage.getItem('after-hours-deal-motion') ?? 'device');
  const [reduceMotion,setReduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fullMotion = motion === 'full' || (motion === 'device' && !reduceMotion);
  const {appearance,background,autoAdvance} = preferences;
  const [volume,setVolume] = useState(() => {
    const stored = localStorage.getItem('after-hours-table-volume');
    return stored !== null && Number.isFinite(Number(stored)) ? Math.max(0,Math.min(100,Number(stored))) : 60;
  });
  const [modal,setModal] = useState(null);
  const {appRef,focused,toggleFullscreen} = useTableView();
  const soundEnabled = useRef(sound);
  const playPokerSound = useRef(kind => {
    if (poker && soundEnabled.current) tableSound(kind);
  });
  const pace = useTablePace(game,playPokerSound,restored);
  const {view,animating} = pace;
  const coach = profile === 'learning' && preferences.tips;
  const rules = useMemo(() => ({buyIn:pokerBuyIn,stakes:STAKES[stakes]}),[pokerBuyIn,stakes]);
  const net = view.result ? view.result.payouts[0] - view.players[0].total : 0;
  const liveResult = game !== restored && view.result;
  const match = competitive && pokerMatchResult(view,pokerRounds);
  const advanceHand = useCallback((previous,topUp = false) => competitive ? nextMatchHand(previous,pokerRounds) :
    nextCashHand(previous,topUp,pokerSeats,rules),[competitive,pokerRounds,pokerSeats,rules]);
  const dealAutomatically = useCallback(() => setGame(previous => previous === game ? advanceHand(previous) : previous),[game,advanceHand]);
  const showOutcome = useTableOutcome(liveResult,poker,sound,net > 0 ? 'cash-in' : net < 0 ? 'poker-loss' : null,
    autoAdvance && !modal && !match && view.players[0].stack > 0 ? dealAutomatically : null);

  useEffect(() => savePreferences(mode,profile,preferences),[mode,profile,preferences]);
  useEffect(() => {
    for (const badge of ['won','lost']) {
      const image = new Image();
      image.src = '/result-'+badge+'.webp';
    }
  },[]);
  useEffect(() => setTableVolume(volume), [volume]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduceMotion(query.matches);
    query.addEventListener('change',change);
    return () => query.removeEventListener('change',change);
  },[]);
  useEffect(() => setTableSoundEnabled(sound), [sound]);
  useEffect(() => {
    const update = () => setTableMusic(music && sound && !document.hidden);
    update();
    document.addEventListener('visibilitychange',update);
    return () => {
      document.removeEventListener('visibilitychange',update);
      setTableMusic(false);
    };
  },[music,sound]);
  useEffect(() => {
    if (!poker || animating || modal || game.actor <= 0) return;
    const ai = competitive ? 'expert' : profile === 'learning' ? 'learning' : difficulty;
    const timer = setTimeout(() => setGame(previous => previous === game ? act(previous,...botAction(previous,ai)) : previous),
      tableTime(1180 + Math.random()*820));
    return () => clearTimeout(timer);
  }, [game,animating,poker,modal,difficulty,competitive,profile]);

  function initializeAudio() {
    return unlockAudio();
  }

  function toggleSound() {
    const next = !sound;
    soundEnabled.current = next;
    setTableSoundEnabled(next);
    setSound(next);
    localStorage.setItem('after-hours-sound',next ? 'on' : 'off');
    if (next) initializeAudio().then(() => tableSound('tap'));
  }

  function updatePreference(key,value) {
    setPreferences(previous => ({...previous,[key]:value}));
  }

  function toggleMusic() {
    if (!music && !sound) toggleSound();
    setMusic(!music);
    localStorage.setItem('after-hours-music',music ? 'off' : 'on');
  }

  function onAction(action,target) {
    if (animating || game.actor !== 0) return;
    initializeAudio();
    setGame(previous => previous === game ? act(previous,action,target) : previous);
  }

  function nextHand(topUp) {
    initializeAudio();
    setGame(previous => advanceHand(previous,topUp));
  }

  function reset() {
    if (poker) setGame(deal(undefined,[],pokerSeats,rules));
    else setBlackjackReset(value => value+1);
    setModal(null);
  }

  function buttonFeedback(event) {
    const button = event.target.closest('button:not(:disabled)');
    if (!button) return;
    const feedback = button.dataset.feedback;
    navigator.vibrate?.(feedback === 'success' ? [10,35,14] : feedback === 'exit' ? 7 : 10);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button.animate?.([
        {transform:'scale(.97)'},
        {transform:feedback === 'success' ? 'scale(1.025)' : 'scale(1)',offset:.66},
        {transform:'scale(1)'},
      ],{duration:180,easing:'ease-out'});
    }
    if (!soundEnabled.current) return;
    const adjustment = button.dataset.chipAdjust ?? button.dataset.wagerDirection;
    const cue = FEEDBACK_SOUNDS[feedback] ?? (adjustment === 'down' ? 'chip-remove' : adjustment !== undefined ? 'chip-select' : 'tap');
    initializeAudio().then(() => { if (soundEnabled.current) tableSound(cue); });
  }

  const hands = game.result && !view.result ? handHistory(game).slice(1) : handHistory(game);
  const modalTitle = {settings:'Settings',help:poker ? 'How To Play Poker?' : 'How To Play Blackjack?',
    review:'Hand history',pokerCoach:'Poker coach',chips:'Your chips'};
  const chipRack = poker ? view.players[0].rack : blackjackBalance.rack;
  const matchProgress = competitive ? poker ? 'Hand '+view.number+(pokerRounds ? ' / '+pokerRounds : ' · Last standing') :
    'Round '+(blackjackBalance.round || 1)+' / '+blackjackRounds : undefined;
  const tableCaption = [
    !poker && 'Blackjack',
    profile !== 'normal' && PROFILES[profile].label,
  ].filter(Boolean).join(' · ');

  return <div ref={appRef} className={'app'+(focused ? ' table-focus' : '')} data-game={mode} data-appearance={appearance} data-background={background}
    data-deal-motion={fullMotion ? 'full' : 'gentle'} onClickCapture={buttonFeedback}
    style={{'--table-speed':TABLE_SPEED}}>
    <header className="masthead">
      <h1 className="brand" aria-label={['AfterHours Poker',tableCaption].filter(Boolean).join(' · ')}>
        <BrandLogo decorative/>
        {tableCaption && <small>{tableCaption}</small>}
      </h1>
      <Balance key={mode} onViewChips={() => setModal('chips')} {...(poker ? {amount:view.players[0].stack,
        countFrom:liveResult && net > 0 ? view.players[0].stack-view.result.payouts[0] : null,
        delta:showOutcome ? net : 0} : blackjackBalance)}/>
    </header>
    {poker && <main className="layout poker-layout">
      <section className="game" aria-label="Poker table">
        <PokerTable pace={pace} active={poker} showOutcome={showOutcome}/>
      </section>
      <ActionPanel game={view} buyIn={pokerBuyIn} onAction={onAction} onNext={nextHand} competitive={competitive}
        match={match} showOutcome={showOutcome} onRematch={reset} onLobby={() => onLobby()}/>
    </main>}
    {!poker && <Blackjack key={blackjackReset} fresh={blackjackReset > 0 || launch.fresh} active blocked={Boolean(modal)}
      profile={profile} matchRounds={blackjackRounds} onRematch={reset} onLobby={() => onLobby()}
      soundEnabled={sound} seatCount={blackjackSeats} autoAdvance={autoAdvance}
      buyIn={blackjackBuyIn} defaultWager={defaultWager} onBalance={setBlackjackBalance}
      showCoach={modal === 'blackjackCoach'} onCloseCoach={() => setModal(null)}
      showHistory={modal === 'blackjack-review'} onCloseHistory={() => setModal('settings')}/>}
    <TableNavigation focused={focused} onFullscreen={toggleFullscreen}
      onLobby={() => onLobby()} sound={sound} onToggleSound={toggleSound}
      coach={coach} matchProgress={matchProgress} onSettings={() => setModal('settings')}
      onHelp={() => setModal(coach ? poker ? 'pokerCoach' : 'blackjackCoach' : 'help')}/>
    {modalTitle[modal] && <TableDialog key={modal} title={modalTitle[modal]}
      className={modal === 'review' ? 'review-dialog' : modal === 'settings' ? 'table-sheet settings-sheet' : modal === 'chips' ? 'table-sheet' : undefined}
      onClose={() => setModal(modal === 'review' ? 'settings' : null)}>
      {modal === 'settings' && <TableSettings sound={sound} onToggleSound={toggleSound} music={music} onToggleMusic={toggleMusic} volume={volume}
        onVolume={value => { setVolume(value); localStorage.setItem('after-hours-table-volume',String(value)); }}
        autoAdvance={autoAdvance} poker={poker} stakes={view.rules?.stakes ?? BLINDS} onSetup={() => onLobby({game:mode,profile})}
        appearance={appearance} onAppearance={value => updatePreference('appearance',value)}
        background={background} onBackground={value => updatePreference('background',value)}
        motion={motion} onMotion={value => { setMotion(value); localStorage.setItem('after-hours-deal-motion',value); }}
        onHistory={() => setModal(poker ? 'review' : 'blackjack-review')}
        onAutoAdvance={() => updatePreference('autoAdvance',!autoAdvance)}/>}
      {modal === 'help' && (poker ? <PokerRules buyIn={pokerBuyIn} stakes={view.rules?.stakes ?? BLINDS} competitive={competitive}/> : <BlackjackRules/>)}
      {modal === 'pokerCoach' && <PokerCoach game={view} faces={pace.heroFaces} boardCount={pace.faceCount}/>}
      {modal === 'review' && <HandReview hands={hands}/>}
      {modal === 'chips' && <ChipBreakdown rack={chipRack}/>}
    </TableDialog>}
  </div>;
}

function App() {
  const [launch,setLaunch] = useState(null);
  const [entry,setEntry] = useState(null);
  const [offlineReady,setOfflineReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !navigator.serviceWorker) return;
    navigator.serviceWorker.register('/after-hours-sw.js').then(() => navigator.serviceWorker.ready)
      .then(() => setOfflineReady(true)).catch(() => {});
  },[]);
  return launch ? <TableApp launch={launch} onLobby={next => { setEntry(next ?? null); setLaunch(null); }}/> :
    <Lobby entry={entry} offlineReady={offlineReady} onStart={table => {
      savePreferences(table.game,table.profile,table.prefs);
      unlockAudio();
      setLaunch(table);
    }}/>;
}

createRoot(document.getElementById('root')).render(<App/>);
