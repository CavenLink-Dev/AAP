import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ChevronDown, ChevronUp, CircleHelp, GraduationCap, History, House, Settings, Volume2, VolumeX} from 'lucide-react';
import {act, BLINDS, botAction, chips, deal, handHistory, nextCashHand, nextMatchHand, options, pokerMatchResult} from './poker.js';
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
import {TABLE_SPEED, setTablePace, tableTime} from './tableTiming.js';
import {setTableChannels, setTableMusic, setTableSoundEnabled, setTableVolume, tableSound, unlockAudio} from './audio.js';
import {useTableView} from './useTableView.js';
import {useTablePace} from './useTablePace.js';
import {useSavedTable,validPoker} from './tableSession.js';
import {PROFILES, readPreferences, savePreferences, STAKES, tableSlot} from './gameSetup.js';
import {Lobby} from './Lobby.jsx';
import {MatchSummary} from './MatchSummary.jsx';
import {PokerCoach} from './Coach.jsx';
import {TableSettings} from './TableSettings.jsx';
import {readControls,saveControls} from './userSettings.js';
import {TableExperience} from './TableExperience.jsx';
import './styles.css';
import './tableEffects.css';
import './lobby.css';
import './design.css';

const FEEDBACK_SOUNDS = {open:'sheet-up',exit:'sheet-down',success:'button-success'};

function ActionPanel({game, buyIn, onAction, onNext, competitive, match, showOutcome, onRematch, onLobby}) {
  const turn = game.actor === 0;
  const legal = options(game, 0);
  const [wagerDialog, setWagerDialog] = useState(null);
  const canRaise = turn && legal.canRaise;
  const bust = !game.players[0].stack;
  const topUp = competitive ? 0 : Math.max(0,buyIn-game.players[0].stack);
  const allInCall = turn && legal.call > 0 && legal.call === game.players[0].stack;

  return <section className="action-area poker-controls" aria-label="Betting controls">
    <div className="action-panel">
      {match ? showOutcome ? <p className="match-finishing" role="status">Match complete</p> :
        <MatchSummary result={match} onRematch={onRematch} onLobby={onLobby}/> : game.result ?
        <div className={'action-buttons after-hand' + (topUp && !bust ? ' cash-actions' : '')}>
          <button className="raise-button" data-feedback="success" onClick={() => onNext(bust)}>{bust ? 'Rebuy ' + chips(buyIn) + ' & deal' : 'Deal next hand'}</button>
          {topUp > 0 && !bust && <button className="fold-button" data-feedback="success" onClick={() => onNext(true)}>Top up {chips(topUp)} & deal</button>}
        </div>
      : <>
        <p className="sr-only" role="status">{turn ? 'Your turn' : game.actor < 0 ? 'Dealer at work' : game.players[game.actor].name + ' to act'}</p>
        <div className="action-buttons poker-moves" role="group" aria-label="Poker actions">
          <button className="fold-button" type="button" data-feedback="exit" disabled={!turn} onClick={() => onAction('fold')}>Fold</button>
          <button className="call-button" type="button" disabled={!turn} onClick={() => onAction('call')}>
            {allInCall ? 'Call all-in' : legal.call ? 'Call' : 'Check'}
            {turn && legal.call > 0 && <small>{' ' + chips(legal.call)}</small>}
          </button>
          <button className="choose-wager" type="button" aria-haspopup="dialog" data-feedback="open" disabled={!canRaise}
            onClick={() => setWagerDialog(game)}>
            {game.price ? 'Choose raise' : 'Choose bet'}
            {canRaise && <small>{legal.min === legal.max ? chips(legal.max) : 'From ' + chips(legal.min)}</small>}
          </button>
        </div>
      </>}
    </div>
    {wagerDialog === game && canRaise && <WagerDialog game={game} legal={legal} selected={legal.min}
      onClose={() => setWagerDialog(null)} onConfirm={value => onAction('raise',value)}/>}
  </section>;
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
  const [controls,setControls] = useState(readControls);
  const {sound,music,volume} = controls;
  const {motion = 'device',highContrast = false} = preferences;
  const [reduceMotion,setReduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fullMotion = !reduceMotion && motion !== 'gentle';
  const {appearance,background,autoAdvance} = preferences;
  const [modal,setModal] = useState(null);
  const [notice,setNotice] = useState('');
  useEffect(() => {if (notice) {const timer = setTimeout(() => setNotice(''),2600);return () => clearTimeout(timer);}},[notice]);
  const {appRef,focused,toggleFullscreen} = useTableView();
  const soundEnabled = useRef(sound);
  const playPokerSound = useRef(kind => {
    if (poker && soundEnabled.current) tableSound(kind);
  });
  const [appliedPace,setAppliedPace] = useState(preferences.pace);
  const pace = useTablePace(game,playPokerSound,restored);
  const {view,animating} = pace;
  useEffect(() => {
    const ready = poker ? !animating : blackjackBalance.ready;
    if (ready && appliedPace !== preferences.pace) {
      setTablePace(preferences.pace);
      setAppliedPace(preferences.pace);
    }
  },[poker,animating,blackjackBalance.ready,preferences.pace,appliedPace]);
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
  useEffect(() => {
    saveControls(controls);
    setTableVolume(volume);
    setTableChannels(controls);
  }, [controls,volume]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduceMotion(query.matches);
    query.addEventListener('change',change);
    return () => query.removeEventListener('change',change);
  },[]);
  useEffect(() => {soundEnabled.current = sound;setTableSoundEnabled(sound);}, [sound]);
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
    setControls(previous => ({...previous,sound:next}));
    localStorage.setItem('after-hours-sound',next ? 'on' : 'off');
    if (next) initializeAudio().then(() => tableSound('tap'));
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
    if (fullMotion) {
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

  return <TableExperience value={{graphics:preferences.graphics,motion:fullMotion ? 'full' : 'gentle'}}><div ref={appRef} className={'app'+(focused ? ' table-focus' : '')} data-game={mode} data-appearance={appearance} data-background={background}
    data-deal-motion={fullMotion ? 'full' : 'gentle'} data-high-contrast={highContrast} data-graphics={preferences.graphics} onClickCapture={buttonFeedback}
    style={{'--table-speed':TABLE_SPEED * ({relaxed:.7,normal:1,quick:1.35}[appliedPace] ?? 1)}}>
    <span className="settings-notice" role="status">{notice}</span>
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
      {modal === 'settings' && <TableSettings preferences={preferences} controls={controls} poker={poker}
        onSave={(next,audio) => {setPreferences(next);setControls(audio);setNotice('Settings saved');setModal(null);}}
        onCancel={() => setModal(null)} onSetup={() => onLobby({game:mode,profile})}
        onHistory={() => setModal(poker ? 'review' : 'blackjack-review')}/>}
      {modal === 'help' && (poker ? <PokerRules buyIn={pokerBuyIn} stakes={view.rules?.stakes ?? BLINDS} competitive={competitive}/> : <BlackjackRules/>)}
      {modal === 'pokerCoach' && <PokerCoach game={view} faces={pace.heroFaces} boardCount={pace.faceCount}/>}
      {modal === 'review' && <HandReview hands={hands}/>}
      {modal === 'chips' && <ChipBreakdown rack={chipRack}/>}
    </TableDialog>}
  </div></TableExperience>;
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
      setTablePace(table.prefs.pace);
      unlockAudio();
      setLaunch(table);
    }}/>;
}

async function mount() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('devtools')) {
    const {default:DevPanel} = await import('./dev/DevPanel.jsx');
    createRoot(document.getElementById('root')).render(<DevPanel/>);
  } else createRoot(document.getElementById('root')).render(<App/>);
}
mount();
