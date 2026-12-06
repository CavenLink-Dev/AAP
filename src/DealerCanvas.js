import {CARD_FLIP_MS, tableTime} from './tableTiming.js';

const WIDTH = 220;
const HEIGHT = 241;
const LOOK_UP = 175;
const LOOK_DOWN = 215;
const INTERRUPT_LOOK = 125;
const DURATIONS = {shuffle:1200,square:215,cut:390,pitch:235,burn:420,muck:420,turn:CARD_FLIP_MS,
  spread:310,check:230,count:420,read:680,push:670,rest:400};
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const smooth = (value,min,max) => {
  const t = clamp((value-min)/(max-min),0,1);
  return t*t*(3-2*t);
};
const between = (low,high) => low+Math.random()*(high-low);

function gazeAt(glance,now) {
  if (!glance) return {eyes:0,lift:0,active:false};
  const elapsed = Math.max(0,now-glance.start);
  if (glance.returning) {
    const easing = 1-smooth(elapsed,0,INTERRUPT_LOOK);
    return {eyes:glance.returning.eyes*easing,lift:glance.returning.lift*easing,active:elapsed<INTERRUPT_LOOK};
  }
  const down = LOOK_UP+glance.hold;
  const release = 1-smooth(elapsed,down,down+LOOK_DOWN);
  return {
    eyes:smooth(elapsed,0,LOOK_UP)*release,
    lift:smooth(elapsed,45,LOOK_UP+80)*release,
    active:elapsed<down+LOOK_DOWN,
  };
}

function pose(action,direction,progress) {
  const weight = Math.sin(Math.PI*progress) ** 1.35;
  const head = [direction*weight*.015,weight*.017];
  if (action === 'shuffle') {
    const ripple = Math.sin(progress*5*Math.PI)*weight;
    return [[weight*.077,-weight*.012-ripple*.006],[-weight*.068,-weight*.009+ripple*.005],head];
  }
  if (action === 'cut' || action === 'square') {
    return [[weight*.036,-weight*.013],[-weight*.05,-weight*.007],head];
  }
  if (action === 'push' && direction === 0) {
    return [[weight*.019,weight*.023],[-weight*.027,weight*.027],head];
  }
  const reach = action === 'pitch' || action === 'push' ? .044 : .021;
  const hand = [weight*(direction*.021+(direction < 0 ? .025 : -.025)),weight*reach];
  return direction < 0 ? [hand,[0,0],head] : [[0,0],hand,head];
}

// The small, continuous image warp keeps each sleeve attached to the shoulder.
// The dealer has an independent 2D surface, including when the table falls back from WebGL.
export function mountDealer(canvas,photo) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const padX = WIDTH/22;
  const padY = HEIGHT/22;
  const imageWidth = WIDTH-2*padX;
  const imageHeight = HEIGHT-2*padY;
  const output = context.createImageData(WIDTH,HEIGHT);
  const gazeSource = context.createImageData(WIDTH,HEIGHT);
  const outputPixels = new Uint32Array(output.data.buffer);
  const gazePixels = new Uint32Array(gazeSource.data.buffer);
  const layer = document.createElement('canvas');
  layer.width = WIDTH;
  layer.height = HEIGHT;
  const sampler = layer.getContext('2d',{willReadFrequently:true});
  if (!sampler) return null;
  const eyes = new Image();
  eyes.src = '/dealer-eyes.webp';
  const leftWeight = Float32Array.from({length:WIDTH},(_,x) => 1-smooth((x-padX)/imageWidth,.31,.46));
  const rightWeight = Float32Array.from({length:WIDTH},(_,x) => smooth((x-padX)/imageWidth,.54,.69));
  const handsWeight = Float32Array.from({length:HEIGHT},(_,y) => smooth((y-padY)/imageHeight,.57,.98));
  const headWeight = Float32Array.from({length:HEIGHT},(_,y) => 1-smooth((y-padY)/imageHeight,.25,.58));
  const eyeMask = [];
  let original;
  let originalPixels;
  let glancing;
  let signature;
  let frame;
  let timer;
  let action = 'idle';
  let direction = 0;
  let actionStart = 0;
  let glance;
  let watching = false;
  let fullMotion = true;
  let lastPaint = 0;

  function loadPhoto() {
    sampler.clearRect(0,0,WIDTH,HEIGHT);
    sampler.drawImage(photo,padX,padY,imageWidth,imageHeight);
    original = sampler.getImageData(0,0,WIDTH,HEIGHT);
    originalPixels = new Uint32Array(original.data.buffer);
    loadEyes();
    draw(performance.now());
    canvas.parentElement?.setAttribute('data-rendered','true');
  }

  function loadEyes() {
    if (!original || !eyes.naturalWidth) return;
    const left = padX+imageWidth*.399;
    const top = padY+imageHeight*.189;
    const width = imageWidth*.202;
    const height = imageHeight*.075;
    sampler.clearRect(0,0,WIDTH,HEIGHT);
    sampler.drawImage(eyes,left,top,width,height);
    glancing = sampler.getImageData(0,0,WIDTH,HEIGHT);
    eyeMask.length = 0;
    for (let y=Math.ceil(top);y<top+height;y++) {
      const eyeY = (y-top)/height;
      for (let x=Math.ceil(left);x<left+width;x++) {
        const eyeX = (x-left)/width;
        const lid = (eyeY-.45)/.33;
        const first = (eyeX-.247)/.225;
        const second = (eyeX-.738)/.225;
        const radius = Math.sqrt(lid*lid+Math.min(first*first,second*second));
        if (radius < 1) eyeMask.push({offset:(y*WIDTH+x)*4,weight:1-smooth(radius,.61,1)});
      }
    }
  }

  function paint([left,right,head],eyeContact) {
    const target = output.data;
    let source = original.data;
    let sourcePixels = originalPixels;
    if (eyeContact && glancing) {
      gazePixels.set(originalPixels);
      const eyePixels = glancing.data;
      for (const {offset,weight} of eyeMask) {
        const mix = weight*eyeContact;
        for (let channel=0;channel<3;channel++) {
          const index = offset+channel;
          gazeSource.data[index] = source[index]+(eyePixels[index]-source[index])*mix;
        }
      }
      source = gazeSource.data;
      sourcePixels = gazePixels;
    }
    outputPixels.set(sourcePixels);

    for (let y=0;y<HEIGHT;y++) {
      const shoulderX = head[0]*headWeight[y]*imageWidth;
      const shoulderY = head[1]*headWeight[y]*imageHeight;
      const leftX = left[0]*handsWeight[y]*imageWidth;
      const leftY = left[1]*handsWeight[y]*imageHeight;
      const rightX = right[0]*handsWeight[y]*imageWidth;
      const rightY = right[1]*handsWeight[y]*imageHeight;
      if (Math.abs(shoulderX)+Math.abs(shoulderY)+Math.abs(leftX)+Math.abs(leftY)+Math.abs(rightX)+Math.abs(rightY)<.04) continue;
      for (let x=0;x<WIDTH;x++) {
        const sx = clamp(x-shoulderX-leftX*leftWeight[x]-rightX*rightWeight[x],0,WIDTH-1.001);
        const sy = clamp(y-shoulderY-leftY*leftWeight[x]-rightY*rightWeight[x],0,HEIGHT-1.001);
        const row = Math.floor(sy);
        const column = Math.floor(sx);
        const fx = sx-column;
        const fy = sy-row;
        const sourceIndex = (row*WIDTH+column)*4;
        const targetIndex = (y*WIDTH+x)*4;
        for (let channel=0;channel<4;channel++) {
          const offset = sourceIndex+channel;
          const above = source[offset]+(source[offset+4]-source[offset])*fx;
          const below = source[offset+WIDTH*4]+(source[offset+WIDTH*4+4]-source[offset+WIDTH*4])*fx;
          target[targetIndex+channel] = above+(below-above)*fy;
        }
      }
    }
    context.putImageData(output,0,0);
  }

  function scheduleGlance(delay) {
    clearTimeout(timer);
    if (!watching || document.hidden) return;
    timer = setTimeout(() => {
      const now = performance.now();
      glance = {start:now,hold:between(240,430)};
      draw(now);
    },delay);
  }

  function draw(now) {
    cancelAnimationFrame(frame);
    if (!original) return;
    const duration = tableTime(DURATIONS[action] ?? 1);
    const progress = clamp((now-actionStart)/duration,0,1);
    const gaze = gazeAt(glance,now);
    if (glance && !gaze.active) {
      if (!glance.returning) scheduleGlance(between(2700,4700));
      glance = null;
    }
    const still = progress === 1 && !gaze.active;
    if (still || now-lastPaint >= 29) {
      const movement = progress === 1 ? [[0,0],[0,0],[0,0]] : pose(action,direction,progress);
      movement[2][1] -= gaze.lift*.01;
      if (!fullMotion) movement.forEach(axis => { axis[0] *= .22; axis[1] *= .22; });
      paint(movement,gaze.eyes);
      lastPaint = now;
    }
    if (!still) frame = requestAnimationFrame(draw);
  }

  function visibilityChanged() {
    if (document.hidden) {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      glance = null;
      return;
    }
    draw(performance.now());
    scheduleGlance(between(650,1050));
  }

  function canvasLost() { canvas.parentElement?.removeAttribute('data-rendered'); }
  canvas.addEventListener('contextlost',canvasLost);
  photo.addEventListener('load',loadPhoto);
  eyes.addEventListener('load',loadEyes);
  document.addEventListener('visibilitychange',visibilityChanged);
  if (photo.complete && photo.naturalWidth) loadPhoto();
  return {
    update(cue,hand,watch,full) {
      const kind = cue?.kind ?? 'idle';
      const nextDirection = cue?.direction ?? 0;
      const next = [hand,kind,cue?.id,nextDirection].join(':');
      const now = performance.now();
      const newAction = next !== signature;
      if (newAction) {
        signature = next;
        action = kind;
        direction = nextDirection;
        actionStart = now;
      } else if (watch === watching && full === fullMotion) return;
      if (newAction || watch !== watching) {
        const gaze = gazeAt(glance,now);
        glance = gaze.active ? {start:now,returning:gaze} : null;
        watching = watch;
        const settle = Math.max(0,actionStart+tableTime(DURATIONS[action] ?? 0)-now);
        scheduleGlance(settle+between(650,1050));
      }
      fullMotion = full;
      draw(now);
    },
    dispose() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      canvas.removeEventListener('contextlost',canvasLost);
      photo.removeEventListener('load',loadPhoto);
      eyes.removeEventListener('load',loadEyes);
      document.removeEventListener('visibilitychange',visibilityChanged);
      canvas.parentElement?.removeAttribute('data-rendered');
    },
  };
}
