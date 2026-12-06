import {tableTime} from './tableTiming.js';

let context;
let tableBus;
let tableMuted = false;
let tableLevel = .60;
let musicRequested = false;
let musicBuffer;
let musicTrack;
const channelLevels = {cards:1,chips:1,buttons:1,notifications:1,ambience:1};
const channels = {};
function channelFor(kind) {
  if (/cash-in|balance|loss|bust|natural|push/.test(kind)) return 'notifications';
  if (/chip|blinds|pot-land|award|sweep|blackjack-bet|blackjack-double|dealer-button/.test(kind)) return 'chips';
  if (/tap|button-success|sheet|table-ready|dice-preview/.test(kind)) return 'buttons';
  return 'cards';
}
export function setTableChannels(settings) {
  for (const name of Object.keys(channelLevels)) {
    const level = settings[name];
    if (Number.isFinite(level)) channelLevels[name] = Math.max(0,Math.min(100,level))/100;
    if (context && channels[name]) channels[name].gain.setTargetAtTime(channelLevels[name],context.currentTime,.025);
  }
}


export async function unlockAudio() {
  const AudioEngine = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioEngine) return;
  try {
    if (!context) {
      context = new AudioEngine();
      tableBus = context.createGain();
      tableBus.gain.value = tableMuted ? 0 : tableLevel;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -18;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      limiter.attack.value = .006;
      limiter.release.value = .16;
      for (const [name,level] of Object.entries(channelLevels)) {
        const gain = context.createGain();
        gain.gain.value = level;
        gain.connect(tableBus);
        channels[name] = gain;
      }
      tableBus.connect(limiter);
      limiter.connect(context.destination);
      Object.values(SAMPLE_GROUPS).flat().forEach(loadSample);
    }
    if (context.state === 'suspended' || context.state === 'interrupted') await context.resume();
  } catch {
    // A browser can block audio until a table action.
  }
}

const clipProfiles = new WeakMap();

function balancedGain(buffer, targetPeak, targetRms) {
  if (!clipProfiles.has(buffer)) {
    let peak = 0, energy = 0, activeSamples = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const wave = buffer.getChannelData(channel);
      for (let i = 0; i < wave.length; i++) {
        const level = Math.abs(wave[i]);
        if (level > peak) peak = level;
        if (level >= .01) {
          energy += level * level;
          activeSamples++;
        }
      }
    }
    clipProfiles.set(buffer,{peak,rms:Math.sqrt(energy/Math.max(1,activeSamples))});
  }
  const {peak,rms} = clipProfiles.get(buffer);
  return Math.min(2,targetPeak/Math.max(.001,peak),targetRms/Math.max(.001,rms));
}
function updateVolume() {
  if (!context) return;
  tableBus?.gain.setTargetAtTime(tableMuted ? 0 : tableLevel,context.currentTime,.025);
}

export function setTableSoundEnabled(enabled) {
  tableMuted = !enabled;
  updateVolume();
}

export function setTableVolume(level) {
  tableLevel = level/100;
  updateVolume();
}

export async function setTableMusic(enabled) {
  musicRequested = enabled;
  if (!enabled) {
    if (musicTrack) {
      const now = context.currentTime;
      const {source,gain} = musicTrack;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.038);
      source.stop(now+.17);
      musicTrack = null;
    }
    return;
  }
  await unlockAudio();
  if (!musicRequested || musicTrack || context?.state !== 'running') return;
  musicBuffer ??= fetch('/audio/after-hours-lounge.mp3').then(response => {
    if (!response.ok) throw new Error('Music unavailable');
    return response.arrayBuffer();
  }).then(bytes => context.decodeAudioData(bytes)).catch(() => {
    musicBuffer = null;
    return null;
  });
  const buffer = await musicBuffer;
  if (!buffer || !musicRequested || musicTrack || context.state !== 'running') return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.setValueAtTime(0,context.currentTime);
  gain.gain.linearRampToValueAtTime(.20,context.currentTime+.55);
  source.connect(gain).connect(channels.ambience);
  source.onended = () => { source.disconnect(); gain.disconnect(); };
  source.start();
  musicTrack = {source,gain};
}

const TABLE_CUES = {
  shuffle: {ticks:[0,.043,.083,.115,.153,.196,.244,.46,.493,.523,.551,.585,.64,.86], duration:.052, volume:.081, frequency:3200, slide:true},
  tap: {ticks:[0], duration:.046, volume:.083, frequency:1050, resonance:2},
  'button-success': {ticks:[0,.047], duration:.04, volume:.071, frequency:1810, resonance:2.5},
  'sheet-up': {ticks:[0],duration:.055,volume:.069,frequency:1380,resonance:2.6},
  'sheet-down': {ticks:[0],duration:.055,volume:.062,frequency:830,resonance:2.3},
  'table-ready': {ticks:[0,.067],duration:.062,volume:.073,frequency:1620,resonance:2.8},
  'chip-select': {ticks:[0], duration:.04, volume:.10, frequency:3300, resonance:3},
  'chip-remove': {ticks:[0,.041],duration:.053,volume:.076,frequency:2170,resonance:2.6},
  'dice-preview': {ticks:[0,.037,.076,.12],duration:.045,volume:.059,frequency:2250,resonance:2},
  check: {ticks:[0,.11], duration:.09, volume:.115, frequency:660, resonance:1.9},
  fold: {ticks:[0], duration:.14, volume:.085, frequency:1700, slide:true},
  cut: {ticks:[0,.085], duration:.12, volume:.089, frequency:1550, slide:true},
  square: {ticks:[0,.048], duration:.075, volume:.07, frequency:1550, slide:true},
  'dealer-grip': {ticks:[0],duration:.065,volume:.054,frequency:2460,slide:true},
  'dealer-button': {ticks:[0],duration:.052,volume:.07,frequency:3370,resonance:2.9},
  'blinds-in': {ticks:[0,.09],duration:.074,volume:.13,frequency:3150,resonance:3.3},
  'cut-land': {ticks:[0],duration:.065,volume:.074,frequency:1610,pan:.08},
  'card-pitch': {ticks:[0,.039],duration:.104,volume:.102,frequency:3410,slide:true},
  'flop-turn': {ticks:[0,.027,.068],duration:.092,volume:.081,frequency:2550,slide:true},
  'board-land': {ticks:[0],duration:.061,volume:.067,frequency:1270},
  'muck-land': {ticks:[0,.021],duration:.08,volume:.073,frequency:1380,pan:.2,slide:true},
  'pot-land': {ticks:[0,.044,.087],duration:.074,volume:.10,frequency:2910,resonance:2.6},
  'shoe-release': {ticks:[0],duration:.088,volume:.059,frequency:2880,pan:.24,slide:true},
  spread: {ticks:[0,.04,.08], duration:.10, volume:.064, frequency:2320, slide:true},
  burn: {ticks:[0,.054], duration:.11, volume:.077, frequency:2220, slide:true, pan:-.25},
  peek: {ticks:[0], duration:.095, volume:.059, frequency:2400, slide:true},
  deal: {ticks:[0,.044], duration:.13, volume:.112, frequency:2950, slide:true},
  reveal: {ticks:[0], duration:.12, volume:.084, frequency:2270, slide:true},
  chip: {ticks:[0,.035,.072], duration:.083, volume:.17, frequency:3200, resonance:3.6},
  award: {ticks:[0,.029,.071,.119,.172], duration:.09, volume:.146, frequency:2700, resonance:3.1},
  sweep: {ticks:[0,.053,.102], duration:.075, volume:.09, frequency:2000, resonance:2.8},
  'cash-in': {ticks:[0,.055,.105],duration:.076,volume:.16,frequency:1850,resonance:3.1,
    fallbackNotes:[[523.25,0,.23],[659.25,.12,.24],[783.99,.25,.26],[1046.5,.43,.59]]},
  'balance-coin': {ticks:[0],duration:.045,volume:.055,frequency:4300,resonance:4},
  'balance-complete': {ticks:[0,.037,.089],duration:.069,volume:.12,frequency:3450,resonance:3.4},
  'poker-loss': {soft:true, notes:[[246.94,0,.26],[174.61,.18,.36]]},
  'blackjack-bet': {ticks:[0,.025,.063,.10], duration:.083, volume:.16, frequency:3440, resonance:4},
  'blackjack-deal-player': {ticks:[0,.057], duration:.103, volume:.117, frequency:3050, slide:true, pan:.24},
  'blackjack-deal-dealer': {ticks:[0,.039], duration:.127, volume:.105, frequency:2370, slide:true, pan:-.29},
  'blackjack-hit': {ticks:[0,.032], duration:.095, volume:.14, frequency:3850, slide:true, pan:.18},
  'blackjack-stand': {ticks:[0,.126], duration:.069, volume:.13, frequency:710, resonance:2.6},
  'blackjack-double': {ticks:[0,.053,.112,.176], duration:.093, volume:.18, frequency:3030, resonance:3.2},
  'blackjack-reveal': {ticks:[0,.09], duration:.12, volume:.15, frequency:2270, slide:true, pan:-.14},
  'blackjack-loss': {soft:true, notes:[[293.66,0,.21],[196,.16,.32]]},
  'blackjack-bust': {soft:true, notes:[[261.63,0,.19],[196,.14,.24],[174.61,.26,.27]]},
  'blackjack-dealer-natural': {soft:true, notes:[[293.66,0,.21],[233.08,.13,.25],[174.61,.25,.32]]},
  'blackjack-push': {soft:true, notes:[[349.23,0,.15],[349.23,.15,.22]]},
};

// Recorded card and casino-chip Foley from Kenney Casino Audio (CC0).
const FOLEY = {
  tap:['controls',.81],
  'sheet-up':['sheet-up',.42],
  'sheet-down':['sheet-down',.40],
  'table-ready':['table-ready',.50],
  shuffle:['shuffle',.77],
  deal:['slide',.58],
  reveal:['place',.52],
  fold:['shove',.48],
  cut:['shove',.52],
  square:['place',.37],
  'dealer-grip':['grip',.27],
  'dealer-button':['button',.34],
  'blinds-in':['blinds',.58],
  'cut-land':['flat',.31],
  'card-pitch':['pitch',.54],
  'flop-turn':['fan',.45],
  'board-land':['place',.23],
  'muck-land':['muck',.31],
  'pot-land':['settle',.33],
  'shoe-release':['pitch',.25],
  spread:['shove',.38],
  burn:['slide',.40],
  peek:['place',.22],
  'chip-select':['single',.29],
  'chip-remove':['lift',.27],
  'dice-preview':['dice',.33],
  chip:['stack',.76],
  award:['collect',.66],
  'cash-in':['fanfare',1.22],
  'balance-coin':['single',.28],
  'balance-complete':['collect',.76],
  sweep:['collect',.40],
  'blackjack-bet':['stack',.68],
  'blackjack-double':['stack',.66],
  'blackjack-deal-player':['slide',.58],
  'blackjack-deal-dealer':['slide',.51],
  'blackjack-hit':['place',.57],
  'blackjack-reveal':['place',.49],
};
const SAMPLE_GROUPS = {
  controls:['control-tap-1','control-tap-2','control-tap-3'],
  fanfare:['casino-fanfare'],
  'sheet-up':['sheet-up'],
  'sheet-down':['sheet-down'],
  'table-ready':['table-ready'],
  shuffle:['card-shuffle'],
  slide:['card-slide-1','card-slide-2','card-slide-3','card-slide-5','card-slide-7'],
  place:['card-place-1','card-place-2','card-place-4'],
  shove:['card-shove-2','card-shove-3'],
  single:['chip-lay-1','chip-lay-3'],
  stack:['chips-stack-3','chips-stack-4','chips-stack-5','chips-stack-6','chips-collide-2','chips-collide-4'],
  lift:['chips-handle-1','chips-handle-3'],
  dice:['dice-shake-1','dice-shake-2','dice-shake-3'],
  collect:['chips-handle-2','chips-handle-5'],
  grip:['cards-pack-take-out-1'],
  button:['chip-lay-2'],
  blinds:['chips-stack-1','chips-stack-2'],
  flat:['card-place-3'],
  pitch:['card-slide-4','card-slide-6','card-slide-8'],
  fan:['card-fan-1','card-fan-2'],
  muck:['card-shove-1','card-shove-4'],
  settle:['chips-handle-4','chips-handle-6'],
};
const CARD_SLIDES = ['deal','card-pitch','burn','blackjack-deal-player','blackjack-deal-dealer'];
const samples = new Map();
const samplePositions = new Map();

function loadSample(name) {
  if (!samples.has(name)) {
    samples.set(name,fetch('/foley/' + name + '.mp3').then(response => {
      if (!response.ok) throw new Error('Sample unavailable');
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).catch(() => null));
  }
  return samples.get(name);
}

function playSample(group, volume, pan = 0, delay = 0, channel = 'cards') {
  const names = SAMPLE_GROUPS[group];
  const previous = samplePositions.get(group);
  const avoidRepeat = previous !== undefined && names.length > 1;
  const roll = Math.floor(Math.random()*(names.length-Number(avoidRepeat)));
  const index = avoidRepeat && roll >= previous ? roll+1 : roll;
  samplePositions.set(group,index);
  return loadSample(names[index]).then(buffer => {
    if (!buffer || tableMuted || context.state !== 'running') return false;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const stereo = pan && context.createStereoPanner ? context.createStereoPanner() : null;
    source.buffer = buffer;
    const fanfare = group === 'fanfare';
    source.playbackRate.value = group === 'shuffle' || fanfare ? 1 : .95 + Math.random()*.10;
    gain.gain.value = balancedGain(buffer,fanfare ? .65 : .33,fanfare ? .24 : .092) * volume;
    source.connect(gain);
    if (stereo) {
      stereo.pan.value = pan;
      gain.connect(stereo).connect(channels[channel]);
    } else gain.connect(channels[channel]);
    source.onended = () => { source.disconnect(); gain.disconnect(); stereo?.disconnect(); };
    source.start(context.currentTime + delay);
    return true;
  });
}

const noiseBuffers = new Map();
function playTableTexture(cue, when, index, channel) {
  const {duration, volume, frequency, resonance = .8, pan = 0, slide} = cue;
  const key = duration + ':' + Boolean(slide);
  if (!noiseBuffers.has(key)) {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const portion = i / data.length;
      const envelope = Math.exp(-portion * (slide ? 4 : 9)) * Math.min(1, portion * (slide ? 10 : 120));
      data[i] = (Math.random() * 2 - 1) * envelope;
    }
    noiseBuffers.set(key, buffer);
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const stereo = pan && context.createStereoPanner ? context.createStereoPanner() : null;
  filter.type = 'bandpass';
  const pitch = frequency * (.92 + Math.random()*.16);
  filter.frequency.setValueAtTime(pitch + index * 225, when);
  filter.frequency.exponentialRampToValueAtTime(pitch * .64 + index * 110, when + duration);
  filter.Q.value = resonance;
  gain.gain.value = volume / (1 + index * .32);
  source.buffer = noiseBuffers.get(key);
  source.connect(filter).connect(gain);
  if (stereo) {
    stereo.pan.value = pan;
    gain.connect(stereo).connect(channels[channel]);
  } else gain.connect(channels[channel]);
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); stereo?.disconnect(); };
  source.start(when);
}

function playTableNote(frequency, when, duration, soft, level = soft ? .043 : .036, channel = 'notifications') {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = soft ? 'sine' : 'triangle';
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(.0001, when);
  envelope.gain.exponentialRampToValueAtTime(level, when + .018);
  envelope.gain.exponentialRampToValueAtTime(.0001, when + duration);
  oscillator.connect(envelope).connect(channels[channel]);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  oscillator.start(when);
  oscillator.stop(when + duration + .01);
}

function ringBell(frequency,when,decay,level) {
  playTableNote(frequency,when,decay,true,level);
  playTableNote(frequency*2.03,when+.004,decay*.76,true,level*.45);
}

export function tableSound(kind,progress = 0) {
  const cue = TABLE_CUES[kind];
  if (!cue || !tableBus || tableMuted || context.state !== 'running') return;
  const channel = channelFor(kind);
  const start = context.currentTime + .008;
  const recording = FOLEY[kind];
  if (recording) {
    const [group,volume] = recording;
    playSample(group,volume,cue.pan,0,channel).then(played => {
      if (!played && !tableMuted && context.state === 'running') {
        cue.ticks.forEach((offset,index) => playTableTexture(cue,context.currentTime + tableTime(offset*1000)/1000,index,channel));
        cue.fallbackNotes?.forEach(([frequency,offset,duration]) => playTableNote(frequency,context.currentTime+offset,duration,false,.10));
      }
    });
    if (CARD_SLIDES.includes(kind)) playSample('place',.20,cue.pan,tableTime(265)/1000,channel);
    if (kind === 'blackjack-double') playSample('slide',.42,.24,tableTime(100)/1000,channel);
  } else cue.ticks?.forEach((offset,index) => playTableTexture(cue,start + tableTime(offset*1000)/1000,index,channel));
  cue.notes?.forEach(([frequency,offset,duration]) => playTableNote(frequency,start + offset,duration,cue.soft,cue.noteVolume));
  if (kind === 'balance-coin') {
    ringBell(520*2**(progress*1.12),start,.225,.053);
  }
  if (kind === 'balance-complete') {
    ringBell(1174.66,start,.27,.065);
    ringBell(1479.98,start+.064,.33,.064);
    ringBell(1760,start+.145,.54,.069);
  }
  if (kind === 'cash-in') {
    playSample('single',.62,-.23,.08,channel);
    playSample('collect',.64,.25,.21,channel);
  }
}
